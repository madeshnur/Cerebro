export type SoundType =
	| 'bell'
	| 'chime'
	| 'ding'
	| 'gong'
	| 'marimba'
	| 'pulse'
	| 'soft'
	| 'success'
	| 'warning'
	| 'none';

export interface SoundOption {
	id: SoundType;
	name: string;
	description: string;
}

export const SOUND_OPTIONS: SoundOption[] = [
	{ id: 'none', name: 'None', description: 'No sound' },
	{ id: 'bell', name: 'Bell', description: 'Classic bell ring' },
	{ id: 'chime', name: 'Chime', description: 'Gentle wind chime' },
	{ id: 'ding', name: 'Ding', description: 'Simple ding' },
	{ id: 'gong', name: 'Gong', description: 'Deep gong' },
	{ id: 'marimba', name: 'Marimba', description: 'Wooden marimba notes' },
	{ id: 'pulse', name: 'Pulse', description: 'Electronic pulse' },
	{ id: 'soft', name: 'Soft', description: 'Soft notification' },
	{ id: 'success', name: 'Success', description: 'Achievement sound' },
	{ id: 'warning', name: 'Warning', description: 'Gentle warning tone' }
];

class NotificationSoundsService {
	private audioContext: AudioContext | null = null;
	private volume = 0.5;

	private getContext(): AudioContext | null {
		if (typeof window === 'undefined') return null;

		if (!this.audioContext) {
			const AudioContextClass =
				window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			if (!AudioContextClass) return null;
			this.audioContext = new AudioContextClass();
		}

		if (this.audioContext.state === 'suspended') {
			this.audioContext.resume();
		}

		return this.audioContext;
	}

	setVolume(vol: number): void {
		this.volume = Math.max(0, Math.min(1, vol));
	}

	async play(type: SoundType): Promise<void> {
		if (type === 'none') return;
		const ctx = this.getContext();
		if (!ctx) return;

		try {
			switch (type) {
				case 'bell':
					await this.playBell(ctx);
					break;
				case 'chime':
					await this.playChime(ctx);
					break;
				case 'ding':
					await this.playDing(ctx);
					break;
				case 'gong':
					await this.playGong(ctx);
					break;
				case 'marimba':
					await this.playMarimba(ctx);
					break;
				case 'pulse':
					await this.playPulse(ctx);
					break;
				case 'soft':
					await this.playSoft(ctx);
					break;
				case 'success':
					await this.playSuccess(ctx);
					break;
				case 'warning':
					await this.playWarning(ctx);
					break;
			}
		} catch (e) {
			console.error('[NotificationSounds] play failed', e);
		}
	}

	async preview(type: SoundType): Promise<void> {
		await this.play(type);
	}

	async playRepeated(type: SoundType, count: number, intervalMs = 1000): Promise<void> {
		if (type === 'none') return;
		for (let i = 0; i < count; i++) {
			this.play(type);
			await new Promise((resolve) => setTimeout(resolve, intervalMs));
		}
	}

	private async playBell(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.type = 'sine';
		osc.frequency.setValueAtTime(830, now);
		osc.frequency.exponentialRampToValueAtTime(415, now + 0.8);
		gain.gain.setValueAtTime(this.volume * 0.4, now);
		gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
		osc.start(now);
		osc.stop(now + 0.8);
	}

	private async playChime(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		[523, 659, 784, 1047].forEach((freq, i) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = 'sine';
			osc.frequency.setValueAtTime(freq, now + i * 0.15);
			gain.gain.setValueAtTime(0, now + i * 0.15);
			gain.gain.linearRampToValueAtTime(this.volume * 0.3, now + i * 0.15 + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.8);
			osc.start(now + i * 0.15);
			osc.stop(now + i * 0.15 + 0.8);
		});
	}

	private async playDing(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.type = 'sine';
		osc.frequency.setValueAtTime(880, now);
		gain.gain.setValueAtTime(this.volume * 0.4, now);
		gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
		osc.start(now);
		osc.stop(now + 0.5);
	}

	private async playGong(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		for (const [freq, vol, dur] of [
			[110, 0.5, 2],
			[220, 0.3, 1.5],
			[440, 0.15, 1]
		] as const) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = freq === 440 ? 'triangle' : 'sine';
			osc.frequency.setValueAtTime(freq, now);
			gain.gain.setValueAtTime(this.volume * vol, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
			osc.start(now);
			osc.stop(now + dur);
		}
	}

	private async playMarimba(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		[392, 523, 659].forEach((freq, i) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = 'triangle';
			osc.frequency.setValueAtTime(freq, now + i * 0.12);
			gain.gain.setValueAtTime(0, now + i * 0.12);
			gain.gain.linearRampToValueAtTime(this.volume * 0.5, now + i * 0.12 + 0.01);
			gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.4);
			osc.start(now + i * 0.12);
			osc.stop(now + i * 0.12 + 0.4);
		});
	}

	private async playPulse(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		for (let i = 0; i < 3; i++) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = 'square';
			osc.frequency.setValueAtTime(440 + i * 220, now + i * 0.1);
			gain.gain.setValueAtTime(0, now + i * 0.1);
			gain.gain.linearRampToValueAtTime(this.volume * 0.15, now + i * 0.1 + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.15);
			osc.start(now + i * 0.1);
			osc.stop(now + i * 0.1 + 0.15);
		}
	}

	private async playSoft(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		const filter = ctx.createBiquadFilter();
		osc.connect(filter);
		filter.connect(gain);
		gain.connect(ctx.destination);
		osc.type = 'sine';
		osc.frequency.setValueAtTime(440, now);
		osc.frequency.linearRampToValueAtTime(880, now + 0.1);
		osc.frequency.linearRampToValueAtTime(660, now + 0.3);
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(1000, now);
		gain.gain.setValueAtTime(0, now);
		gain.gain.linearRampToValueAtTime(this.volume * 0.25, now + 0.1);
		gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
		osc.start(now);
		osc.stop(now + 0.6);
	}

	private async playSuccess(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		[523, 659, 784, 1047].forEach((freq, i) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = 'sine';
			osc.frequency.setValueAtTime(freq, now + i * 0.08);
			gain.gain.setValueAtTime(0, now + i * 0.08);
			gain.gain.linearRampToValueAtTime(this.volume * 0.35, now + i * 0.08 + 0.02);
			gain.gain.setValueAtTime(this.volume * 0.35, now + i * 0.08 + 0.1);
			gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.5);
			osc.start(now + i * 0.08);
			osc.stop(now + i * 0.08 + 0.5);
		});
	}

	private async playWarning(ctx: AudioContext): Promise<void> {
		const now = ctx.currentTime;
		for (let i = 0; i < 2; i++) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.type = 'sine';
			osc.frequency.setValueAtTime(i === 0 ? 440 : 349, now + i * 0.25);
			gain.gain.setValueAtTime(0, now + i * 0.25);
			gain.gain.linearRampToValueAtTime(this.volume * 0.3, now + i * 0.25 + 0.02);
			gain.gain.setValueAtTime(this.volume * 0.3, now + i * 0.25 + 0.15);
			gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.25 + 0.25);
			osc.start(now + i * 0.25);
			osc.stop(now + i * 0.25 + 0.25);
		}
	}

	destroy(): void {
		if (this.audioContext) {
			this.audioContext.close();
			this.audioContext = null;
		}
	}
}

export const notificationSounds = new NotificationSoundsService();
