// Pomodoro Timer Worker — accurate timing off the main thread

let timerId: ReturnType<typeof setInterval> | null = null;
let endTime: number | null = null;
let mode: 'work' | 'break' = 'work';
let pausedRemainingMs = 0;

self.onmessage = (e: MessageEvent) => {
	const { command, payload } = e.data;

	switch (command) {
		case 'START':
			startTimer(payload);
			break;
		case 'PAUSE':
			pauseTimer();
			break;
		case 'RESET':
			resetTimer();
			break;
		case 'SYNC':
			if (timerId && payload.endTime) {
				endTime = payload.endTime;
			}
			break;
	}
};

function startTimer(payload: {
	durationMs?: number;
	endTime?: number;
	mode?: 'work' | 'break';
}) {
	if (timerId) clearInterval(timerId);

	mode = payload.mode || 'work';

	if (payload.endTime) {
		endTime = payload.endTime;
	} else if (payload.durationMs) {
		endTime = Date.now() + payload.durationMs;
	} else if (pausedRemainingMs > 0) {
		endTime = Date.now() + pausedRemainingMs;
		pausedRemainingMs = 0;
	}

	if (!endTime) return;

	tick();
	timerId = setInterval(tick, 1000);
}

function tick() {
	if (!endTime) return;

	const remainingMs = Math.max(0, endTime - Date.now());

	self.postMessage({
		type: 'TICK',
		payload: { remainingMs, timestamp: Date.now(), mode }
	});

	if (remainingMs <= 0) {
		if (timerId) clearInterval(timerId);
		timerId = null;
		self.postMessage({ type: 'COMPLETE', payload: { mode } });
	}
}

function pauseTimer() {
	if (timerId) {
		clearInterval(timerId);
		timerId = null;
	}

	if (endTime) {
		pausedRemainingMs = Math.max(0, endTime - Date.now());
		self.postMessage({
			type: 'PAUS_STATE',
			payload: { remainingMs: pausedRemainingMs, mode }
		});
	}
}

function resetTimer() {
	if (timerId) {
		clearInterval(timerId);
		timerId = null;
	}
	endTime = null;
	pausedRemainingMs = 0;
}

export {};
