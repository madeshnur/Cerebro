import { browser } from '$app/environment';
import {
	notificationSounds,
	type SoundType
} from './notification-sounds.js';
import type { TimerAnimation } from './pomodoro.utils.js';
import { getLocalDateString } from './pomodoro.utils.js';

export type TimerMode = 'work' | 'break';
export type TimerStatus = 'idle' | 'running' | 'paused';

const STORAGE_KEY = 'cerebro_pomodoro_settings';
const SESSIONS_KEY = 'cerebro_pomodoro_sessions';
const TASK_COUNTS_KEY = 'cerebro_pomodoro_task_counts';

interface PersistedSettings {
	workDuration: number;
	shortBreakDuration: number;
	longBreakDuration: number;
	autoStart: boolean;
	dailyGoal: number;
	notifyBefore: number;
	notifyOnComplete: boolean;
	soundEnabled: boolean;
	soundComplete: SoundType;
	soundWarning: SoundType;
	soundVolume: number;
	timerAnimation: TimerAnimation;
}

interface SessionState {
	date: string;
	count: number;
}

export class PomodoroStore {
	timeLeft = $state(25 * 60);
	status = $state<TimerStatus>('idle');
	mode = $state<TimerMode>('work');
	sessions = $state(0);

	autoStart = $state(false);
	dailyGoal = $state(8);
	workDuration = $state(25 * 60);
	shortBreakDuration = $state(5 * 60);
	longBreakDuration = $state(15 * 60);

	notifyBefore = $state(60);
	notifyOnComplete = $state(true);
	soundEnabled = $state(true);
	soundComplete = $state<SoundType>('success');
	soundWarning = $state<SoundType>('soft');
	soundVolume = $state(0.7);
	timerAnimation = $state<TimerAnimation>('classic');

	interruptions = $state(0);
	totalInterruptions = $state(0);
	efficiency = $state(100);
	focusedTaskId = $state<string | null>(null);
	taskPomodoroCounts = $state<Record<string, number>>({});

	private worker: Worker | null = null;
	private startTime: number | null = null;
	private endTime: number | null = null;
	private pausedRemainingMs = 25 * 60 * 1000;
	private notifyBeforeSent = false;
	private initialized = false;
	private effectCleanup: (() => void) | null = null;

	progress = $derived.by(() => {
		const total = this.mode === 'work' ? this.workDuration : this.getBreakDuration();
		if (!total) return 0;
		return ((total - this.timeLeft) / total) * 100;
	});

	async init(): Promise<void> {
		if (!browser || this.initialized) return;
		this.loadSettings();
		this.loadTodaySessions();
		this.initWorker();
		this.initialized = true;
	}

	initEffects(): void {
		if (!browser || this.effectCleanup) return;

		this.effectCleanup = $effect.root(() => {
			$effect(() => {
				this.persistSettings();
			});
			$effect(() => {
				this.sessions;
				this.taskPomodoroCounts;
				this.persistSessions();
			});
		});
	}

	private initWorker(): void {
		if (this.worker) return;

		import('$lib/workers/pomodoro.worker?worker')
			.then((WorkerModule) => {
				this.worker = new WorkerModule.default();
				this.worker.onmessage = (e: MessageEvent) => {
					const { type, payload } = e.data;
					switch (type) {
						case 'TICK':
							this.handleWorkerTick(payload);
							break;
						case 'COMPLETE':
							this.complete();
							break;
						case 'PAUS_STATE':
							this.pausedRemainingMs = payload.remainingMs;
							break;
					}
				};
			})
			.catch((err) => {
				console.error('[PomodoroStore] Failed to load worker', err);
			});
	}

	private handleWorkerTick(payload: { remainingMs: number }): void {
		this.timeLeft = Math.floor(payload.remainingMs / 1000);

		if (this.notifyBefore > 0 && !this.notifyBeforeSent) {
			if (this.timeLeft <= this.notifyBefore && this.timeLeft > 0) {
				this.sendBeforeNotification();
				this.notifyBeforeSent = true;
			}
		}
	}

	async start(): Promise<void> {
		if (this.status === 'running') return;

		const now = Date.now();
		const durationMs =
			this.status === 'paused' ? this.pausedRemainingMs : this.getDurationMs();
		this.startTime = now;
		this.endTime = now + durationMs;
		this.status = 'running';
		this.notifyBeforeSent = false;

		this.worker?.postMessage({
			command: 'START',
			payload: { endTime: this.endTime, mode: this.mode }
		});
	}

	async pause(): Promise<void> {
		if (this.status !== 'running') return;

		this.worker?.postMessage({ command: 'PAUSE' });

		const remainingMs = this.endTime
			? Math.max(0, this.endTime - Date.now())
			: this.timeLeft * 1000;
		this.pausedRemainingMs = remainingMs;
		this.timeLeft = Math.floor(remainingMs / 1000);
		this.status = 'paused';
		this.startTime = null;
		this.endTime = null;

		if (this.mode === 'work') {
			this.interruptions++;
			this.totalInterruptions++;
			this.calculateEfficiency();
		}
	}

	async reset(): Promise<void> {
		const wasRunning = this.status === 'running';
		this.worker?.postMessage({ command: 'RESET' });

		if (wasRunning && this.mode === 'work') {
			this.interruptions += 2;
			this.totalInterruptions += 2;
			this.calculateEfficiency();
		}

		this.status = 'idle';
		this.mode = 'work';
		this.timeLeft = this.workDuration;
		this.pausedRemainingMs = this.workDuration * 1000;
		this.startTime = null;
		this.endTime = null;
		this.interruptions = 0;
		this.notifyBeforeSent = false;
	}

	async complete(): Promise<void> {
		this.worker?.postMessage({ command: 'RESET' });

		if (this.soundEnabled && this.soundComplete !== 'none') {
			notificationSounds.playRepeated(this.soundComplete, 3, 1500);
		}

		if (this.notifyOnComplete) {
			if (this.mode === 'work') {
				this.sendNotification('Pomodoro complete!', 'Great job — time for a break.');
			} else {
				this.sendNotification('Break over', 'Time to focus again.');
			}
		}

		if (this.mode === 'work') {
			if (this.focusedTaskId) {
				this.recordTaskSession(this.focusedTaskId);
			}
			this.sessions++;
			this.mode = 'break';
			const isLongBreak = this.sessions % 4 === 0;
			this.timeLeft = isLongBreak ? this.longBreakDuration : this.shortBreakDuration;
			this.pausedRemainingMs = this.timeLeft * 1000;
			this.interruptions = 0;
		} else {
			this.mode = 'work';
			this.timeLeft = this.workDuration;
			this.pausedRemainingMs = this.workDuration * 1000;
		}

		this.startTime = null;
		this.endTime = null;
		this.notifyBeforeSent = false;

		if (this.autoStart) {
			await this.start();
		} else {
			this.status = 'idle';
		}
	}

	async startWithTask(taskId: string): Promise<void> {
		this.focusedTaskId = taskId;
		if (this.status !== 'running') {
			await this.start();
		}
	}

	focusTask(taskId: string | null): void {
		this.focusedTaskId = taskId;
	}

	recordTaskSession(taskId: string): void {
		this.taskPomodoroCounts = {
			...this.taskPomodoroCounts,
			[taskId]: (this.taskPomodoroCounts[taskId] ?? 0) + 1
		};
	}

	getTaskSessionCount(taskId: string): number {
		return this.taskPomodoroCounts[taskId] ?? 0;
	}

	toggle(): void {
		if (this.status === 'running') {
			this.pause();
		} else {
			this.start();
		}
	}

	setWorkDuration(minutes: number): void {
		this.workDuration = minutes * 60;
		if (this.status === 'idle' && this.mode === 'work') {
			this.timeLeft = this.workDuration;
			this.pausedRemainingMs = this.workDuration * 1000;
		}
	}

	setShortBreakDuration(minutes: number): void {
		this.shortBreakDuration = minutes * 60;
	}

	setLongBreakDuration(minutes: number): void {
		this.longBreakDuration = minutes * 60;
	}

	toggleAutoStart(): void {
		this.autoStart = !this.autoStart;
	}

	setAutoStart(value: boolean): void {
		this.autoStart = value;
	}

	setDailyGoal(value: number): void {
		this.dailyGoal = Math.max(1, value);
	}

	setNotifyBefore(seconds: number): void {
		this.notifyBefore = Math.max(0, seconds);
	}

	setNotifyOnComplete(value: boolean): void {
		this.notifyOnComplete = value;
	}

	setSoundEnabled(value: boolean): void {
		this.soundEnabled = value;
	}

	setSoundComplete(value: SoundType): void {
		this.soundComplete = value;
	}

	setSoundWarning(value: SoundType): void {
		this.soundWarning = value;
	}

	setSoundVolume(value: number): void {
		this.soundVolume = Math.max(0, Math.min(1, value));
		notificationSounds.setVolume(this.soundVolume);
	}

	setTimerAnimation(value: TimerAnimation): void {
		this.timerAnimation = value;
	}

	previewSound(type: SoundType): void {
		notificationSounds.preview(type);
	}

	updateSettings(settings: Partial<PersistedSettings>): void {
		if (settings.workDuration !== undefined) this.workDuration = settings.workDuration;
		if (settings.shortBreakDuration !== undefined)
			this.shortBreakDuration = settings.shortBreakDuration;
		if (settings.longBreakDuration !== undefined)
			this.longBreakDuration = settings.longBreakDuration;
		if (settings.dailyGoal !== undefined) this.dailyGoal = settings.dailyGoal;
		if (settings.autoStart !== undefined) this.autoStart = settings.autoStart;
		if (settings.notifyBefore !== undefined) this.notifyBefore = settings.notifyBefore;
		if (settings.notifyOnComplete !== undefined) this.notifyOnComplete = settings.notifyOnComplete;
		if (settings.soundEnabled !== undefined) this.soundEnabled = settings.soundEnabled;
		if (settings.soundComplete !== undefined) this.soundComplete = settings.soundComplete;
		if (settings.soundWarning !== undefined) this.soundWarning = settings.soundWarning;
		if (settings.soundVolume !== undefined) {
			this.soundVolume = settings.soundVolume;
			notificationSounds.setVolume(this.soundVolume);
		}
		if (settings.timerAnimation !== undefined) this.timerAnimation = settings.timerAnimation;

		if (this.status === 'idle') {
			this.timeLeft = this.mode === 'work' ? this.workDuration : this.getBreakDuration();
			this.pausedRemainingMs = this.timeLeft * 1000;
		}
	}

	destroy(): void {
		if (this.worker) {
			this.worker.terminate();
			this.worker = null;
		}
		if (this.effectCleanup) {
			this.effectCleanup();
			this.effectCleanup = null;
		}
	}

	private getBreakDuration(): number {
		const isLongBreak = this.sessions % 4 === 0 && this.sessions > 0;
		return isLongBreak ? this.longBreakDuration : this.shortBreakDuration;
	}

	private getDurationMs(): number {
		return this.mode === 'work' ? this.workDuration * 1000 : this.getBreakDuration() * 1000;
	}

	private calculateEfficiency(): void {
		this.efficiency = Math.max(0, 100 - this.totalInterruptions * 5);
	}

	private sendBeforeNotification(): void {
		if (this.soundEnabled && this.soundWarning !== 'none') {
			notificationSounds.play(this.soundWarning);
		}

		const timeStr =
			this.notifyBefore >= 60
				? `${Math.floor(this.notifyBefore / 60)} minute${this.notifyBefore >= 120 ? 's' : ''}`
				: `${this.notifyBefore} seconds`;

		if (this.mode === 'work') {
			this.sendNotification('Almost done!', `${timeStr} remaining in your focus session.`);
		} else {
			this.sendNotification('Break ending soon', `${timeStr} left in your break.`);
		}
	}

	private sendNotification(title: string, body: string): void {
		if (typeof Notification !== 'undefined') {
			if (Notification.permission === 'granted') {
				new Notification(title, { body });
			} else if (Notification.permission !== 'denied') {
				Notification.requestPermission().then((perm) => {
					if (perm === 'granted') new Notification(title, { body });
				});
			}
		}
	}

	private loadSettings(): void {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const data = JSON.parse(raw) as PersistedSettings;
			this.updateSettings(data);
		} catch {
			/* ignore corrupt settings */
		}
	}

	private persistSettings(): void {
		const data: PersistedSettings = {
			workDuration: this.workDuration,
			shortBreakDuration: this.shortBreakDuration,
			longBreakDuration: this.longBreakDuration,
			autoStart: this.autoStart,
			dailyGoal: this.dailyGoal,
			notifyBefore: this.notifyBefore,
			notifyOnComplete: this.notifyOnComplete,
			soundEnabled: this.soundEnabled,
			soundComplete: this.soundComplete,
			soundWarning: this.soundWarning,
			soundVolume: this.soundVolume,
			timerAnimation: this.timerAnimation
		};
		localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
	}

	private loadTodaySessions(): void {
		try {
			const raw = localStorage.getItem(SESSIONS_KEY);
			if (!raw) return;
			const data = JSON.parse(raw) as SessionState;
			const today = getLocalDateString();
			if (data.date === today) {
				this.sessions = data.count;
			} else {
				this.sessions = 0;
			}
		} catch {
			this.sessions = 0;
		}

		try {
			const raw = localStorage.getItem(TASK_COUNTS_KEY);
			if (!raw) return;
			this.taskPomodoroCounts = JSON.parse(raw) as Record<string, number>;
		} catch {
			this.taskPomodoroCounts = {};
		}
	}

	private persistSessions(): void {
		const data: SessionState = {
			date: getLocalDateString(),
			count: this.sessions
		};
		localStorage.setItem(SESSIONS_KEY, JSON.stringify(data));
		localStorage.setItem(TASK_COUNTS_KEY, JSON.stringify(this.taskPomodoroCounts));
	}
}

export const pomodoroStore = new PomodoroStore();
