import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import type { ProcedureBatchPreliminaryControlDocumentStatus } from "../domain/procedure-batch-preliminary-control-document-status";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";

export type PreliminaryControlSortColumn = "name" | "createdAt";

export type PreliminaryControlListQuery =
    ListQueryParams<PreliminaryControlSortColumn>;

export type PreliminaryControlListItem = {
    readonly id: string;
    readonly name: string;
    readonly createdAt: Date;
    readonly lastGeneratedAt: Date | null;
    readonly canDelete: boolean;
};

export type PreliminaryControlHeader = {
    readonly id: string;
    readonly name: string;
};

export type PreliminaryControlDocumentVersion = {
    readonly id: string;
    readonly versionNumber: number;
    readonly status: ProcedureBatchPreliminaryControlDocumentStatus;
    readonly generatedAt: Date | null;
    readonly hasPdf: boolean;
};

export type PreliminaryControlDocumentView = {
    readonly control: PreliminaryControlHeader;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
    readonly active: {
        readonly id: string;
        readonly updatedAt: Date;
        readonly htmlContent: string;
        readonly hasPdf: boolean;
    };
    readonly versions: readonly PreliminaryControlDocumentVersion[];
};

export type PreliminaryControlDocumentPdfReference = {
    readonly documentId: string | null;
};
