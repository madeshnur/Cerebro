import { browser } from '$app/environment';

export interface GeoPosition {
	latitude: number;
	longitude: number;
	accuracy: number;
}

export class LocationError extends Error {
	constructor(
		message: string,
		public code: 'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'unknown'
	) {
		super(message);
		this.name = 'LocationError';
	}
}

export function isGeolocationSupported(): boolean {
	return browser && typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function getCurrentPosition(): Promise<GeoPosition> {
	return new Promise((resolve, reject) => {
		if (!isGeolocationSupported()) {
			reject(new LocationError('Geolocation is not supported on this device.', 'unsupported'));
			return;
		}

		navigator.geolocation.getCurrentPosition(
			(position) => {
				resolve({
					latitude: position.coords.latitude,
					longitude: position.coords.longitude,
					accuracy: position.coords.accuracy
				});
			},
			(error) => {
				const codeMap: Record<number, LocationError['code']> = {
					1: 'denied',
					2: 'unavailable',
					3: 'timeout'
				};
				const code = codeMap[error.code] ?? 'unknown';
				const messages: Record<LocationError['code'], string> = {
					unsupported: 'Geolocation is not supported.',
					denied: 'Location permission was denied. Enable it in browser or device settings.',
					unavailable: 'Location is unavailable. Check GPS or network.',
					timeout: 'Location request timed out. Try again.',
					unknown: error.message || 'Failed to get location.'
				};
				reject(new LocationError(messages[code], code));
			},
			{ enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
		);
	});
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
	try {
		const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
		const res = await fetch(url, {
			headers: { Accept: 'application/json', 'User-Agent': 'Cerebro/1.0' }
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { display_name?: string };
		return data.display_name ?? null;
	} catch {
		return null;
	}
}

export function formatCoordinates(latitude: number, longitude: number): string {
	return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}
