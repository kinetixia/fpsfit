export function graphicsSettings(key: string, storage: any): {
    readonly value: Readonly<{
        shadows: false;
        effects: false;
        grass: true;
        distance: 320;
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
