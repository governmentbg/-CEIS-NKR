export type FileNameParts = {
    readonly baseName: string;
    readonly extension: string | null;
};

export function splitFileName(name: string): FileNameParts {
    const separatorIndex = name.lastIndexOf(".");

    if (separatorIndex <= 0 || separatorIndex === name.length - 1) {
        return { baseName: name, extension: null };
    }

    return {
        baseName: name.slice(0, separatorIndex),
        extension: name.slice(separatorIndex + 1),
    };
}
