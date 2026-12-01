import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { ProcedureBatchPreliminaryControlDocumentStatus } from "./procedure-batch-preliminary-control-document-status";
import type { ProcedureBatchPreliminaryControlDocumentType } from "./procedure-batch-preliminary-control-document-type";

export const ProcedureBatchPreliminaryControlHtmlContentMaxLength =
    StringType.TextMax;

export interface ProcedureBatchPreliminaryControlDocumentProps
    extends IAuditedEntity {
    readonly id: string;
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
    readonly status: ProcedureBatchPreliminaryControlDocumentStatus;
    readonly versionNumber: number;
    readonly htmlContent: string;
    readonly documentId: string | null;
    readonly generatedAt: Date | null;
}

export interface CreateInitialProcedureBatchPreliminaryControlDocumentInput {
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
}

export interface PreliminaryControlDocumentConcurrencyToken {
    readonly versionId: string;
    readonly updatedAt: Date;
}

export class ProcedureBatchPreliminaryControlDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _controlId: string;
    private readonly _type: ProcedureBatchPreliminaryControlDocumentType;
    private _status: ProcedureBatchPreliminaryControlDocumentStatus;
    private readonly _versionNumber: number;
    private _htmlContent: string;
    private _documentId: string | null;
    private _generatedAt: Date | null;

    public constructor(props: ProcedureBatchPreliminaryControlDocumentProps) {
        super(props);
        this._id = props.id;
        this._controlId = props.controlId;
        this._type = props.type;
        this._status = props.status;
        this._versionNumber = props.versionNumber;
        this._htmlContent = props.htmlContent;
        this._documentId = props.documentId;
        this._generatedAt = props.generatedAt;
    }

    public get id(): string {
        return this._id;
    }

    public get controlId(): string {
        return this._controlId;
    }

    public get type(): ProcedureBatchPreliminaryControlDocumentType {
        return this._type;
    }

    public get status(): ProcedureBatchPreliminaryControlDocumentStatus {
        return this._status;
    }

    public get versionNumber(): number {
        return this._versionNumber;
    }

    public get htmlContent(): string {
        return this._htmlContent;
    }

    public get documentId(): string | null {
        return this._documentId;
    }

    public get generatedAt(): Date | null {
        return this._generatedAt;
    }

    public get isFrozen(): boolean {
        return this._documentId !== null;
    }

    public get isActive(): boolean {
        return (
            this._status ===
            ProcedureBatchPreliminaryControlDocumentStatus.Active
        );
    }

    public static createInitial(
        input: CreateInitialProcedureBatchPreliminaryControlDocumentInput,
    ): ProcedureBatchPreliminaryControlDocument {
        return new ProcedureBatchPreliminaryControlDocument({
            id: createUuid(),
            controlId: input.controlId,
            type: input.type,
            status: ProcedureBatchPreliminaryControlDocumentStatus.Active,
            versionNumber: 1,
            htmlContent: "",
            documentId: null,
            generatedAt: null,
        });
    }

    public hasHtmlContent(htmlContent: string): boolean {
        return this._htmlContent === htmlContent;
    }

    public isSameVersionAs(
        token: PreliminaryControlDocumentConcurrencyToken,
    ): boolean {
        return (
            this._id === token.versionId &&
            this.updatedAt?.getTime() === token.updatedAt.getTime()
        );
    }

    public updateHtmlContent(htmlContent: string): Result {
        if (this.isFrozen || !this.isActive) {
            return invalidStateFailure();
        }

        const issues = validateHtmlContent(htmlContent);
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._htmlContent = htmlContent;

        return success();
    }

    public createNextVersion(
        htmlContent: string,
    ): Result<ProcedureBatchPreliminaryControlDocument> {
        if (!this.isFrozen || !this.isActive) {
            return invalidStateFailure();
        }

        const nextVersion = new ProcedureBatchPreliminaryControlDocument({
            id: createUuid(),
            controlId: this._controlId,
            type: this._type,
            status: ProcedureBatchPreliminaryControlDocumentStatus.Active,
            versionNumber: this._versionNumber + 1,
            htmlContent: "",
            documentId: null,
            generatedAt: null,
        });

        const updateResult = nextVersion.updateHtmlContent(htmlContent);
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        return success(nextVersion);
    }

    public archive(): Result {
        if (!this.isFrozen || !this.isActive) {
            return invalidStateFailure();
        }

        this._status = ProcedureBatchPreliminaryControlDocumentStatus.Archived;

        return success();
    }

    public attachPdf(input: {
        readonly documentId: string;
        readonly generatedAt: Date;
    }): Result {
        if (this.isFrozen || !this.isActive) {
            return invalidStateFailure();
        }

        this._documentId = input.documentId;
        this._generatedAt = input.generatedAt;

        return success();
    }
}

function validateHtmlContent(htmlContent: string) {
    return validation.validateMaxLength({
        path: ["htmlContent"],
        value: htmlContent,
        maxLength: ProcedureBatchPreliminaryControlHtmlContentMaxLength,
    });
}

function invalidStateFailure(): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword: keywords.preliminaryControl.errors.invalidDocumentState,
    });
}
