export interface SavedLocation {
	id: string;
	name: string;
	latitude: number;
	longitude: number;
	accuracy: number | null;
	address: string | null;
	is_current: number;
	created_at: string;
	updated_at: string;
}
