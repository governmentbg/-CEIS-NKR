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
    type AmendmentDecisionLegalBasis,
    isValidAmendmentDecisionLegalBasis,
} from "./amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "./amendment-decision-status";

export interface DocumentationChange {
    readonly documentSectionReference: string;
    readonly oldText: string;
    readonly newText: string;
}

export interface AmendmentDecisionProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly status: AmendmentDecisionStatus;
    readonly legalBasisCorrection: AmendmentDecisionLegalBasis[];
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
    readonly hasDocumentationChanges: boolean | null;
    readonly documentationChanges: DocumentationChange[];
    readonly additionalDispositiveItems: string[];
    readonly signatoryName: string | null;
    readonly signedAmendmentDecisionDocumentId: string | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export interface CreateAmendmentDecisionInput {
    readonly procedureId: string;
}

export interface UpdateAmendmentDecisionDataInput {
    readonly legalBasisCorrection: AmendmentDecisionLegalBasis[];
    readonly additionalLegalBasis: string | null;
    readonly factualCircumstances: string | null;
    readonly hasDocumentationChanges: boolean | null;
    readonly documentationChanges: DocumentationChange[];
    readonly additionalDispositiveItems: string[];
    readonly signatoryName: string | null;
}

export interface SignAmendmentDecisionInput {
    readonly signedDocumentId: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export class AmendmentDecision extends AuditedEntityBase {
    public static readonly legalBasisBase =
        "На основание чл. 77, ал. 2 от Закона за концесиите, във връзка с:";
    // The correction notice is always the first dispositive point of this
    // decision (unlike the opening decision, where it is the second), so the
    // appeal window is anchored to т. 1.
    public static readonly appealText =
        "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от публикуването в Националния концесионен регистър на обявлението по т. 1.";

    private readonly _id: string;
    private readonly _procedureId: string;
    private _status: AmendmentDecisionStatus;
    private _legalBasisCorrection: AmendmentDecisionLegalBasis[];
    private _additionalLegalBasis: string | null;
    private _factualCircumstances: string | null;
    private _hasDocumentationChanges: boolean | null;
    private _documentationChanges: DocumentationChange[];
    private _additionalDispositiveItems: string[];
    private _signatoryName: string | null;
    private _signedAmendmentDecisionDocumentId: string | null;
    private _decisionNumber: string | null;
    private _decisionDate: Date | null;

    public constructor(props: AmendmentDecisionProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._status = props.status;
        this._legalBasisCorrection = props.legalBasisCorrection;
        this._additionalLegalBasis = props.additionalLegalBasis;
        this._factualCircumstances = props.factualCircumstances;
        this._hasDocumentationChanges = props.hasDocumentationChanges;
        this._documentationChanges = props.documentationChanges;
        this._additionalDispositiveItems = props.additionalDispositiveItems;
        this._signatoryName = props.signatoryName;
        this._signedAmendmentDecisionDocumentId =
            props.signedAmendmentDecisionDocumentId;
        this._decisionNumber = props.decisionNumber;
        this._decisionDate = props.decisionDate;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get status(): AmendmentDecisionStatus {
        return this._status;
    }

    public get legalBasisCorrection(): AmendmentDecisionLegalBasis[] {
        return [...this._legalBasisCorrection];
    }

    public get additionalLegalBasis(): string | null {
        return this._additionalLegalBasis;
    }

    public get factualCircumstances(): string | null {
        return this._factualCircumstances;
    }

    public get hasDocumentationChanges(): boolean | null {
        return this._hasDocumentationChanges;
    }

    public get documentationChanges(): DocumentationChange[] {
        return this._documentationChanges.map((change) => ({ ...change }));
    }

    public get additionalDispositiveItems(): string[] {
        return [...this._additionalDispositiveItems];
    }

    public get signatoryName(): string | null {
        return this._signatoryName;
    }

    public get signedAmendmentDecisionDocumentId(): string | null {
        return this._signedAmendmentDecisionDocumentId;
    }

    public get decisionNumber(): string | null {
        return this._decisionNumber;
    }

    public get decisionDate(): Date | null {
        return this._decisionDate;
    }

    public static create(
        input: CreateAmendmentDecisionInput,
    ): Result<{ amendmentDecision: AmendmentDecision }> {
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

        const amendmentDecision = new AmendmentDecision({
            id: createUuid(),
            procedureId: input.procedureId,
            status: AmendmentDecisionStatus.Draft,
            legalBasisCorrection: [],
            additionalLegalBasis: null,
            factualCircumstances: null,
            hasDocumentationChanges: null,
            documentationChanges: [],
            additionalDispositiveItems: [],
            signatoryName: null,
            signedAmendmentDecisionDocumentId: null,
            decisionNumber: null,
            decisionDate: null,
        });

        return success({ amendmentDecision });
    }

    public updateData(input: UpdateAmendmentDecisionDataInput): Result {
        if (this._status === AmendmentDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentDecisionNotEditable,
            });
        }

        const issues = validateUpdateData(input);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._legalBasisCorrection = [...input.legalBasisCorrection];
        this._additionalLegalBasis = input.additionalLegalBasis;
        this._factualCircumstances = input.factualCircumstances;
        this._hasDocumentationChanges = input.hasDocumentationChanges;
        this._documentationChanges =
            input.hasDocumentationChanges === true
                ? input.documentationChanges.map((change) => ({ ...change }))
                : [];
        this._additionalDispositiveItems = [
            ...input.additionalDispositiveItems,
        ];
        this._signatoryName = input.signatoryName;

        // A document generated before this edit carries the previous text, so
        // the decision drops back to ReadyForDownload and the PDF has to be
        // generated again before the signed decision can be uploaded.
        this._status = AmendmentDecisionStatus.ReadyForDownload;

        return success();
    }

    // Signing uploads a scan of the generated document, so that document has to
    // exist before the decision can be signed at all.
    public markReadyForSign(): void {
        if (this._status === AmendmentDecisionStatus.ReadyForDownload) {
            this._status = AmendmentDecisionStatus.ReadyForSign;
        }
    }

    public sign(input: SignAmendmentDecisionInput): Result {
        if (this._status !== AmendmentDecisionStatus.ReadyForSign) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentDecisionCannotBeSigned,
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

        this._signedAmendmentDecisionDocumentId = input.signedDocumentId;
        this._decisionNumber = input.decisionNumber;
        this._decisionDate = input.decisionDate;
        this._status = AmendmentDecisionStatus.Signed;

        return success();
    }

    // Publishing the corrigendum requires the amendment decision to be signed;
    // any earlier status means the decision is still being prepared.
    public ensureSigned(): Result {
        if (this._status !== AmendmentDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentDecisionNotSigned,
            });
        }

        return success();
    }

    public ensureCanGenerateDocument(): Result {
        if (this._status === AmendmentDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentDecisionNotEditable,
            });
        }

        if (this._status === AmendmentDecisionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .amendmentDecisionNotReadyForDownload,
            });
        }

        return success();
    }
}

function validateUpdateData(
    input: UpdateAmendmentDecisionDataInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    issues.push(...validateLegalBasisCorrection(input.legalBasisCorrection));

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
        ...validation.validatePresence({
            path: ["hasDocumentationChanges"],
            value: input.hasDocumentationChanges,
        }),
    );

    issues.push(
        ...validateDocumentationChanges(
            input.documentationChanges,
            input.hasDocumentationChanges,
        ),
    );

    issues.push(
        ...validateAdditionalDispositiveItems(input.additionalDispositiveItems),
    );

    issues.push(...validateSignatoryName(input.signatoryName));

    return issues;
}

function validateSignData(
    input: SignAmendmentDecisionInput,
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

function validateLegalBasisCorrection(
    value: AmendmentDecisionLegalBasis[],
): readonly ValidationIssue[] {
    if (value.length === 0) {
        return [
            {
                path: ["legalBasisCorrection"],
                messageKeyword:
                    keywords.procedures.errors.legalBasisCorrectionRequired,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    value.forEach((entry, index) => {
        if (!isValidAmendmentDecisionLegalBasis(entry)) {
            issues.push({
                path: ["legalBasisCorrection", index],
                messageKeyword: validation.keywords.invalid,
            });
        }
    });

    return issues;
}

function validateDocumentationChanges(
    value: DocumentationChange[],
    hasDocumentationChanges: boolean | null,
): readonly ValidationIssue[] {
    if (hasDocumentationChanges !== true) {
        return [];
    }

    if (value.length === 0) {
        return [
            {
                path: ["documentationChanges"],
                messageKeyword:
                    keywords.procedures.errors.documentationChangesRequired,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    value.forEach((row, index) => {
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
            ...validation.validateRequiredText({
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
