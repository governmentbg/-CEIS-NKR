export const preliminaryControlsPath = "/admin/preliminary-controls";

export function preliminaryControlPath(controlId: string): string {
    return `${preliminaryControlsPath}/${controlId}`;
}
