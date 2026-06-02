import { browser } from '$app/environment';
import { getDb } from '$lib/db/index';
import { liveQuery } from 'dexie';
import {
	RoutineActionRepository,
	RoutineCompletionRepository,
	RoutineInstanceRepository,
	RoutineTemplateRepository,
	type CreateActionInput,
	type CreateTemplateInput
} from './routine.repository.js';
import type {
	ActiveActionView,
	CompletionStats,
	RoutineAction,
	RoutineCompletion,
	RoutineInstance,
	RoutineTemplate
} from './models/routine.types.js';
import {
	buildActionViews,
	computeStats,
	getLocalDateString,
	pickTemplateForDate,
	progressPercent,
	sortActions,
	templateMatchesDate
} from './routine.utils.js';

export type RoutineTab = 'today' | 'templates' | 'history';

export class RoutineStore {
	templates = $state<RoutineTemplate[]>([]);
	actions = $state<RoutineAction[]>([]);
	instances = $state<RoutineInstance[]>([]);
	completions = $state<RoutineCompletion[]>([]);

	activeTab = $state<RoutineTab>('today');
	schedulerTick = $state(0);
	activeActionIds = $state<string[]>([]);
	loading = $state(false);
	error = $state<string | null>(null);

	private initialized = false;
	private initPromise: Promise<void> | null = null;
	private watchCleanups: (() => void)[] = [];
	private schedulerInterval: ReturnType<typeof setInterval> | null = null;

	private templateRepo!: RoutineTemplateRepository;
	private actionRepo!: RoutineActionRepository;
	private instanceRepo!: RoutineInstanceRepository;
	private completionRepo!: RoutineCompletionRepository;

	todayDate = $derived(getLocalDateString());

	todayInstance = $derived(
		this.instances.find((i) => i.date === this.todayDate) ?? null
	);

	todayTemplate = $derived.by(() => {
		if (this.todayInstance) {
			return this.templates.find((t) => t.id === this.todayInstance!.template_id) ?? null;
		}
		return pickTemplateForDate(this.templates.filter((t) => t.active === 1));
	});

	todayActions = $derived.by(() => {
		if (!this.todayTemplate) return [];
		return sortActions(this.actions.filter((a) => a.template_id === this.todayTemplate!.id));
	});

	todayCompletions = $derived.by(() => {
		if (!this.todayInstance) return [];
		return this.completions.filter((c) => c.instance_id === this.todayInstance!.id);
	});

	todayActionViews = $derived.by((): ActiveActionView[] => {
		void this.schedulerTick;
		return buildActionViews(this.todayActions, this.todayCompletions);
	});

	todayStats = $derived.by((): CompletionStats => {
		return computeStats(this.todayActions, this.todayCompletions);
	});

	todayProgress = $derived(progressPercent(this.todayStats));

	activeNow = $derived(this.todayActionViews.filter((a) => a.isActive));

	templatesForToday = $derived(
		this.templates.filter((t) => t.active === 1 && templateMatchesDate(t))
	);

	async init(): Promise<void> {
		if (!browser) return;
		if (this.initPromise) return this.initPromise;
		if (this.initialized) return;

		this.initPromise = this._doInit();
		return this.initPromise;
	}

	private async _doInit(): Promise<void> {
		this.loading = true;
		try {
			const db = getDb();
			this.templateRepo = new RoutineTemplateRepository(db);
			this.actionRepo = new RoutineActionRepository(db);
			this.instanceRepo = new RoutineInstanceRepository(db);
			this.completionRepo = new RoutineCompletionRepository(db);

			this.watchCleanups.push(
				liveQuery(() => this.templateRepo.findActive()).subscribe(rows => {
					this.templates = rows;
				}).unsubscribe,
				
				liveQuery(() => this.actionRepo.findAll()).subscribe(rows => {
					// We'll just sort them here since they are sorted in getActionsForTemplate anyway
					this.actions = rows.sort((a, b) => {
						if (a.sort_order !== b.sort_order) return (a.sort_order ?? 0) - (b.sort_order ?? 0);
						return a.time_start.localeCompare(b.time_start);
					});
				}).unsubscribe,

				liveQuery(() => this.instanceRepo.findAll()).subscribe(rows => {
					this.instances = rows.sort((a, b) => b.date.localeCompare(a.date));
				}).unsubscribe,

				liveQuery(() => this.completionRepo.findAll()).subscribe(rows => {
					this.completions = rows;
				}).unsubscribe
			);

			await this.ensureDefaultTemplate();
			this.initialized = true;
		} catch (e) {
			this.error = e instanceof Error ? e.message : 'Failed to initialize routines';
			throw e;
		} finally {
			this.loading = false;
		}
	}

	initEffects(): void {
		if (!browser) return;
		this.runScheduler();
		this.schedulerInterval = setInterval(() => this.runScheduler(), 60_000);
	}

	private runScheduler(): void {
		this.schedulerTick = Date.now();
		const active = this.todayActionViews.filter((a) => a.isActive).map((a) => a.id);
		this.activeActionIds = active;

		if (this.todayInstance?.status === 'pending' && active.length > 0) {
			this.activateInstance(this.todayInstance.id).catch(console.warn);
		}
	}

	private async refreshAll(): Promise<void> {
		const [allTemplates, actions, instances] = await Promise.all([
			this.templateRepo.findAll(),
			this.actionRepo.findAll(),
			this.instanceRepo.findRecent(30)
		]);

		this.templates = allTemplates.sort((a, b) => {
			if (a.is_default !== b.is_default) return b.is_default - a.is_default;
			return a.name.localeCompare(b.name);
		});

		this.actions = actions;
		this.instances = instances;

		const todayInst = instances.find((i) => i.date === this.todayDate);
		if (todayInst) {
			this.completions = await this.completionRepo.findByInstance(todayInst.id);
		} else {
			this.completions = [];
		}
	}

	private async maybeRefresh(): Promise<void> {
		// No manual refresh needed with liveQuery, but keeping function to satisfy references
	}

	private async ensureDefaultTemplate(): Promise<void> {
		// Seeding logic removed as requested
	}

	getActionsForTemplate(templateId: string): RoutineAction[] {
		return sortActions(this.actions.filter((a) => a.template_id === templateId));
	}

	async createTemplate(input: CreateTemplateInput): Promise<RoutineTemplate> {
		const template = await this.templateRepo.create(input);
		await this.maybeRefresh();
		return template;
	}

	async updateTemplate(id: string, input: Partial<CreateTemplateInput>): Promise<void> {
		await this.templateRepo.update(id, input);
		await this.maybeRefresh();
	}

	async deleteTemplate(id: string): Promise<void> {
		await this.actionRepo.deleteByTemplate(id);
		await this.templateRepo.delete(id);
		await this.maybeRefresh();
	}

	async createAction(input: CreateActionInput): Promise<RoutineAction> {
		const action = await this.actionRepo.create(input);
		await this.maybeRefresh();
		return action;
	}

	async updateAction(id: string, input: Partial<CreateActionInput>): Promise<void> {
		await this.actionRepo.update(id, input);
		await this.maybeRefresh();
	}

	async deleteAction(id: string): Promise<void> {
		await this.actionRepo.delete(id);
		await this.maybeRefresh();
	}

	async startToday(templateId?: string): Promise<RoutineInstance> {
		const existing = await this.instanceRepo.findByDate(this.todayDate);
		if (existing) return existing;

		const template =
			(templateId ? this.templates.find((t) => t.id === templateId) : null) ??
			pickTemplateForDate(this.templates.filter((t) => t.active === 1));

		if (!template) throw new Error('No routine template available for today');

		const instance = await this.instanceRepo.create({
			date: this.todayDate,
			template_id: template.id,
			status: 'active'
		});

		await this.maybeRefresh();
		return instance;
	}

	private async activateInstance(instanceId: string): Promise<void> {
		await this.instanceRepo.update(instanceId, {
			status: 'active',
			started_at: new Date().toISOString()
		});
		await this.maybeRefresh();
	}

	async completeAction(actionId: string, notes?: string, actualQty?: number): Promise<void> {
		const instance = this.todayInstance ?? (await this.startToday());
		const existing = await this.completionRepo.findByInstanceAndAction(instance.id, actionId);
		if (existing) {
			await this.completionRepo.update(existing.id, { skipped: false, notes: notes ?? null, actual_qty: actualQty ?? null });
		} else {
			await this.completionRepo.create({
				instance_id: instance.id,
				action_id: actionId,
				notes: notes ?? null,
				actual_qty: actualQty ?? null
			});
		}
		await this.syncInstanceProgress(instance.id);
		await this.maybeRefresh();
	}

	async skipAction(actionId: string, reason?: string): Promise<void> {
		const instance = this.todayInstance ?? (await this.startToday());
		const existing = await this.completionRepo.findByInstanceAndAction(instance.id, actionId);
		if (existing) {
			await this.completionRepo.update(existing.id, { skipped: true, skip_reason: reason ?? null });
		} else {
			await this.completionRepo.create({
				instance_id: instance.id,
				action_id: actionId,
				skipped: true,
				skip_reason: reason ?? null
			});
		}
		await this.syncInstanceProgress(instance.id);
		await this.maybeRefresh();
	}

	async undoAction(actionId: string): Promise<void> {
		const instance = this.todayInstance;
		if (!instance) return;
		await this.completionRepo.deleteByInstanceAndAction(instance.id, actionId);
		await this.syncInstanceProgress(instance.id);
		await this.maybeRefresh();
	}

	private async syncInstanceProgress(instanceId: string): Promise<void> {
		const instance = await this.instanceRepo.findById(instanceId);
		if (!instance) return;

		const actions = sortActions(this.actions.filter((a) => a.template_id === instance.template_id));
		const completions = await this.completionRepo.findByInstance(instanceId);
		const stats = computeStats(actions, completions);

		const allDone = stats.total > 0 && stats.completed + stats.skipped >= stats.total;
		await this.instanceRepo.update(instanceId, {
			stats_json: JSON.stringify(stats),
			status: allDone ? 'completed' : 'active',
			completed_at: allDone ? new Date().toISOString() : null
		});
	}

	destroy(): void {
		for (const cleanup of this.watchCleanups) cleanup();
		this.watchCleanups = [];
		if (this.schedulerInterval) {
			clearInterval(this.schedulerInterval);
			this.schedulerInterval = null;
		}
		this.initialized = false;
		this.initPromise = null;
	}
}

export const routineStore = new RoutineStore();
