import { pomodoroStore } from './pomodoro.store.svelte';
import { taskStore } from '$lib/features/tasks/task.store.svelte';

export async function selectFocusTask(taskId: string): Promise<void> {
	pomodoroStore.focusTask(taskId);
}

export async function startFocusForTask(taskId: string): Promise<void> {
	pomodoroStore.focusTask(taskId);
	await markTaskInProgress(taskId);
	await pomodoroStore.start();
}

export async function markTaskInProgress(taskId: string): Promise<void> {
	const task = taskStore.tasks.find((t) => t.id === taskId);
	const inProgress = taskStore.statuses.find((s) => s.type === 'in_progress');
	if (task?.status_type === 'todo' && inProgress) {
		await taskStore.taskRepo.update(taskId, { status_id: inProgress.id });
	}
}

export async function completeFocusTask(taskId: string): Promise<void> {
	const doneStatus = taskStore.statuses.find((s) => s.type === 'done');
	if (doneStatus) {
		await taskStore.taskRepo.update(taskId, { status_id: doneStatus.id });
	}
	pomodoroStore.focusTask(null);
}

export async function toggleSubtaskDone(subtaskId: string): Promise<void> {
	const subtask = taskStore.tasks.find((t) => t.id === subtaskId);
	if (!subtask) return;

	const doneStatus = taskStore.statuses.find((s) => s.type === 'done');
	const todoStatus = taskStore.statuses.find((s) => s.type === 'todo');
	if (!doneStatus || !todoStatus) return;

	const newStatusId = subtask.status_type === 'done' ? todoStatus.id : doneStatus.id;
	await taskStore.taskRepo.update(subtaskId, { status_id: newStatusId });
}
