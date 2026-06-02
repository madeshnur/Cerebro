export function formatPomodoroTime(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
	const total = Math.floor(seconds);
	const minutes = Math.floor(total / 60);
	const secs = total % 60;
	return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function getLocalDateString(date = new Date()): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export type TimerAnimation = 'classic' | 'wave';

export const TIMER_ANIMATION_OPTIONS: { value: TimerAnimation; label: string }[] = [
	{ value: 'classic', label: 'Classic ring' },
	{ value: 'wave', label: 'Wave fill' }
];
