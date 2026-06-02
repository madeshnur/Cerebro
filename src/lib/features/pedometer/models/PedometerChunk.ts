export interface PedometerChunk {
    id: string;
    start_time: number;
    end_time: number;
    steps: number;
    activity: string;
    created_at?: string;
    updated_at?: string;
}
