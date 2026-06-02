import type { ActionType, ActiveActionView, CompletionStats, RoutineAction, RoutineCompletion, RoutineTemplate } from './models/routine.types.js';

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const ACTION_TYPE_OPTIONS: { value: ActionType; label: string; icon: string }[] = [
	{ value: 'task', label: 'Task', icon: 'list-todo' },
	{ value: 'pomodoro', label: 'Focus', icon: 'timer' },
	{ value: 'learning', label: 'Learning', icon: 'book-open' },
	{ value: 'workout', label: 'Workout', icon: 'dumbbell' },
	{ value: 'custom', label: 'Custom', icon: 'sparkles' }
];

export const PRIORITY_OPTIONS = [
	{ value: 'low', label: 'Low', color: 'text-muted-foreground' },
	{ value: 'medium', label: 'Medium', color: 'text-blue-600' },
	{ value: 'high', label: 'High', color: 'text-amber-600' },
	{ value: 'critical', label: 'Critical', color: 'text-destructive' }
] as const;

export const TEMPLATE_COLORS = [
	'#6366f1',
	'#8b5cf6',
	'#ec4899',
	'#f97316',
	'#22c55e',
	'#06b6d4',
	'#eab308'
];

export function getLocalDateString(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function parseScheduleDays(raw: string | null): number[] | null {
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return null;
		return parsed.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6);
	} catch {
		return null;
	}
}

export function templateMatchesDate(template: RoutineTemplate, date = new Date()): boolean {
	if (template.active !== 1) return false;
	const days = parseScheduleDays(template.schedule_days);
	if (!days || days.length === 0) return true;
	return days.includes(date.getDay());
}

export function pickTemplateForDate(
	templates: RoutineTemplate[],
	date = new Date()
): RoutineTemplate | null {
	const matching = templates.filter((t) => templateMatchesDate(t, date));
	if (matching.length === 0) return null;
	return matching.find((t) => t.is_default === 1) ?? matching[0];
}

export function parseTimeToMinutes(time: string): number {
	const [h, m] = time.split(':').map(Number);
	return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesToTime(minutes: number): string {
	const h = Math.floor(minutes / 60) % 24;
	const m = minutes % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const MINUTES_PER_DAY = 24 * 60;

/** End time is on the next calendar day (e.g. 21:00 → 06:00). */
export function isOvernightTimeRange(timeStart: string, timeEnd: string): boolean {
	return parseTimeToMinutes(timeEnd) < parseTimeToMinutes(timeStart);
}

export function resolveActionEndTime(
	action: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>
): string {
	if (action.time_end) return action.time_end;
	return minutesToTime(parseTimeToMinutes(action.time_start) + (action.duration_minutes ?? 30));
}

export function isOvernightAction(
	action: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>
): boolean {
	if (!action.time_end) return false;
	return isOvernightTimeRange(action.time_start, action.time_end);
}

/** @deprecated Use resolveActionEndTime + parseTimeToMinutes for overnight-aware logic. */
export function getActionEndMinutes(action: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>): number {
	return parseTimeToMinutes(resolveActionEndTime(action));
}

export function computeDurationMinutes(timeStart: string, timeEnd: string): number {
	const start = parseTimeToMinutes(timeStart);
	const end = parseTimeToMinutes(timeEnd);
	if (end > start) return end - start;
	if (end < start) return MINUTES_PER_DAY - start + end;
	return 0;
}

export function isValidTimeRange(timeStart: string, timeEnd: string): boolean {
	return parseTimeToMinutes(timeStart) !== parseTimeToMinutes(timeEnd);
}

export function formatTimeDisplay(time: string): string {
	const [hStr, mStr] = time.split(':');
	let h = Number(hStr);
	const m = mStr ?? '00';
	const ampm = h >= 12 ? 'PM' : 'AM';
	h = h % 12 || 12;
	return `${h}:${m} ${ampm}`;
}

export function formatMinutesDuration(minutes: number | null | undefined): string {
	if (!minutes) return '';
	if (minutes < 60) return `${minutes}m`;
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatTimeRange(
	action: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>
): string {
	const end = resolveActionEndTime(action);
	const overnight = isOvernightAction(action);
	const suffix = overnight ? ' (next day)' : '';
	return `${formatTimeDisplay(action.time_start)} – ${formatTimeDisplay(end)}${suffix}`;
}

function timeRangeIntervals(
	start: number,
	end: number,
	overnight: boolean
): [number, number][] {
	if (overnight) return [[start, MINUTES_PER_DAY], [0, end]];
	return [[start, end]];
}

function intervalsOverlap(a: [number, number][], b: [number, number][]): boolean {
	for (const [a0, a1] of a) {
		for (const [b0, b1] of b) {
			if (a0 < b1 && b0 < a1) return true;
		}
	}
	return false;
}

const PRIORITY_RANK: Record<string, number> = {
	critical: 4,
	high: 3,
	medium: 2,
	low: 1
};

export function priorityRank(priority: string): number {
	return PRIORITY_RANK[priority] ?? 0;
}

export function actionsOverlap(
	a: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>,
	b: Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>
): boolean {
	const aStart = parseTimeToMinutes(a.time_start);
	const aEnd = parseTimeToMinutes(resolveActionEndTime(a));
	const bStart = parseTimeToMinutes(b.time_start);
	const bEnd = parseTimeToMinutes(resolveActionEndTime(b));
	const aOvernight = isOvernightAction(a);
	const bOvernight = isOvernightAction(b);

	if (!aOvernight && !bOvernight) {
		return aStart < bEnd && bStart < aEnd;
	}

	return intervalsOverlap(
		timeRangeIntervals(aStart, aEnd, aOvernight),
		timeRangeIntervals(bStart, bEnd, bOvernight)
	);
}

export interface ActionTimeGroup<T extends Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'> = RoutineAction> {
	key: string;
	rangeStart: string;
	rangeEnd: string;
	overnight: boolean;
	actions: T[];
}

function buildGroupRange<T extends Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes'>>(actions: T[]): Pick<ActionTimeGroup<T>, 'rangeStart' | 'rangeEnd' | 'overnight'> {
	const overnight = actions.some(isOvernightAction);
	if (overnight) {
		const anchor = actions.find(isOvernightAction) ?? actions[0];
		return {
			rangeStart: anchor.time_start,
			rangeEnd: resolveActionEndTime(anchor),
			overnight: true
		};
	}
	const startMin = Math.min(...actions.map((a) => parseTimeToMinutes(a.time_start)));
	const endMin = Math.max(...actions.map((a) => parseTimeToMinutes(resolveActionEndTime(a))));
	return {
		rangeStart: minutesToTime(startMin),
		rangeEnd: minutesToTime(endMin),
		overnight: false
	};
}

export function groupOverlappingActions<T extends Pick<RoutineAction, 'time_start' | 'time_end' | 'duration_minutes' | 'id' | 'priority'>>(actions: T[]): ActionTimeGroup<T>[] {
	if (actions.length === 0) return [];

	let groups: ActionTimeGroup<T>[] = [];

	for (const action of sortActions(actions as any) as any) {
		const mergeIndices: number[] = [];
		for (let i = 0; i < groups.length; i++) {
			if (groups[i].actions.some((a) => actionsOverlap(a, action))) {
				mergeIndices.push(i);
			}
		}

		if (mergeIndices.length === 0) {
			const range = buildGroupRange([action]);
			groups.push({
				key: `${parseTimeToMinutes(action.time_start)}-${parseTimeToMinutes(resolveActionEndTime(action))}-${action.id}`,
				...range,
				actions: [action]
			});
			continue;
		}

		const merged = [action, ...mergeIndices.flatMap((i) => groups[i].actions)] as T[];
		for (const idx of [...mergeIndices].sort((a, b) => b - a)) {
			groups.splice(idx, 1);
		}

		merged.sort((a, b) => {
			const p = priorityRank(b.priority) - priorityRank(a.priority);
			if (p !== 0) return p;
			return parseTimeToMinutes(a.time_start) - parseTimeToMinutes(b.time_start);
		});

		const range = buildGroupRange(merged);
		groups.push({
			key: `${parseTimeToMinutes(range.rangeStart)}-${parseTimeToMinutes(range.rangeEnd)}-${range.overnight}`,
			...range,
			actions: merged
		});
	}

	return groups.sort((a, b) => parseTimeToMinutes(a.rangeStart) - parseTimeToMinutes(b.rangeStart));
}

export function isActionActiveNow(action: RoutineAction, now = new Date()): boolean {
	const current = now.getHours() * 60 + now.getMinutes();
	const start = parseTimeToMinutes(action.time_start);
	const end = parseTimeToMinutes(resolveActionEndTime(action));

	if (isOvernightAction(action)) {
		return current >= start || current < end;
	}
	return current >= start && current < end;
}

export function isActionPast(action: RoutineAction, now = new Date()): boolean {
	const current = now.getHours() * 60 + now.getMinutes();
	const start = parseTimeToMinutes(action.time_start);
	const end = parseTimeToMinutes(resolveActionEndTime(action));

	if (isOvernightAction(action)) {
		return current >= end && current < start;
	}
	return current >= end;
}

export function buildActionViews(
	actions: RoutineAction[],
	completions: RoutineCompletion[],
	now = new Date()
): ActiveActionView[] {
	const completionMap = new Map(completions.map((c) => [c.action_id, c]));

	return actions.map((action) => {
		const completion = completionMap.get(action.id);
		const isCompleted = !!completion && completion.skipped === 0;
		const isSkipped = !!completion && completion.skipped === 1;
		const isActive = !isCompleted && !isSkipped && isActionActiveNow(action, now);

		return {
			...action,
			isActive,
			isCompleted,
			isSkipped,
			completion
		};
	});
}

export function computeStats(
	actions: RoutineAction[],
	completions: RoutineCompletion[]
): CompletionStats {
	const required = actions.filter((a) => a.required === 1);
	const total = required.length;
	let completed = 0;
	let skipped = 0;

	const map = new Map(completions.map((c) => [c.action_id, c]));
	for (const action of required) {
		const c = map.get(action.id);
		if (!c) continue;
		if (c.skipped === 1) skipped++;
		else completed++;
	}

	return { total, completed, skipped };
}

export function progressPercent(stats: CompletionStats): number {
	if (stats.total === 0) return 0;
	return Math.round(((stats.completed + stats.skipped) / stats.total) * 100);
}

export function sortActions(actions: RoutineAction[]): RoutineAction[] {
	return [...actions].sort((a, b) => {
		const startDiff = parseTimeToMinutes(a.time_start) - parseTimeToMinutes(b.time_start);
		if (startDiff !== 0) return startDiff;
		const pDiff = priorityRank(b.priority) - priorityRank(a.priority);
		if (pDiff !== 0) return pDiff;
		if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
		return a.title.localeCompare(b.title);
	});
}

export function formatScheduleDays(raw: string | null): string {
	const days = parseScheduleDays(raw);
	if (!days || days.length === 0 || days.length === 7) return 'Every day';
	if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays';
	if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
	return days.map((d) => DAY_LABELS[d]).join(', ');
}
