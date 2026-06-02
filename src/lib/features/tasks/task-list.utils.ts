export type SortField = 'created_at' | 'updated_at' | 'priority_level' | 'title';
export type SortDirection = 'asc' | 'desc';
export type StatusFilter = 'all' | 'todo' | 'in_progress' | 'done';

export interface TaskListFilters {
	categoryId: string | null;
	statusFilter: StatusFilter;
	search: string;
	sortField: SortField;
	sortDirection: SortDirection;
}

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
	{ value: 'updated_at', label: 'Recently updated' },
	{ value: 'created_at', label: 'Date created' },
	{ value: 'priority_level', label: 'Priority' },
	{ value: 'title', label: 'Title' }
];

export const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
	{ value: 'all', label: 'All' },
	{ value: 'todo', label: 'To Do' },
	{ value: 'in_progress', label: 'In Progress' },
	{ value: 'done', label: 'Done' }
];

export function buildTaskTree(flatTasks: any[]): any[] {
	const map = new Map<string, any>();
	const roots: any[] = [];

	for (const task of flatTasks) {
		map.set(task.id, { ...task, children: [] });
	}

	for (const task of flatTasks) {
		const node = map.get(task.id);
		if (task.parent_id && map.has(task.parent_id)) {
			map.get(task.parent_id).children.push(node);
		} else {
			roots.push(node);
		}
	}

	return roots;
}

function filterWithAncestors(tasks: any[], predicate: (task: any) => boolean): any[] {
	const byId = new Map(tasks.map((t) => [t.id, t]));
	const included = new Set<string>();

	for (const task of tasks) {
		if (!predicate(task)) continue;

		let current: any = task;
		while (current) {
			included.add(current.id);
			current = current.parent_id ? byId.get(current.parent_id) : null;
		}
	}

	return tasks.filter((t) => included.has(t.id));
}

function matchesSearch(task: any, search: string): boolean {
	const query = search.trim().toLowerCase();
	if (!query) return true;
	return task.title?.toLowerCase().includes(query) ?? false;
}

function matchesStatus(task: any, statusFilter: StatusFilter): boolean {
	if (statusFilter === 'all') return true;
	return task.status_type === statusFilter;
}

export function applyTaskListFilters(tasks: any[], filters: TaskListFilters): any[] {
	let filtered = filterWithAncestors(tasks, (task) => {
		return matchesSearch(task, filters.search) && matchesStatus(task, filters.statusFilter);
	});

	if (filters.categoryId) {
		filtered = filterWithAncestors(
			filtered,
			(task) => task.category_id === filters.categoryId
		);
	}

	return filtered;
}

function compareTasks(a: any, b: any, field: SortField, direction: SortDirection): number {
	const mult = direction === 'asc' ? 1 : -1;

	switch (field) {
		case 'title':
			return mult * (a.title ?? '').localeCompare(b.title ?? '');
		case 'priority_level':
			return mult * ((a.priority_level ?? 0) - (b.priority_level ?? 0));
		case 'created_at':
			return mult * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
		case 'updated_at':
			return mult * (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime());
		default:
			return 0;
	}
}

export function sortTaskTree(
	nodes: any[],
	field: SortField,
	direction: SortDirection
): any[] {
	return [...nodes]
		.sort((a, b) => compareTasks(a, b, field, direction))
		.map((node) => ({
			...node,
			children: sortTaskTree(node.children ?? [], field, direction)
		}));
}

export function getFilteredTaskTree(tasks: any[], filters: TaskListFilters): any[] {
	const filtered = applyTaskListFilters(tasks, filters);
	const tree = buildTaskTree(filtered);
	return sortTaskTree(tree, filters.sortField, filters.sortDirection);
}

export function countTasksInTree(nodes: any[]): number {
	return nodes.reduce((sum, node) => sum + 1 + countTasksInTree(node.children ?? []), 0);
}

export function countTasksByCategory(tasks: any[], categoryId: string | null): number {
	if (!categoryId) return tasks.length;
	return tasks.filter((t) => t.category_id === categoryId).length;
}
