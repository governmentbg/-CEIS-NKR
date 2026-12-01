import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { isCalendarDateInFuture } from "@/building-blocks/domain/calendar-date";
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
import {
    isAnnouncementTypeAllowedForThreshold,
    isValidOpeningDecisionAnnouncementType,
    OpeningDecisionAnnouncementType,
} from "./opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "./opening-decision-document-type";
import { OpeningDecisionStatus } from "./opening-decision-status";

export interface OpeningDecisionEntryCondition {
    readonly conditionText: string;
    readonly term: string;
}

export interface OpeningDecisionProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly isForProcedureAboveEuropeanThreshold: boolean;
    readonly status: OpeningDecisionStatus;
    readonly announcementType: OpeningDecisionAnnouncementType | null;
    readonly additionalLegalBasis: string | null;
    readonly hasEntryConditions: boolean | null;
    readonly entryConditions: OpeningDecisionEntryCondition[];
    readonly additionalOperativeClauses: string[];
    readonly approvalActAuthority: string | null;
    readonly approvalActNumber: string | null;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string | null;
    readonly signedOpeningDecisionDocumentId: string | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export interface CreateOpeningDecisionInput {
    readonly procedureId: string;
    readonly isForProcedureAboveEuropeanThreshold: boolean;
}

export interface UpdateOpeningDecisionInitialDataInput {
    readonly announcementType: OpeningDecisionAnnouncementType | null;
    readonly additionalLegalBasis: string | null;
    readonly hasEntryConditions: boolean | null;
    readonly entryConditions: OpeningDecisionEntryCondition[];
    readonly additionalOperativeClauses: string[];
}

export interface UpdateOpeningDecisionApprovalActDataInput {
    readonly approvalActAuthority: string | null;
    readonly approvalActNumber: string | null;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string | null;
}

export interface SignOpeningDecisionInput {
    readonly signedDocumentId: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export class OpeningDecision extends AuditedEntityBase {
    public static readonly legalBasisBase =
        "чл. 71, ал. 1 и чл. 72, ал. 1 от Закона за концесиите, във връзка с:";
    public static readonly approvesDocumentation =
        "Одобрявам документация за концесията по чл. 78 от Закона за концесиите.";
    public static readonly appealText =
        "Може да се обжалва пред КЗК в 10-дневен срок от публикуването в НКР на обявлението.";

    private readonly _id: string;
    private readonly _procedureId: string;
    private readonly _isForProcedureAboveEuropeanThreshold: boolean;
    private _status: OpeningDecisionStatus;
    private _announcementType: OpeningDecisionAnnouncementType | null;
    private _additionalLegalBasis: string | null;
    private _hasEntryConditions: boolean | null;
    private _entryConditions: OpeningDecisionEntryCondition[];
    private _additionalOperativeClauses: string[];
    private _approvalActAuthority: string | null;
    private _approvalActNumber: string | null;
    private _approvalActDate: Date | null;
    private _signatoryName: string | null;
    private _signedOpeningDecisionDocumentId: string | null;
    private _decisionNumber: string | null;
    private _decisionDate: Date | null;

    public constructor(props: OpeningDecisionProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._isForProcedureAboveEuropeanThreshold =
            props.isForProcedureAboveEuropeanThreshold;
        this._status = props.status;
        this._announcementType = props.announcementType;
        this._additionalLegalBasis = props.additionalLegalBasis;
        this._hasEntryConditions = props.hasEntryConditions;
        this._entryConditions = props.entryConditions;
        this._additionalOperativeClauses = props.additionalOperativeClauses;
        this._approvalActAuthority = props.approvalActAuthority;
        this._approvalActNumber = props.approvalActNumber;
        this._approvalActDate = props.approvalActDate;
        this._signatoryName = props.signatoryName;
        this._signedOpeningDecisionDocumentId =
            props.signedOpeningDecisionDocumentId;
        this._decisionNumber = props.decisionNumber;
        this._decisionDate = props.decisionDate;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get isForProcedureAboveEuropeanThreshold(): boolean {
        return this._isForProcedureAboveEuropeanThreshold;
    }

    public get status(): OpeningDecisionStatus {
        return this._status;
    }

    public get announcementType(): OpeningDecisionAnnouncementType | null {
        return this._announcementType;
    }

    public get additionalLegalBasis(): string | null {
        return this._additionalLegalBasis;
    }

    public get hasEntryConditions(): boolean | null {
        return this._hasEntryConditions;
    }

    public get entryConditions(): OpeningDecisionEntryCondition[] {
        return [...this._entryConditions];
    }

    public get additionalOperativeClauses(): string[] {
        return [...this._additionalOperativeClauses];
    }

    public get approvalActAuthority(): string | null {
        return this._approvalActAuthority;
    }

    public get approvalActNumber(): string | null {
        return this._approvalActNumber;
    }

    public get approvalActDate(): Date | null {
        return this._approvalActDate;
    }

    public get signatoryName(): string | null {
        return this._signatoryName;
    }

    public get signedOpeningDecisionDocumentId(): string | null {
        return this._signedOpeningDecisionDocumentId;
    }

    public get decisionNumber(): string | null {
        return this._decisionNumber;
    }

    public get decisionDate(): Date | null {
        return this._decisionDate;
    }

    public static create(
        input: CreateOpeningDecisionInput,
    ): Result<{ openingDecision: OpeningDecision }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["procedureId"],
                value: input.procedureId,
                isRequired: true,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const announcementType = input.isForProcedureAboveEuropeanThreshold
            ? null
            : OpeningDecisionAnnouncementType.National;

        const openingDecision = new OpeningDecision({
            id: createUuid(),
            procedureId: input.procedureId,
            isForProcedureAboveEuropeanThreshold:
                input.isForProcedureAboveEuropeanThreshold,
            status: OpeningDecisionStatus.Draft,
            announcementType,
            additionalLegalBasis: null,
            hasEntryConditions: null,
            entryConditions: [],
            additionalOperativeClauses: [],
            approvalActAuthority: null,
            approvalActNumber: null,
            approvalActDate: null,
            signatoryName: null,
            signedOpeningDecisionDocumentId: null,
            decisionNumber: null,
            decisionDate: null,
        });

        return success({ openingDecision });
    }

    // Publishing the procedure requires the opening decision to be signed;
    // any earlier status means the decision is still being prepared.
    public ensureSigned(): Result {
        if (this._status !== OpeningDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionNotSigned,
            });
        }

        return success();
    }

    public updateInitialData(
        input: UpdateOpeningDecisionInitialDataInput,
    ): Result {
        if (this._status === OpeningDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionNotEditable,
            });
        }

        const issues = validateInitialData(
            input,
            this._isForProcedureAboveEuropeanThreshold,
        );

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._announcementType = input.announcementType;
        this._additionalLegalBasis = input.additionalLegalBasis;
        this._hasEntryConditions = input.hasEntryConditions;
        this._entryConditions = input.entryConditions.map((condition) => ({
            ...condition,
        }));
        this._additionalOperativeClauses = [
            ...input.additionalOperativeClauses,
        ];

        // Editing the decision's text invalidates every approval step taken on
        // the previous text: the approval act recorded for it, and the fact that
        // it was sent for approval at all. The decision therefore returns to
        // ReadyForApproval, so the concedent regenerates the council-approval
        // document from the text that is now in force before it can be approved
        // and signed again.
        this._approvalActAuthority = null;
        this._approvalActNumber = null;
        this._approvalActDate = null;
        this._signatoryName = null;
        this._status = OpeningDecisionStatus.ReadyForApproval;

        return success();
    }

    public updateApprovalActData(
        input: UpdateOpeningDecisionApprovalActDataInput,
    ): Result {
        if (this._status === OpeningDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionSigned,
            });
        }

        if (
            this._status !== OpeningDecisionStatus.SentForApproval &&
            this._status !== OpeningDecisionStatus.Approved &&
            this._status !== OpeningDecisionStatus.ReadyForSign
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionNotApproved,
            });
        }

        const issues = validateApprovalActData(input);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._approvalActAuthority = input.approvalActAuthority;
        this._approvalActNumber = input.approvalActNumber;
        this._approvalActDate = input.approvalActDate;
        this._signatoryName = input.signatoryName;

        if (this._status === OpeningDecisionStatus.SentForApproval) {
            this._status = OpeningDecisionStatus.Approved;
        }

        return success();
    }

    public sign(input: SignOpeningDecisionInput): Result {
        if (this._status !== OpeningDecisionStatus.ReadyForSign) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionCannotBeSigned,
            });
        }

        const issues = validateSignData(input);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._signedOpeningDecisionDocumentId = input.signedDocumentId;
        this._decisionNumber = input.decisionNumber;
        this._decisionDate = input.decisionDate;
        this._status = OpeningDecisionStatus.Signed;

        return success();
    }

    public ensureCanGenerateDocument(
        type: OpeningDecisionDocumentType,
    ): Result {
        if (this._status === OpeningDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.openingDecisionSigned,
            });
        }

        if (type === OpeningDecisionDocumentType.ConcedentSignature) {
            if (
                this._status !== OpeningDecisionStatus.Approved &&
                this._status !== OpeningDecisionStatus.ReadyForSign
            ) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.procedures.errors.openingDecisionNotApproved,
                });
            }

            return success();
        }

        if (
            type === OpeningDecisionDocumentType.PreliminaryControl &&
            !this._isForProcedureAboveEuropeanThreshold
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .preliminaryControlNotAllowedBelowThreshold,
            });
        }

        if (this._status === OpeningDecisionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .openingDecisionNotReadyForApproval,
            });
        }

        return success();
    }

    public markSentForApproval(): void {
        if (this._status === OpeningDecisionStatus.ReadyForApproval) {
            this._status = OpeningDecisionStatus.SentForApproval;
        }
    }

    // Signing uploads a scan of the document generated for the concedent's
    // signature, so that document has to exist before the decision can be
    // signed at all.
    public markReadyForSign(): void {
        if (this._status === OpeningDecisionStatus.Approved) {
            this._status = OpeningDecisionStatus.ReadyForSign;
        }
    }
}

function validateInitialData(
    input: UpdateOpeningDecisionInitialDataInput,
    isForProcedureAboveEuropeanThreshold: boolean,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validateAnnouncementType(
            input.announcementType,
            isForProcedureAboveEuropeanThreshold,
        ),
    );

    if (input.additionalLegalBasis != null) {
        issues.push(
            ...validation.validateMaxLength({
                path: ["additionalLegalBasis"],
                value: input.additionalLegalBasis,
                maxLength: StringType.Text500,
            }),
        );
    }

    issues.push(
        ...validation.validatePresence({
            path: ["hasEntryConditions"],
            value: input.hasEntryConditions,
        }),
    );

    issues.push(
        ...validateEntryConditions(
            input.entryConditions,
            input.hasEntryConditions,
        ),
    );

    issues.push(
        ...validateAdditionalOperativeClauses(input.additionalOperativeClauses),
    );

    return issues;
}

function validateSignData(
    input: SignOpeningDecisionInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validation.validateUuId({
            path: ["signedDocumentId"],
            value: input.signedDocumentId,
            isRequired: true,
        }),
    );

    issues.push(
        ...validation.validateRequiredText({
            path: ["decisionNumber"],
            value: input.decisionNumber,
            maxLength: StringType.Text25,
        }),
    );

    if (input.decisionDate == null) {
        issues.push({
            path: ["decisionDate"],
            messageKeyword: validation.keywords.required,
        });
    } else if (Number.isNaN(input.decisionDate.getTime())) {
        issues.push({
            path: ["decisionDate"],
            messageKeyword: validation.keywords.invalid,
        });
    } else if (isCalendarDateInFuture(input.decisionDate)) {
        issues.push({
            path: ["decisionDate"],
            messageKeyword:
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
        });
    }

    return issues;
}

function validateApprovalActData(
    input: UpdateOpeningDecisionApprovalActDataInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validation.validateRequiredText({
            path: ["approvalActAuthority"],
            value: input.approvalActAuthority,
            maxLength: StringType.Text50,
        }),
    );

    issues.push(
        ...validation.validateRequiredText({
            path: ["approvalActNumber"],
            value: input.approvalActNumber,
            maxLength: StringType.Text25,
        }),
    );

    if (input.approvalActDate == null) {
        issues.push({
            path: ["approvalActDate"],
            messageKeyword: validation.keywords.required,
        });
    }

    issues.push(...validateSignatoryName(input.signatoryName));

    return issues;
}

function validateSignatoryName(
    value: string | null,
): readonly ValidationIssue[] {
    const required = validation.validateRequiredText({
        path: ["signatoryName"],
        value,
        maxLength: StringType.Text100,
    });
    if (required.length > 0) return required;

    if ((value as string).trim().split(/\s+/).length < 2) {
        return [
            {
                path: ["signatoryName"],
                messageKeyword:
                    keywords.procedures.errors.signatoryNameTooFewWords,
            },
        ];
    }

    return [];
}

function validateAnnouncementType(
    value: OpeningDecisionAnnouncementType | null,
    isForProcedureAboveEuropeanThreshold: boolean,
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["announcementType"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidOpeningDecisionAnnouncementType(value)) {
        return [
            {
                path: ["announcementType"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    if (
        !isAnnouncementTypeAllowedForThreshold(
            value,
            isForProcedureAboveEuropeanThreshold,
        )
    ) {
        return [
            {
                path: ["announcementType"],
                messageKeyword:
                    keywords.procedures.errors
                        .announcementTypeNotAllowedForThreshold,
            },
        ];
    }

    return [];
}

function validateEntryConditions(
    value: OpeningDecisionEntryCondition[],
    hasEntryConditions: boolean | null,
): readonly ValidationIssue[] {
    if (hasEntryConditions === true) {
        if (value.length === 0) {
            return [
                {
                    path: ["entryConditions"],
                    messageKeyword: validation.keywords.required,
                },
            ];
        }
        return validateEntryConditionRows(value);
    }

    if (hasEntryConditions === false && value.length > 0) {
        return [
            {
                path: ["entryConditions"],
                messageKeyword:
                    keywords.procedures.errors.entryConditionsMustBeEmpty,
            },
        ];
    }

    return [];
}

function validateEntryConditionRows(
    rows: OpeningDecisionEntryCondition[],
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    rows.forEach((row, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["entryConditions", index, "conditionText"],
                value: row.conditionText,
                maxLength: StringType.Text4000,
            }),
        );
        issues.push(
            ...validation.validateRequiredText({
                path: ["entryConditions", index, "term"],
                value: row.term,
                maxLength: StringType.Text4000,
            }),
        );
    });

    return issues;
}

function validateAdditionalOperativeClauses(
    value: string[],
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    value.forEach((clause, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["additionalOperativeClauses", index],
                value: clause,
                maxLength: StringType.Text4000,
            }),
        );
    });

    return issues;
}
