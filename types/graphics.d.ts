export function graphicsSettings(key: string, storage: any, { distances, defaults }?: {
    distances?: number[];
    defaults?: {};
}): {
    readonly value: Readonly<{
        [k: string]: any;
    }>;
    subscribe(fn: any): () => boolean;
    change(values: any): void;
    reset(): void;
};
export const graphicsDefaults: Readonly<{
    shadows: false;
    effects: false;
    grass: true;
    distance: 320;
}>;
