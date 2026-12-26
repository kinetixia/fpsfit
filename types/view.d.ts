export function intersects(planes: any, b: any, pad?: number): boolean;
export function viewVolume(): {
    update(camera: any, eye: any, direction: any): boolean;
    stream: (box: any, distance: any) => boolean;
    visible: (box: any) => boolean;
    prop(object: any, bounds: any): any;
};
export function deviceBudget(device?: Navigator): {
    memory: number;
    loads: number;
    budget: number;
    end: number;
};
