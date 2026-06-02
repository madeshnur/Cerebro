export interface PedometerHistory {
    id: string;
    date: string; // YYYY-MM-DD
    steps: number;
    created_at?: string;
    updated_at?: string;
}
