export function block(i: any, j: any, seed?: number): {
    position: number[];
    box: number[];
    surface: string;
}[];
export function district(scene: any, physics: any, { radius, seed }?: {
    radius?: number;
    seed?: number;
}): {
    update(p: any): void;
    pass(x: any, z: any, r?: number): boolean;
    dispose(): void;
};
