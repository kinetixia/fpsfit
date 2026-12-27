export function foliageStream({ files, field, height, load, plants, frame, onError }: {
    files: any;
    field: any;
    height: any;
    load: any;
    plants?: string[];
    frame: any;
    onError?: () => void;
}): {
    add: (key: any, raw: any) => boolean;
    update: (px: any, pz: any) => number;
    warm: (px: any, pz: any, radius?: number) => Promise<void>;
    dispose: () => void;
    readonly size: number;
};
export function instanceClipper(THREE: any, field: any, lensFrustum: any, vp: any, masked: any, counts: any): (eye: any, force?: boolean) => void;
export const species: string[];
