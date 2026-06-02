import type { StatusFilter } from '$lib/features/tasks/task-list.utils';

export interface FocusTaskFilters {
	categoryId: string | null;
	search: string;
	statusFilter: Exclude<StatusFilter, 'done'>;
}

export function getActiveTasks(tasks: any[]): any[] {
	return tasks.filter((t) => t.status_type !== 'done');
}

export function countActiveTasksByCategory(tasks: any[], categoryId: string | null): number {
	const active = getActiveTasks(tasks);
	if (!categoryId) return active.length;
	return active.filter((t) => t.category_id === categoryId).length;
}

export function filterFocusTasks(tasks: any[], filters: FocusTaskFilters): any[] {
	let result = getActiveTasks(tasks);

	if (filters.categoryId) {
		result = result.filter((t) => t.category_id === filters.categoryId);
	}

	if (filters.statusFilter !== 'all') {
		result = result.filter((t) => t.status_type === filters.statusFilter);
	}

	const query = filters.search.trim().toLowerCase();
	if (query) {
		result = result.filter((t) => t.title?.toLowerCase().includes(query));
	}

	return [...result].sort((a, b) => {
		const priorityDiff = (b.priority_level ?? 0) - (a.priority_level ?? 0);
		if (priorityDiff !== 0) return priorityDiff;
		return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
	});
}

export function getSubtasks(tasks: any[], parentId: string): any[] {
	return tasks
		.filter((t) => t.parent_id === parentId)
		.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

export function getParentTask(tasks: any[], task: any): any | null {
	if (!task?.parent_id) return null;
	return tasks.find((t) => t.id === task.parent_id) ?? null;
}

export function getSubtaskProgress(tasks: any[], parentId: string): { done: number; total: number } {
	const subtasks = getSubtasks(tasks, parentId);
	if (subtasks.length === 0) return { done: 0, total: 0 };
	const done = subtasks.filter((t) => t.status_type === 'done').length;
	return { done, total: subtasks.length };
}

export const FOCUS_STATUS_FILTERS: { value: FocusTaskFilters['statusFilter']; label: string }[] =
	[
		{ value: 'all', label: 'All' },
		{ value: 'todo', label: 'To Do' },
		{ value: 'in_progress', label: 'In Progress' }
	];
