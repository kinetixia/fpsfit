/**
 * @param {object} world
 * @param {object} physics
 * @param {{addCity?:Function,each?:number,[key:string]:unknown}} [options]
 */
export function solidWorld(world: object, physics: object, { addCity, each, ...options }?: {
    addCity?: Function;
    each?: number;
    [key: string]: unknown;
}): {
    update(camera: any): void;
    readonly cars: Map<any, any>;
    remove(): void;
};
