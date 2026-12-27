export function staticPage(T: any, scene: any, capacity?: number, indices?: number): {
    show: (m: any, on?: boolean) => void;
    readonly mesh: any;
    readonly size: number;
    dispose(): void;
};
