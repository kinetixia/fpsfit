export function member(url: any, span: any, signal: any): Promise<ArrayBuffer>;
export function archiveReader(archive: any, base: any): {
    stop: () => void;
    get(name: any, signal?: AbortSignal): Promise<any>;
};
