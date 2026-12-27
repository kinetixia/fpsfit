/**
 * @param {string|object} from
 * @param {{scene:object,camera:object,renderer?:object,reach?:{near?:number,data?:number,end?:number,fine?:number},
 * frame?:{level:number},idleSeconds?:number,packetize?:Function,cull?:boolean,memory?:number,budget?:number,hide?:boolean,cast?:Function,onProgress?:(fraction:number)=>void}} options
 */
export function openWorld(from: string | object, { scene, camera, renderer, reach, memory, budget, frame, idleSeconds, packetize, cull, hide, cast, onProgress }?: {
    scene: object;
    camera: object;
    renderer?: object;
    reach?: {
        near?: number;
        data?: number;
        end?: number;
        fine?: number;
    };
    frame?: {
        level: number;
    };
    idleSeconds?: number;
    packetize?: Function;
    cull?: boolean;
    memory?: number;
    budget?: number;
    hide?: boolean;
    cast?: Function;
    onProgress?: (fraction: number) => void;
}): Promise<{
    root: any;
    sectors: Sectors;
    info: any;
    props: any[];
    wide: any;
    renderer: any;
    camera: any;
    scene: any;
    start: any;
    look: any;
    materials: Map<any, any>;
    reach: {
        near: number;
        data: number;
        fine: number;
        end: number;
    };
    hidden: Hidden;
    on(name: any, f: any): /*elided*/ any;
    off(name: any, f: any): /*elided*/ any;
    update(dt?: number): void;
    /** Waits until everything around the camera is loaded. Call it behind the loading screen. */
    settle({ timeout }?: {
        timeout?: number;
    }): Promise<boolean>;
    /** After moving, hiding or resizing the `object` of a prop. The world remembers it when the player comes back. */
    sync(...list: any[]): void;
    saveProps(): any[][];
    restoreProps(rows: any): void;
    refresh(): void;
    groundAt: (x: any, z: any) => {
        y: any;
        surface: any;
        tag: any;
    };
    pushOut: (p: any, radius?: number) => any;
    ready: (x: any, z: any) => boolean;
    readonly solids: any[];
    facts(): {
        inFrame: number;
        instances: number;
        near: number;
        far: number;
        wide: number;
        hidden: any;
        loading: number;
        memory: number;
        reach: number;
    };
    dispose(): void;
}>;
export class Hidden {
    constructor(renderer: any, camera: any, root: any, changed?: () => void);
    box: any;
    paint: any;
    map: any;
    plain: any;
    wrap: (lights: any, scene: any, view: any) => any;
    show(thing: any, on: any, tile: any, level: any): void;
    open: {
        thing: any;
        tile: any;
        level: any;
        meshes: any[];
        hidden: boolean;
        unseen: number;
        query: any;
        waiting: boolean;
        asked: number;
        turn: number;
    };
    set(e: any, on: any): void;
    is(id: any): any;
    update(eye: any): void;
    dispose(): void;
}
import { Sectors } from './sectors.js';
