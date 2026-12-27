export class Pilot {
    constructor({ renderer, world, goal, switches, pixels, adaptiveVisuals, shadows, remember, now, onChange }?: {
        renderer?: any;
        world?: any;
        goal?: number;
        switches?: any[];
        pixels?: any;
        adaptiveVisuals?: boolean;
        shadows?: boolean;
        remember?: string;
        now?: () => number;
        onChange?: any;
    });
    switches: any[];
    shade: number;
    scenes: Map<any, any>;
    scene: string;
    cpu: any[];
    gpu: any[];
    gap: any[];
    last: any;
    trial: any;
    calm: number;
    slow: number;
    patience: number;
    skip: number;
    frame: number;
    log: any[];
    timers: any[];
    hide: boolean;
    gl: any;
    clock: any;
    levels: any;
    first(): any;
    state(name?: string): any;
    apply(all?: boolean): void;
    load(): void;
    save(): void;
    /** Runs the drawing of one frame and measures it. */
    draw(work: any): void;
    look(): void;
    floor: any;
    enter(scene: any): void;
    next: any;
    since: number;
    clear(skip?: number): void;
    span: any;
    note(what: any, value: any, extra: any): void;
    /** One measured frame in milliseconds. `gpu` may be missing: not every browser tells it. */
    sample({ cpu, gpu, gap }: {
        cpu: any;
        gpu: any;
        gap: any;
    }): void;
    judge(m: any): void;
    now_: any;
    turn(sw: any, level: any): void;
    try(sw: any, step: any, before: any): void;
    drop(): void;
    /** What is chosen now and why, for a debug line in the game. */
    get facts(): any;
    dispose(): void;
}
