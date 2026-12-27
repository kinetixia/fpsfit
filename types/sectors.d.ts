export class Sectors {
    /**
     * @param {{ world: {size:number,sectors:object[],wide?:object[]} | ((i:number,j:number,size:number)=>object|null),
     * load: (tile:any,level:string,signal:AbortSignal)=>unknown, show?:(item:any,on:boolean,tile:any,level:string)=>void,
     * drop?:(item:any,tile:any,level:string)=>void, prepare?:Function, weigh?:Function, size?:number, top?:number,
     * reach?:{near?:number,data?:number,fine?:number,end?:number},memory?:number,loads?:number,budget?:number,frame?:{level:number},idleSeconds?:number,
     * inView?:(box:number[],distance:number)=>boolean,now?:()=>number,onError?:(error:Error,tile:any,level:string)=>void }} options
     */
    constructor({ world, load, inView, show, drop, prepare, weigh, size, top, reach, memory, loads, budget, frame, idleSeconds, now, onError }: {
        world: {
            size: number;
            sectors: object[];
            wide?: object[];
        } | ((i: number, j: number, size: number) => object | null);
        load: (tile: any, level: string, signal: AbortSignal) => unknown;
        show?: (item: any, on: boolean, tile: any, level: string) => void;
        drop?: (item: any, tile: any, level: string) => void;
        prepare?: Function;
        weigh?: Function;
        size?: number;
        top?: number;
        reach?: {
            near?: number;
            data?: number;
            fine?: number;
            end?: number;
        };
        memory?: number;
        loads?: number;
        budget?: number;
        frame?: {
            level: number;
        };
        idleSeconds?: number;
        inView?: (box: number[], distance: number) => boolean;
        now?: () => number;
        onError?: (error: Error, tile: any, level: string) => void;
    });
    endless: boolean;
    make: {
        size: number;
        sectors: object[];
        wide?: object[];
    } | ((i: number, j: number, size: number) => object | null);
    known: Map<any, any>;
    top: number;
    maps: Map<any, any>;
    reach: {
        near: number;
        data: number;
        fine: number;
        end: number;
    };
    slots: Map<any, any>;
    squeeze: number;
    time: number;
    speed: {
        x: number;
        y: number;
        z: number;
    };
    eye: {
        x: number;
        y: number;
        z: number;
    };
    planned: {
        time: number;
        x: number;
        y: number;
        z: number;
    };
    dirty: boolean;
    running: number;
    bytes: number;
    shown: Set<any>;
    split: Set<any>;
    close: Set<any>;
    queue: any[];
    waiting: number;
    gone: boolean;
    tile(i: any, j: any, size: any): any;
    parts(t: any): any[];
    tops(eye: any): Generator<any, void, unknown>;
    /**
     * Call once per frame with the place of the camera.
     * @param {{x:number,y:number,z:number}} eye
     * @param {number} [dt]
     * @param {{x:number,z:number}} [view]
     */
    update(eye: {
        x: number;
        y: number;
        z: number;
    }, dt?: number, view?: {
        x: number;
        z: number;
    }): void;
    room: number;
    view: {
        x: number;
        z: number;
    };
    far(t: any): number;
    want(t: any, level: any, d: any, first: any): void;
    has(t: any, level: any): boolean;
    lost(t: any, level: any): boolean;
    plan(): void;
    round: any;
    ahead: {
        x: number;
        y: number;
        z: number;
    };
    cover(t: any): any;
    free(s: any): void;
    tidy(): void;
    pump(): void;
    retryData(): void;
    /** True when the ground under this place is loaded, or when there is none to load. */
    solid(x: any, z: any): boolean;
    /** Things still missing for the picture around the player. 0 means that everything is there. */
    get missing(): number;
    dispose(): void;
}
export { staticPage } from "./batch.js";
export { foliageStream, instanceClipper, species } from "./foliage.js";
export { graphicsSettings, graphicsDefaults } from "./graphics.js";
