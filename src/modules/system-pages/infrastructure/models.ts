import type { SystemPageType } from "../domain/system-page-type";

export type SystemPageSummary = {
    readonly type: SystemPageType;
    readonly updatedAt: Date;
};

export type SystemPageContent = {
    readonly type: SystemPageType;
    readonly htmlContent: string;
    readonly updatedAt: Date;
};
