export type ActionType = 'task' | 'pomodoro' | 'learning' | 'workout' | 'custom';
export type ActionPriority = 'low' | 'medium' | 'high' | 'critical';
export type InstanceStatus = 'pending' | 'active' | 'completed' | 'skipped';

export interface RoutineTemplate {
	id: string;
	name: string;
	description: string | null;
	color: string | null;
	icon: string | null;
	is_default: number;
	schedule_days: string | null;
	active: number;
	created_at: string;
	updated_at: string;
}

export interface RoutineAction {
	id: string;
	template_id: string;
	time_start: string;
	time_end: string | null;
	duration_minutes: number | null;
	action_type: string;
	title: string;
	description: string | null;
	priority: string;
	icon: string | null;
	required: number;
	sort_order: number;
	target_qty: number | null;
	created_at: string;
	updated_at: string;
}

export interface RoutineInstance {
	id: string;
	date: string;
	template_id: string;
	status: string;
	started_at: string | null;
	completed_at: string | null;
	stats_json: string | null;
	created_at: string;
	updated_at: string;
}

export interface RoutineCompletion {
	id: string;
	instance_id: string;
	action_id: string;
	completed_at: string;
	skipped: number;
	skip_reason: string | null;
	notes: string | null;
	actual_duration: number | null;
	actual_qty: number | null;
}

export interface CompletionStats {
	total: number;
	completed: number;
	skipped: number;
}

export interface ActiveActionView extends RoutineAction {
	isActive: boolean;
	isCompleted: boolean;
	isSkipped: boolean;
	completion?: RoutineCompletion;
}
