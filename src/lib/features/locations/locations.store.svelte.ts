import { browser } from '$app/environment';
import { getDb } from '$lib/db/index';
import { liveQuery } from 'dexie';
import { SavedLocationRepository } from './saved-location.repository.js';
import type { SavedLocation } from '../../db/types.js';
import {
	getCurrentPosition,
	reverseGeocode,
	type GeoPosition,
	LocationError
} from './location.service.js';

export class LocationsStore {
	locations = $state<SavedLocation[]>([]);
	currentLocation = $state<SavedLocation | null>(null);

	capturing = $state(false);
	captureError = $state<string | null>(null);
	lastCapture = $state<GeoPosition | null>(null);

	private initialized = false;
	private initPromise: Promise<void> | null = null;
	private watchCleanup: (() => void) | null = null;
	private repo!: SavedLocationRepository;

	async init(): Promise<void> {
		if (!browser) return;
		if (this.initPromise) return this.initPromise;
		if (this.initialized) return;

		this.initPromise = this._doInit();
		return this.initPromise;
	}

	private async _doInit(): Promise<void> {
		const db = getDb();
		this.repo = new SavedLocationRepository(db);

		this.watchCleanup = liveQuery(() => 
			this.repo.findAll() // BaseRepo findAll for Dexie returns toArray()
		).subscribe(rows => {
			// Sort in memory since base repo findAll doesn't take sort args anymore
			const sorted = rows.sort((a, b) => {
				if (a.is_current !== b.is_current) return b.is_current - a.is_current;
				return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
			});
			this.applyLocations(sorted);
		}).unsubscribe;

		this.initialized = true;
	}

	private applyLocations(rows: SavedLocation[]): void {
		this.locations = rows;
		this.currentLocation = rows.find((l) => l.is_current === 1) ?? null;
	}

	async refresh(): Promise<void> {
		const rows = await this.repo.findAll();
		const sorted = rows.sort((a, b) => {
			if (a.is_current !== b.is_current) return b.is_current - a.is_current;
			return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
		});
		this.applyLocations(sorted);
	}

	async captureAndSave(name: string, setAsCurrent = true): Promise<SavedLocation> {
		const trimmed = name.trim();
		if (!trimmed) throw new Error('Location name is required');

		this.capturing = true;
		this.captureError = null;

		try {
			const position = await getCurrentPosition();
			this.lastCapture = position;

			const address = await reverseGeocode(position.latitude, position.longitude);

			const saved = await this.repo.create({
				user_id: 'default',
				name: trimmed,
				latitude: position.latitude,
				longitude: position.longitude,
				accuracy: position.accuracy,
				address,
				is_current: setAsCurrent
			});

			return saved;
		} catch (e) {
			const message =
				e instanceof LocationError ? e.message : e instanceof Error ? e.message : 'Capture failed';
			this.captureError = message;
			throw e;
		} finally {
			this.capturing = false;
		}
	}

	async setCurrent(id: string): Promise<void> {
		await this.repo.setCurrent(id);
	}

	async rename(id: string, name: string): Promise<void> {
		const trimmed = name.trim();
		if (!trimmed) return;
		await this.repo.update(id, { name: trimmed });
	}

	async deleteLocation(id: string): Promise<void> {
		await this.repo.delete(id);
	}

	destroy(): void {
		if (this.watchCleanup) {
			this.watchCleanup();
			this.watchCleanup = null;
		}
		this.initialized = false;
		this.initPromise = null;
	}
}

export const locationsStore = new LocationsStore();
