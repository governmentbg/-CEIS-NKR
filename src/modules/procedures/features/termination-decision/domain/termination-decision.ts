import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import {
    isCalendarDateInFuture,
    toCalendarDate,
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
import {
    isValidNewProcedureOpeningNoticeType,
    type NewProcedureOpeningNoticeType,
} from "./new-procedure-opening-notice-type";
import {
    isValidRepeatProcedureConditionType,
    RepeatProcedureConditionType,
} from "./repeat-procedure-condition-type";
import { TerminationDecisionDocumentType } from "./termination-decision-document-type";
import { TerminationDecisionStatus } from "./termination-decision-status";
import {
    isValidTerminationDecisionType,
    TerminationDecisionType,
} from "./termination-decision-type";
import {
    isTerminationLegalBasisAvailable,
    isValidTerminationLegalBasis,
    type TerminationLegalBasis,
} from "./termination-legal-basis";

// An approved decision carries the council's approval act and a signed one is
// the legal act the procedure is terminated with; the registry can recreate
// neither, so only a decision not yet approved may be discarded.
export const deletableTerminationDecisionStatuses: readonly TerminationDecisionStatus[] =
    [
        TerminationDecisionStatus.Draft,
        TerminationDecisionStatus.ReadyForApproval,
        TerminationDecisionStatus.SentForApproval,
    ];

export interface TerminationContractEntryCondition {
    readonly condition: string;
    readonly term: string;
}

export interface TerminationOpeningNoticeChange {
    readonly noticeSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface TerminationDocumentationChange {
    readonly documentSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface TerminationDecisionProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly isForProcedureAboveEuropeanThreshold: boolean;
    readonly isForOpenProcedure: boolean;
    readonly status: TerminationDecisionStatus;
    readonly terminationDecisionType: TerminationDecisionType | null;
    readonly terminationLegalBasis: TerminationLegalBasis | null;
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
    readonly motives: string | null;
    readonly additionalDispositiveItems: string[];
    readonly newProcedureConcessionName: string | null;
    readonly newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
    readonly hasContractEntryConditions: boolean | null;
    readonly contractEntryConditions: TerminationContractEntryCondition[];
    readonly repeatProcedureConditionType: RepeatProcedureConditionType | null;
    readonly openingNoticeChanges: TerminationOpeningNoticeChange[];
    readonly documentationChanges: TerminationDocumentationChange[];
    readonly approvalActAuthority: string | null;
    readonly approvalActNumber: string | null;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string | null;
    readonly signedTerminationDecisionDocumentId: string | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export interface CreateTerminationDecisionInput {
    readonly procedureId: string;
    readonly isForProcedureAboveEuropeanThreshold: boolean;
    readonly isForOpenProcedure: boolean;
}

export interface UpdateTerminationDecisionInitialDataInput {
    readonly terminationDecisionType: TerminationDecisionType | null;
    readonly terminationLegalBasis: TerminationLegalBasis | null;
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
    readonly motives: string | null;
    readonly additionalDispositiveItems: string[];
    readonly newProcedureConcessionName: string | null;
    readonly newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
    readonly hasContractEntryConditions: boolean | null;
    readonly contractEntryConditions: TerminationContractEntryCondition[];
    readonly repeatProcedureConditionType: RepeatProcedureConditionType | null;
    readonly openingNoticeChanges: TerminationOpeningNoticeChange[];
    readonly documentationChanges: TerminationDocumentationChange[];
}

export interface UpdateTerminationDecisionApprovalActDataInput {
    readonly approvalActAuthority: string | null;
    readonly approvalActNumber: string | null;
    readonly approvalActDate: Date | null;
    readonly signatoryName: string | null;
}

export interface SignTerminationDecisionInput {
    readonly signedDocumentId: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export class TerminationDecision extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureId: string;
    private readonly _isForProcedureAboveEuropeanThreshold: boolean;
    private readonly _isForOpenProcedure: boolean;
    private _status: TerminationDecisionStatus;
    private _terminationDecisionType: TerminationDecisionType | null;
    private _terminationLegalBasis: TerminationLegalBasis | null;
    private _additionalLegalBasis: string | null;
    private _factualCircumstances: string | null;
    private _motives: string | null;
    private _additionalDispositiveItems: string[];
    private _newProcedureConcessionName: string | null;
    private _newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
    private _hasContractEntryConditions: boolean | null;
    private _contractEntryConditions: TerminationContractEntryCondition[];
    private _repeatProcedureConditionType: RepeatProcedureConditionType | null;
    private _openingNoticeChanges: TerminationOpeningNoticeChange[];
    private _documentationChanges: TerminationDocumentationChange[];
    private _approvalActAuthority: string | null;
    private _approvalActNumber: string | null;
    private _approvalActDate: Date | null;
    private _signatoryName: string | null;
    private _signedTerminationDecisionDocumentId: string | null;
    private _decisionNumber: string | null;
    private _decisionDate: Date | null;

    public constructor(props: TerminationDecisionProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._isForProcedureAboveEuropeanThreshold =
            props.isForProcedureAboveEuropeanThreshold;
        this._isForOpenProcedure = props.isForOpenProcedure;
        this._status = props.status;
        this._terminationDecisionType = props.terminationDecisionType;
        this._terminationLegalBasis = props.terminationLegalBasis;
        this._additionalLegalBasis = props.additionalLegalBasis;
        this._factualCircumstances = props.factualCircumstances;
        this._motives = props.motives;
        this._additionalDispositiveItems = props.additionalDispositiveItems;
        this._newProcedureConcessionName = props.newProcedureConcessionName;
        this._newProcedureOpeningNoticeType =
            props.newProcedureOpeningNoticeType;
        this._hasContractEntryConditions = props.hasContractEntryConditions;
        this._contractEntryConditions = props.contractEntryConditions;
        this._repeatProcedureConditionType = props.repeatProcedureConditionType;
        this._openingNoticeChanges = props.openingNoticeChanges;
        this._documentationChanges = props.documentationChanges;
        this._approvalActAuthority = props.approvalActAuthority;
        this._approvalActNumber = props.approvalActNumber;
        this._approvalActDate = props.approvalActDate;
        this._signatoryName = props.signatoryName;
        this._signedTerminationDecisionDocumentId =
            props.signedTerminationDecisionDocumentId;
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

    public get isForOpenProcedure(): boolean {
        return this._isForOpenProcedure;
    }

    public get status(): TerminationDecisionStatus {
        return this._status;
    }

    public get terminationDecisionType(): TerminationDecisionType | null {
        return this._terminationDecisionType;
    }

    public get terminationLegalBasis(): TerminationLegalBasis | null {
        return this._terminationLegalBasis;
    }

    public get additionalLegalBasis(): string | null {
        return this._additionalLegalBasis;
    }

    public get factualCircumstances(): string | null {
        return this._factualCircumstances;
    }

    public get motives(): string | null {
        return this._motives;
    }

    public get additionalDispositiveItems(): string[] {
        return [...this._additionalDispositiveItems];
    }

    public get newProcedureConcessionName(): string | null {
        return this._newProcedureConcessionName;
    }

    public get newProcedureOpeningNoticeType(): NewProcedureOpeningNoticeType | null {
        return this._newProcedureOpeningNoticeType;
    }

    public get hasContractEntryConditions(): boolean | null {
        return this._hasContractEntryConditions;
    }

    public get contractEntryConditions(): TerminationContractEntryCondition[] {
        return [...this._contractEntryConditions];
    }

    public get repeatProcedureConditionType(): RepeatProcedureConditionType | null {
        return this._repeatProcedureConditionType;
    }

    public get openingNoticeChanges(): TerminationOpeningNoticeChange[] {
        return [...this._openingNoticeChanges];
    }

    public get documentationChanges(): TerminationDocumentationChange[] {
        return [...this._documentationChanges];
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

    public get signedTerminationDecisionDocumentId(): string | null {
        return this._signedTerminationDecisionDocumentId;
    }

    public get decisionNumber(): string | null {
        return this._decisionNumber;
    }

    public get decisionDate(): Date | null {
        return this._decisionDate;
    }

    public get createsRepeatProcedure(): boolean {
        return (
            this._terminationDecisionType ===
            TerminationDecisionType.TerminateAndRepeatProcedure
        );
    }

    public static create(
        input: CreateTerminationDecisionInput,
    ): Result<{ terminationDecision: TerminationDecision }> {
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

        const terminationDecision = new TerminationDecision({
            id: createUuid(),
            procedureId: input.procedureId,
            isForProcedureAboveEuropeanThreshold:
                input.isForProcedureAboveEuropeanThreshold,
            isForOpenProcedure: input.isForOpenProcedure,
            status: TerminationDecisionStatus.Draft,
            terminationDecisionType: null,
            terminationLegalBasis: null,
            additionalLegalBasis: null,
            factualCircumstances: null,
            motives: null,
            additionalDispositiveItems: [],
            newProcedureConcessionName: null,
            newProcedureOpeningNoticeType: null,
            hasContractEntryConditions: null,
            contractEntryConditions: [],
            repeatProcedureConditionType: null,
            openingNoticeChanges: [],
            documentationChanges: [],
            approvalActAuthority: null,
            approvalActNumber: null,
            approvalActDate: null,
            signatoryName: null,
            signedTerminationDecisionDocumentId: null,
            decisionNumber: null,
            decisionDate: null,
        });

        return success({ terminationDecision });
    }

    // Terminating the procedure requires the termination decision to be signed;
    // any earlier status means the decision is still being prepared.
    public ensureSigned(): Result {
        if (this._status !== TerminationDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionNotSigned,
            });
        }

        return success();
    }

    public get isDeletable(): boolean {
        return deletableTerminationDecisionStatuses.includes(this._status);
    }

    public ensureDeletable(): Result {
        if (!this.isDeletable) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionNotDeletable,
            });
        }

        return success();
    }

    public updateInitialData(
        input: UpdateTerminationDecisionInitialDataInput,
    ): Result {
        if (this._status === TerminationDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionNotEditable,
            });
        }

        const issues = validateInitialData(input, {
            terminationDecisionType: input.terminationDecisionType,
            isProcedureAboveEuropeanThreshold:
                this._isForProcedureAboveEuropeanThreshold,
            isOpenProcedure: this._isForOpenProcedure,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._terminationDecisionType = input.terminationDecisionType;
        this._terminationLegalBasis = input.terminationLegalBasis;
        this._additionalLegalBasis = input.additionalLegalBasis;
        this._factualCircumstances = input.factualCircumstances;
        this._motives = input.motives;
        this._additionalDispositiveItems = [
            ...input.additionalDispositiveItems,
        ];
        this._newProcedureConcessionName = input.newProcedureConcessionName;
        this._newProcedureOpeningNoticeType =
            input.newProcedureOpeningNoticeType;
        this._hasContractEntryConditions = input.hasContractEntryConditions;
        this._contractEntryConditions = input.contractEntryConditions.map(
            (condition) => ({ ...condition }),
        );
        this._repeatProcedureConditionType = input.repeatProcedureConditionType;
        this._openingNoticeChanges = input.openingNoticeChanges.map(
            (change) => ({ ...change }),
        );
        this._documentationChanges = input.documentationChanges.map(
            (change) => ({ ...change }),
        );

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
        this._status = TerminationDecisionStatus.ReadyForApproval;

        return success();
    }

    public updateApprovalActData(
        input: UpdateTerminationDecisionApprovalActDataInput,
    ): Result {
        if (this._status === TerminationDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionSigned,
            });
        }

        if (
            this._status !== TerminationDecisionStatus.SentForApproval &&
            this._status !== TerminationDecisionStatus.Approved &&
            this._status !== TerminationDecisionStatus.ReadyForSign
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionNotApproved,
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
        this._approvalActDate =
            input.approvalActDate && toCalendarDate(input.approvalActDate);
        this._signatoryName = input.signatoryName;

        if (this._status === TerminationDecisionStatus.SentForApproval) {
            this._status = TerminationDecisionStatus.Approved;
        }

        return success();
    }

    public sign(input: SignTerminationDecisionInput): Result {
        if (this._status !== TerminationDecisionStatus.ReadyForSign) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .terminationDecisionCannotBeSigned,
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

        this._signedTerminationDecisionDocumentId = input.signedDocumentId;
        this._decisionNumber = input.decisionNumber;
        this._decisionDate = input.decisionDate;
        this._status = TerminationDecisionStatus.Signed;

        return success();
    }

    public ensureCanGenerateDocument(
        type: TerminationDecisionDocumentType,
    ): Result {
        if (this._status === TerminationDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.terminationDecisionSigned,
            });
        }

        if (type === TerminationDecisionDocumentType.ConcedentSignature) {
            if (
                this._status !== TerminationDecisionStatus.Approved &&
                this._status !== TerminationDecisionStatus.ReadyForSign
            ) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.procedures.errors
                            .terminationDecisionNotApproved,
                });
            }

            return success();
        }

        if (this._status === TerminationDecisionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .terminationDecisionNotReadyForApproval,
            });
        }

        return success();
    }

    public markSentForApproval(): void {
        if (this._status === TerminationDecisionStatus.ReadyForApproval) {
            this._status = TerminationDecisionStatus.SentForApproval;
        }
    }

    // Signing uploads a scan of the document generated for the concedent's
    // signature, so that document has to exist before the decision can be
    // signed at all.
    public markReadyForSign(): void {
        if (this._status === TerminationDecisionStatus.Approved) {
            this._status = TerminationDecisionStatus.ReadyForSign;
        }
    }
}

function validateInitialData(
    input: UpdateTerminationDecisionInitialDataInput,
    availabilityContext: {
        readonly terminationDecisionType: TerminationDecisionType | null;
        readonly isProcedureAboveEuropeanThreshold: boolean;
        readonly isOpenProcedure: boolean;
    },
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(
        ...validateTerminationDecisionType(input.terminationDecisionType),
    );
    issues.push(
        ...validateTerminationLegalBasis(
            input.terminationLegalBasis,
            availabilityContext,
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
        ...validation.validateRequiredText({
            path: ["factualCircumstances"],
            value: input.factualCircumstances,
            maxLength: StringType.Text4000,
        }),
    );

    issues.push(
        ...validation.validateRequiredText({
            path: ["motives"],
            value: input.motives,
            maxLength: StringType.Text4000,
        }),
    );

    issues.push(
        ...validateAdditionalDispositiveItems(input.additionalDispositiveItems),
    );

    issues.push(...validateNewProcedureBlock(input));
    issues.push(...validateRepeatProcedureBlock(input));

    return issues;
}

function validateTerminationDecisionType(
    value: TerminationDecisionType | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["terminationDecisionType"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidTerminationDecisionType(value)) {
        return [
            {
                path: ["terminationDecisionType"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return [];
}

function validateTerminationLegalBasis(
    value: TerminationLegalBasis | null,
    availabilityContext: {
        readonly terminationDecisionType: TerminationDecisionType | null;
        readonly isProcedureAboveEuropeanThreshold: boolean;
        readonly isOpenProcedure: boolean;
    },
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["terminationLegalBasis"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidTerminationLegalBasis(value)) {
        return [
            {
                path: ["terminationLegalBasis"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    if (!isTerminationLegalBasisAvailable(value, availabilityContext)) {
        return [
            {
                path: ["terminationLegalBasis"],
                messageKeyword:
                    keywords.procedures.errors
                        .terminationLegalBasisNotAvailable,
            },
        ];
    }

    return [];
}

function validateNewProcedureBlock(
    input: UpdateTerminationDecisionInitialDataInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (
        input.terminationDecisionType !==
        TerminationDecisionType.TerminateAndNewProcedure
    ) {
        if (
            input.newProcedureConcessionName != null ||
            input.newProcedureOpeningNoticeType != null ||
            input.hasContractEntryConditions != null ||
            input.contractEntryConditions.length > 0
        ) {
            issues.push({
                path: ["newProcedureConcessionName"],
                messageKeyword:
                    keywords.procedures.errors
                        .terminationNewProcedureDataMustBeEmpty,
            });
        }

        return issues;
    }

    issues.push(
        ...validation.validateRequiredText({
            path: ["newProcedureConcessionName"],
            value: input.newProcedureConcessionName,
            maxLength: StringType.Text1000,
        }),
    );

    if (input.newProcedureOpeningNoticeType == null) {
        issues.push({
            path: ["newProcedureOpeningNoticeType"],
            messageKeyword: validation.keywords.required,
        });
    } else if (
        !isValidNewProcedureOpeningNoticeType(
            input.newProcedureOpeningNoticeType,
        )
    ) {
        issues.push({
            path: ["newProcedureOpeningNoticeType"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    issues.push(
        ...validation.validatePresence({
            path: ["hasContractEntryConditions"],
            value: input.hasContractEntryConditions,
        }),
    );

    issues.push(
        ...validateContractEntryConditions(
            input.contractEntryConditions,
            input.hasContractEntryConditions,
        ),
    );

    return issues;
}

function validateContractEntryConditions(
    rows: TerminationContractEntryCondition[],
    hasContractEntryConditions: boolean | null,
): readonly ValidationIssue[] {
    if (hasContractEntryConditions === true) {
        if (rows.length === 0) {
            return [
                {
                    path: ["contractEntryConditions"],
                    messageKeyword: validation.keywords.required,
                },
            ];
        }

        const issues: ValidationIssue[] = [];

        rows.forEach((row, index) => {
            issues.push(
                ...validation.validateRequiredText({
                    path: ["contractEntryConditions", index, "condition"],
                    value: row.condition,
                    maxLength: StringType.Text4000,
                }),
            );
            issues.push(
                ...validation.validateRequiredText({
                    path: ["contractEntryConditions", index, "term"],
                    value: row.term,
                    maxLength: StringType.Text4000,
                }),
            );
        });

        return issues;
    }

    if (hasContractEntryConditions === false && rows.length > 0) {
        return [
            {
                path: ["contractEntryConditions"],
                messageKeyword:
                    keywords.procedures.errors
                        .terminationContractEntryConditionsMustBeEmpty,
            },
        ];
    }

    return [];
}

function validateRepeatProcedureBlock(
    input: UpdateTerminationDecisionInitialDataInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (
        input.terminationDecisionType !==
        TerminationDecisionType.TerminateAndRepeatProcedure
    ) {
        if (
            input.repeatProcedureConditionType != null ||
            input.openingNoticeChanges.length > 0 ||
            input.documentationChanges.length > 0
        ) {
            issues.push({
                path: ["repeatProcedureConditionType"],
                messageKeyword:
                    keywords.procedures.errors
                        .terminationRepeatProcedureDataMustBeEmpty,
            });
        }

        return issues;
    }

    if (input.repeatProcedureConditionType == null) {
        issues.push({
            path: ["repeatProcedureConditionType"],
            messageKeyword: validation.keywords.required,
        });
    } else if (
        !isValidRepeatProcedureConditionType(input.repeatProcedureConditionType)
    ) {
        issues.push({
            path: ["repeatProcedureConditionType"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    const requiresApprovedChanges =
        input.repeatProcedureConditionType ===
        RepeatProcedureConditionType.WithApprovedChanges;

    if (requiresApprovedChanges) {
        issues.push(
            ...validateOpeningNoticeChanges(input.openingNoticeChanges),
        );
        issues.push(
            ...validateDocumentationChanges(input.documentationChanges),
        );

        return issues;
    }

    if (
        input.openingNoticeChanges.length > 0 ||
        input.documentationChanges.length > 0
    ) {
        issues.push({
            path: ["openingNoticeChanges"],
            messageKeyword:
                keywords.procedures.errors.terminationChangesMustBeEmpty,
        });
    }

    return issues;
}

// «Вместо» stays empty on a row that adds information the published notice or
// documentation never held; the repeat procedure notice copies these rows and
// prints such a row the same way (docs/adr/0033-repeat-procedure-notice.md).
function validateOpeningNoticeChanges(
    rows: TerminationOpeningNoticeChange[],
): readonly ValidationIssue[] {
    if (rows.length === 0) {
        return [
            {
                path: ["openingNoticeChanges"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    const issues: ValidationIssue[] = [];

    rows.forEach((row, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["openingNoticeChanges", index, "noticeSectionReference"],
                value: row.noticeSectionReference,
                maxLength: StringType.Text4000,
            }),
        );
        issues.push(
            ...validation.validateMaxLength({
                path: ["openingNoticeChanges", index, "oldText"],
                value: row.oldText,
                maxLength: StringType.Text4000,
            }),
        );
        issues.push(
            ...validation.validateRequiredText({
                path: ["openingNoticeChanges", index, "newText"],
                value: row.newText,
                maxLength: StringType.Text4000,
            }),
        );
    });

    return issues;
}

function validateDocumentationChanges(
    rows: TerminationDocumentationChange[],
): readonly ValidationIssue[] {
    if (rows.length === 0) {
        return [
            {
                path: ["documentationChanges"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    const issues: ValidationIssue[] = [];

    rows.forEach((row, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: [
                    "documentationChanges",
                    index,
                    "documentSectionReference",
                ],
                value: row.documentSectionReference,
                maxLength: StringType.Text4000,
            }),
        );
        issues.push(
            ...validation.validateMaxLength({
                path: ["documentationChanges", index, "oldText"],
                value: row.oldText,
                maxLength: StringType.Text4000,
            }),
        );
        issues.push(
            ...validation.validateRequiredText({
                path: ["documentationChanges", index, "newText"],
                value: row.newText,
                maxLength: StringType.Text4000,
            }),
        );
    });

    return issues;
}

function validateAdditionalDispositiveItems(
    value: string[],
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    value.forEach((item, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["additionalDispositiveItems", index],
                value: item,
                maxLength: StringType.Text4000,
            }),
        );
    });

    return issues;
}

function validateApprovalActData(
    input: UpdateTerminationDecisionApprovalActDataInput,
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
    } else if (Number.isNaN(input.approvalActDate.getTime())) {
        issues.push({
            path: ["approvalActDate"],
            messageKeyword: validation.keywords.invalid,
        });
    } else if (isCalendarDateInFuture(input.approvalActDate)) {
        issues.push({
            path: ["approvalActDate"],
            messageKeyword:
                keywords.procedures.errors.approvalActDateMustNotBeInFuture,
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

function validateSignData(
    input: SignTerminationDecisionInput,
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
