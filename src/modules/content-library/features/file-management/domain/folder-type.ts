export const FolderType = {
    system: "system",
    dynamic: "dynamic",
} as const;

export type FolderType = (typeof FolderType)[keyof typeof FolderType];

export function isValidFolderType(value: string): value is FolderType {
    return Object.values(FolderType).includes(value as FolderType);
}
