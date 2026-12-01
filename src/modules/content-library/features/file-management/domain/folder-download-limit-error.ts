export class FolderDownloadLimitExceededError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "FolderDownloadLimitExceededError";
    }
}
