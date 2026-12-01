import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import {
    formatIsoCalendarDate,
    isCalendarDateInFuture,
} from "@/building-blocks/domain/calendar-date";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { ComplainantType, isValidComplainantType } from "./complainant-type";
import {
    ComplaintAdditionalDocument,
    type ComplaintAdditionalDocumentProps,
    complaintAdditionalDocumentsMaxCount,
} from "./complaint-additional-document";
import {
    type ComplaintReviewBody,
    isValidComplaintReviewBody,
} from "./complaint-review-body";
import {
    type ComplaintSubject,
    isValidComplaintSubject,
} from "./complaint-subject";
import {
    ProcedureComplaintDecision,
    type ProcedureComplaintDecisionProps,
} from "./procedure-complaint-decision";
import {
    isValidProcedureComplaintDecisionType,
    type ProcedureComplaintDecisionType,
} from "./procedure-complaint-decision-type";
import { ProcedureComplaintStatus } from "./procedure-complaint-status";

const complainantNameMinLength = 3;
const complainantRepresentativeMinLength = 3;

export interface ProcedureComplaintProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly status: ProcedureComplaintStatus;
    readonly complainantType: ComplainantType | null;
    readonly complainantName: string | null;
    readonly complainantRepresentative: string | null;
    readonly isParticipant: boolean | null;
    readonly complaintRegNumber: string | null;
    readonly complaintSubmitDate: Date | null;
    readonly complaintReceiptDate: Date | null;
    readonly reviewBody: ComplaintReviewBody | null;
    readonly complaintSubject: ComplaintSubject[];
    readonly complaintDocumentId: string | null;
    readonly additionalDocuments?: readonly ComplaintAdditionalDocumentProps[];
    readonly decisions?: readonly ProcedureComplaintDecisionProps[];
}

export interface CreateProcedureComplaintInput {
    readonly procedureId: string;
}

export interface FillProcedureComplaintInput {
    readonly complainantType: ComplainantType | null;
    readonly complainantName: string | null;
    readonly complainantRepresentative: string | null;
    readonly isParticipant: boolean | null;
    readonly complaintRegNumber: string | null;
    readonly complaintSubmitDate: Date | null;
    readonly complaintReceiptDate: Date | null;
    readonly reviewBody: ComplaintReviewBody | null;
    readonly complaintSubject: ComplaintSubject[];
    readonly complaintDocumentId: string | null;
    readonly additionalDocumentIds: string[];
}

export interface AddProcedureComplaintDecisionInput {
    readonly type: ProcedureComplaintDecisionType | null;
    readonly reviewBody: ComplaintReviewBody | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
    readonly documentId: string | null;
}

export class ProcedureComplaint extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureId: string;
    private _status: ProcedureComplaintStatus;
    private _complainantType: ComplainantType | null;
    private _complainantName: string | null;
    private _complainantRepresentative: string | null;
    private _isParticipant: boolean | null;
    private _complaintRegNumber: string | null;
    private _complaintSubmitDate: Date | null;
    private _complaintReceiptDate: Date | null;
    private _reviewBody: ComplaintReviewBody | null;
    private _complaintSubject: ComplaintSubject[];
    private _complaintDocumentId: string | null;
    private _additionalDocuments: ComplaintAdditionalDocument[];
    private readonly _decisions: ProcedureComplaintDecision[];

    public constructor(props: ProcedureComplaintProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._status = props.status;
        this._complainantType = props.complainantType;
        this._complainantName = props.complainantName;
        this._complainantRepresentative = props.complainantRepresentative;
        this._isParticipant = props.isParticipant;
        this._complaintRegNumber = props.complaintRegNumber;
        this._complaintSubmitDate = props.complaintSubmitDate;
        this._complaintReceiptDate = props.complaintReceiptDate;
        this._reviewBody = props.reviewBody;
        this._complaintSubject = [...props.complaintSubject];
        this._complaintDocumentId = props.complaintDocumentId;
        this._additionalDocuments =
            props.additionalDocuments?.map(
                (document) => new ComplaintAdditionalDocument(document),
            ) ?? [];
        this._decisions =
            props.decisions?.map(
                (decision) => new ProcedureComplaintDecision(decision),
            ) ?? [];
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get status(): ProcedureComplaintStatus {
        return this._status;
    }

    public get complainantType(): ComplainantType | null {
        return this._complainantType;
    }

    public get complainantName(): string | null {
        return this._complainantName;
    }

    public get complainantRepresentative(): string | null {
        return this._complainantRepresentative;
    }

    public get isParticipant(): boolean | null {
        return this._isParticipant;
    }

    public get complaintRegNumber(): string | null {
        return this._complaintRegNumber;
    }

    public get complaintSubmitDate(): Date | null {
        return this._complaintSubmitDate;
    }

    public get complaintReceiptDate(): Date | null {
        return this._complaintReceiptDate;
    }

    public get reviewBody(): ComplaintReviewBody | null {
        return this._reviewBody;
    }

    public get complaintSubject(): ComplaintSubject[] {
        return [...this._complaintSubject];
    }

    public get complaintDocumentId(): string | null {
        return this._complaintDocumentId;
    }

    public get additionalDocuments(): readonly ComplaintAdditionalDocument[] {
        return [...this._additionalDocuments];
    }

    /** Oldest first. */
    public get decisions(): readonly ProcedureComplaintDecision[] {
        return [...this._decisions];
    }

    public get isPublished(): boolean {
        return this._status === ProcedureComplaintStatus.Published;
    }

    // Creation writes an empty DRAFT row; every field of sections I-III arrives
    // later through a single all-or-nothing fill(), so a DRAFT complaint is
    // always completely empty — which is what makes deleting one safe.
    public static create(
        input: CreateProcedureComplaintInput,
    ): Result<{ procedureComplaint: ProcedureComplaint }> {
        const issues = validation.validateUuId({
            path: ["procedureId"],
            value: input.procedureId,
            isRequired: true,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues: [...issues],
            });
        }

        const procedureComplaint = new ProcedureComplaint({
            id: createUuid(),
            procedureId: input.procedureId,
            status: ProcedureComplaintStatus.Draft,
            complainantType: null,
            complainantName: null,
            complainantRepresentative: null,
            isParticipant: null,
            complaintRegNumber: null,
            complaintSubmitDate: null,
            complaintReceiptDate: null,
            reviewBody: null,
            complaintSubject: [],
            complaintDocumentId: null,
            additionalDocuments: [],
            decisions: [],
        });

        return success({ procedureComplaint });
    }

    // The single write for sections I-III: either every field validates and
    // all of them are stored, or nothing is. A complaint stays correctable for
    // its whole life, and a correction never moves the lifecycle backwards —
    // only a DRAFT complaint advances to FILLED.
    public fill(input: FillProcedureComplaintInput): Result {
        const issues = [
            ...validateFillInput(input),
            ...this.validateFillDocumentsNotOnDecisions(input),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._complainantType = input.complainantType;
        this._complainantName = input.complainantName;
        this._complainantRepresentative =
            input.complainantType === ComplainantType.LegalEntity
                ? input.complainantRepresentative
                : null;
        this._isParticipant = input.isParticipant;
        this._complaintRegNumber = input.complaintRegNumber;
        this._complaintSubmitDate = input.complaintSubmitDate;
        this._complaintReceiptDate = input.complaintReceiptDate;
        this._reviewBody = input.reviewBody;
        this._complaintSubject = [...input.complaintSubject];
        this._complaintDocumentId = input.complaintDocumentId;
        this.reconcileAdditionalDocuments(input.additionalDocumentIds);

        if (this._status === ProcedureComplaintStatus.Draft) {
            this._status = ProcedureComplaintStatus.Filled;
        }

        return success();
    }

    // A decision's file is public and an accompanying document is private, so
    // one file can never be both.
    private validateFillDocumentsNotOnDecisions(
        input: FillProcedureComplaintInput,
    ): readonly ValidationIssue[] {
        const decisionDocumentIds = this.collectDecisionDocumentIds();
        const issues: ValidationIssue[] = [];

        if (
            input.complaintDocumentId !== null &&
            decisionDocumentIds.has(input.complaintDocumentId)
        ) {
            issues.push(alreadyAttachedIssue(["complaintDocumentId"]));
        }

        input.additionalDocumentIds.forEach((documentId, index) => {
            if (decisionDocumentIds.has(documentId)) {
                issues.push(
                    alreadyAttachedIssue(["additionalDocumentIds", index]),
                );
            }
        });

        return issues;
    }

    // Rows whose document stays are kept (with their audit trail), new ids get
    // new children, and the rest are dropped. The dropped rows unlink the file
    // only: the Document row and the stored blob survive, as they do when the
    // complaint PDF is replaced.
    private reconcileAdditionalDocuments(documentIds: readonly string[]): void {
        const kept = this._additionalDocuments.filter((document) =>
            documentIds.includes(document.documentId),
        );
        const keptDocumentIds = new Set(
            kept.map((document) => document.documentId),
        );
        const added = documentIds
            .filter((documentId) => !keptDocumentIds.has(documentId))
            .map((documentId) =>
                ComplaintAdditionalDocument.create({
                    procedureComplaintId: this._id,
                    documentId,
                }),
            );

        this._additionalDocuments = [...kept, ...added];
    }

    // Publishing puts the complaint's PDF on the public page. Requiring FILLED
    // also guarantees the complaint document is present, since fill() cannot
    // succeed without it.
    public publish(): Result {
        if (this._status !== ProcedureComplaintStatus.Filled) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.complaintPublishRequiresFilled,
            });
        }

        this._status = ProcedureComplaintStatus.Published;

        return success();
    }

    // Records a reviewing body's decision or ruling as it was entered. Neither
    // is ever updated or removed, so this is the only write they get.
    public addDecision(
        input: AddProcedureComplaintDecisionInput,
    ): Result<{ decision: ProcedureComplaintDecision }> {
        const publishedResult = this.ensurePublishedForDecisions();
        if (!publishedResult.isSuccess) {
            return publishedResult;
        }

        const issues = this.validateDecisionInput(input);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const decision = ProcedureComplaintDecision.create({
            procedureComplaintId: this._id,
            type: input.type as ProcedureComplaintDecisionType,
            reviewBody: input.reviewBody as ComplaintReviewBody,
            decisionNumber: input.decisionNumber as string,
            decisionDate: input.decisionDate as Date,
            documentId: input.documentId as string,
        });

        this._decisions.push(decision);

        return success({ decision });
    }

    private ensurePublishedForDecisions(): Result {
        if (this._status !== ProcedureComplaintStatus.Published) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .complaintDecisionRequiresPublished,
            });
        }

        return success();
    }

    private validateDecisionInput(
        input: AddProcedureComplaintDecisionInput,
    ): ValidationIssue[] {
        return [
            ...validateEnum({
                path: ["type"],
                value: input.type,
                isValid: isValidProcedureComplaintDecisionType,
            }),
            ...validateEnum({
                path: ["reviewBody"],
                value: input.reviewBody,
                isValid: isValidComplaintReviewBody,
            }),
            ...validation.validateRequiredText({
                path: ["decisionNumber"],
                value: input.decisionNumber,
                maxLength: StringType.Text25,
            }),
            ...validateDateNotInFuture({
                path: ["decisionDate"],
                value: input.decisionDate,
                futureMessageKeyword:
                    keywords.procedures.errors
                        .complaintDecisionDateMustNotBeInFuture,
            }),
            ...this.validateDecisionDateNotBeforeReceipt(input.decisionDate),
            ...this.validateDecisionDocumentId(input.documentId),
        ];
    }

    private validateDecisionDocumentId(
        documentId: string | null,
    ): readonly ValidationIssue[] {
        const path = ["documentId"];
        const uuidIssues = validation.validateUuId({
            path,
            value: documentId,
            isRequired: true,
        });
        if (uuidIssues.length > 0) {
            return uuidIssues;
        }

        return this.collectAttachedDocumentIds().has(documentId as string)
            ? [alreadyAttachedIssue(path)]
            : [];
    }

    // The reviewing body cannot rule before the complaint reached the concedent.
    // A published complaint always carries a receipt date, since fill()
    // required one before publication; the guard keeps the comparison honest
    // rather than asserting that.
    private validateDecisionDateNotBeforeReceipt(
        decisionDate: Date | null,
    ): readonly ValidationIssue[] {
        if (
            decisionDate === null ||
            Number.isNaN(decisionDate.getTime()) ||
            this._complaintReceiptDate === null
        ) {
            return [];
        }

        if (
            formatIsoCalendarDate(decisionDate) <
            formatIsoCalendarDate(this._complaintReceiptDate)
        ) {
            return [
                {
                    path: ["decisionDate"],
                    messageKeyword:
                        keywords.procedures.errors
                            .complaintDecisionDateBeforeReceiptDate,
                },
            ];
        }

        return [];
    }

    private collectDecisionDocumentIds(): ReadonlySet<string> {
        return new Set(this._decisions.map((decision) => decision.documentId));
    }

    private collectAttachedDocumentIds(): ReadonlySet<string> {
        return new Set([
            ...(this._complaintDocumentId === null
                ? []
                : [this._complaintDocumentId]),
            ...this._additionalDocuments.map((document) => document.documentId),
            ...this.collectDecisionDocumentIds(),
        ]);
    }

    // Deleting is a hard delete, safe only because a DRAFT complaint holds no
    // fields and no document references.
    public ensureDeletable(): Result {
        if (this._status !== ProcedureComplaintStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.complaintDeleteRequiresDraft,
            });
        }

        return success();
    }
}

function alreadyAttachedIssue(
    path: readonly (string | number)[],
): ValidationIssue {
    return {
        path: [...path],
        messageKeyword:
            keywords.procedures.errors.complaintDocumentAlreadyAttached,
    };
}

function validateFillInput(
    input: FillProcedureComplaintInput,
): ValidationIssue[] {
    return [
        ...validateComplainantSection(input),
        ...validateComplaintDataSection(input),
        ...validateDocumentsSection(input),
    ];
}

function validateComplainantSection(
    input: FillProcedureComplaintInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validateEnum({
            path: ["complainantType"],
            value: input.complainantType,
            isValid: isValidComplainantType,
        }),
    );

    issues.push(
        ...validateTextWithMinLength({
            path: ["complainantName"],
            value: input.complainantName,
            minLength: complainantNameMinLength,
            maxLength: StringType.Text500,
        }),
    );

    if (input.complainantType === ComplainantType.LegalEntity) {
        issues.push(
            ...validateTextWithMinLength({
                path: ["complainantRepresentative"],
                value: input.complainantRepresentative,
                minLength: complainantRepresentativeMinLength,
                maxLength: StringType.Text100,
            }),
        );
    }

    issues.push(
        ...validation.validatePresence({
            path: ["isParticipant"],
            value: input.isParticipant,
        }),
    );

    return issues;
}

function validateComplaintDataSection(
    input: FillProcedureComplaintInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validation.validateRequiredText({
            path: ["complaintRegNumber"],
            value: input.complaintRegNumber,
            maxLength: StringType.Text100,
        }),
    );

    issues.push(
        ...validateDateNotInFuture({
            path: ["complaintSubmitDate"],
            value: input.complaintSubmitDate,
            futureMessageKeyword:
                keywords.procedures.errors.complaintSubmitDateMustNotBeInFuture,
        }),
    );

    issues.push(
        ...validateDateNotInFuture({
            path: ["complaintReceiptDate"],
            value: input.complaintReceiptDate,
            futureMessageKeyword:
                keywords.procedures.errors
                    .complaintReceiptDateMustNotBeInFuture,
        }),
    );

    issues.push(...validateReceiptDateOrder(input));

    issues.push(
        ...validateEnum({
            path: ["reviewBody"],
            value: input.reviewBody,
            isValid: isValidComplaintReviewBody,
        }),
    );

    issues.push(
        ...validateEnumSelection({
            path: ["complaintSubject"],
            values: input.complaintSubject,
            isValid: isValidComplaintSubject,
            emptyMessageKeyword:
                keywords.procedures.errors.complaintSubjectRequired,
        }),
    );

    return issues;
}

function validateDocumentsSection(
    input: FillProcedureComplaintInput,
): readonly ValidationIssue[] {
    return [
        ...validation.validateUuId({
            path: ["complaintDocumentId"],
            value: input.complaintDocumentId,
            isRequired: true,
        }),
        ...validateAdditionalDocumentIds(input),
    ];
}

// The accompanying documents are a bounded list of distinct files, none of which
// may be the complaint PDF itself: that file has its own field and its own
// public visibility, so listing it twice would publish it under a private label.
function validateAdditionalDocumentIds(
    input: FillProcedureComplaintInput,
): readonly ValidationIssue[] {
    const path = ["additionalDocumentIds"];

    if (
        input.additionalDocumentIds.length >
        complaintAdditionalDocumentsMaxCount
    ) {
        return [
            {
                path,
                messageKeyword:
                    keywords.procedures.errors
                        .complaintAdditionalDocumentsLimit,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    const seen = new Set<string>();

    input.additionalDocumentIds.forEach((documentId, index) => {
        const uuidIssues = validation.validateUuId({
            path: [...path, index],
            value: documentId,
            isRequired: true,
        });
        if (uuidIssues.length > 0) {
            issues.push(...uuidIssues);
            return;
        }

        if (seen.has(documentId) || documentId === input.complaintDocumentId) {
            issues.push({
                path: [...path, index],
                messageKeyword:
                    keywords.procedures.errors
                        .complaintAdditionalDocumentDuplicate,
            });
        }

        seen.add(documentId);
    });

    return issues;
}

function validateTextWithMinLength({
    path,
    value,
    minLength,
    maxLength,
}: {
    readonly path: string[];
    readonly value: string | null;
    readonly minLength: number;
    readonly maxLength: number;
}): readonly ValidationIssue[] {
    const requiredIssues = validation.validateRequiredText({
        path,
        value,
        maxLength,
    });
    if (requiredIssues.length > 0) {
        return requiredIssues;
    }

    return validation.validateMinLength({
        path,
        value: value as string,
        minLength,
    });
}

function validateEnum<TValue extends string>({
    path,
    value,
    isValid,
}: {
    readonly path: string[];
    readonly value: TValue | null;
    readonly isValid: (candidate: string) => boolean;
}): readonly ValidationIssue[] {
    const presenceIssues = validation.validatePresence({ path, value });
    if (presenceIssues.length > 0) {
        return presenceIssues;
    }

    return isValid(value as string)
        ? []
        : [{ path, messageKeyword: validation.keywords.invalid }];
}

function validateEnumSelection<TValue extends string>({
    path,
    values,
    isValid,
    emptyMessageKeyword,
}: {
    readonly path: string[];
    readonly values: readonly TValue[];
    readonly isValid: (candidate: string) => boolean;
    readonly emptyMessageKeyword: string;
}): readonly ValidationIssue[] {
    if (values.length === 0) {
        return [{ path, messageKeyword: emptyMessageKeyword }];
    }

    if (new Set(values).size !== values.length) {
        return [{ path, messageKeyword: validation.keywords.duplicate }];
    }

    const issues: ValidationIssue[] = [];
    values.forEach((value, index) => {
        if (!isValid(value)) {
            issues.push({
                path: [...path, index],
                messageKeyword: validation.keywords.invalid,
            });
        }
    });

    return issues;
}

function validateDateNotInFuture({
    path,
    value,
    futureMessageKeyword,
}: {
    readonly path: string[];
    readonly value: Date | null;
    readonly futureMessageKeyword: string;
}): readonly ValidationIssue[] {
    if (value === null) {
        return [{ path, messageKeyword: validation.keywords.required }];
    }

    if (Number.isNaN(value.getTime())) {
        return [{ path, messageKeyword: validation.keywords.invalid }];
    }

    if (isCalendarDateInFuture(value)) {
        return [{ path, messageKeyword: futureMessageKeyword }];
    }

    return [];
}

function validateReceiptDateOrder(
    input: FillProcedureComplaintInput,
): readonly ValidationIssue[] {
    const { complaintSubmitDate, complaintReceiptDate } = input;

    if (
        complaintSubmitDate === null ||
        complaintReceiptDate === null ||
        Number.isNaN(complaintSubmitDate.getTime()) ||
        Number.isNaN(complaintReceiptDate.getTime())
    ) {
        return [];
    }

    if (
        formatIsoCalendarDate(complaintReceiptDate) <
        formatIsoCalendarDate(complaintSubmitDate)
    ) {
        return [
            {
                path: ["complaintReceiptDate"],
                messageKeyword:
                    keywords.procedures.errors
                        .complaintReceiptDateBeforeSubmitDate,
            },
        ];
    }

    return [];
}
