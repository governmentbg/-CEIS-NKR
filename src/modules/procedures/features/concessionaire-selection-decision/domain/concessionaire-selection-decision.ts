import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { isCalendarDateInFuture } from "@/building-blocks/domain/calendar-date";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { countries } from "@/building-blocks/domain/nomenclatures";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { ConcessionaireSelectionDecisionKind } from "./concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "./concessionaire-selection-decision-status";
import {
    type ContractSigningSubject,
    isValidContractSigningSubject,
} from "./contract-signing-subject";
import {
    isValidSecondRankAwardReason,
    type SecondRankAwardReason,
} from "./second-rank-award-reason";

export const concessionValueMax = 99_999_999_999.99;
export const contractSigningTermDaysMax = 3650;
export const europeanThresholdEuro = 5_404_000;

// A signed decision is the legal act the concessionaire is determined with, so
// only an unsigned decision may be discarded. Deleting the award decision then
// lets the selection step start over.
export const deletableConcessionaireSelectionDecisionStatuses: readonly ConcessionaireSelectionDecisionStatus[] =
    [
        ConcessionaireSelectionDecisionStatus.Draft,
        ConcessionaireSelectionDecisionStatus.ReadyForDownload,
        ConcessionaireSelectionDecisionStatus.ReadyForSign,
    ];

export interface AwardedParticipantGroupMember {
    readonly name: string;
    readonly registrationData: string;
}

export interface AwardedParticipant {
    readonly name: string;
    readonly registrationData: string;
    readonly nationality: string;
    readonly isGroup: boolean;
    readonly groupMembers: AwardedParticipantGroupMember[];
    readonly groupRepresentative: string | null;
}

export interface ConcessionaireSelectionDecisionProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly status: ConcessionaireSelectionDecisionStatus;
    readonly additionalLegalBasis: string | null;
    readonly commissionProtocolNumber: string | null;
    readonly commissionProtocolDate: Date | null;
    readonly commissionAppointmentAct: string | null;
    readonly otherFactualCircumstances: string | null;
    readonly awardedParticipant: AwardedParticipant | null;
    readonly technicalFunctionalRequirements: string[];
    readonly concessionValue: number | null;
    readonly otherFinancialEconomicRequirements: string[];
    readonly legalRequirements: string[];
    readonly secondRankAwardReason: SecondRankAwardReason | null;
    readonly improvementConditionRequired: boolean | null;
    readonly improvementConditions: string | null;
    readonly contractSigningSubject: ContractSigningSubject | null;
    readonly contractSigningTermDays: number | null;
    readonly additionalDispositiveItems: string[];
    readonly motives: string | null;
    readonly signatoryName: string | null;
    readonly signedDocumentId: string | null;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

export interface CreateConcessionaireSelectionDecisionInput {
    readonly procedureId: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
}

interface ConcessionaireSelectionDecisionCommonDataInput {
    readonly additionalLegalBasis: string | null;
    readonly otherFactualCircumstances: string | null;
    readonly awardedParticipant: AwardedParticipant | null;
    readonly technicalFunctionalRequirements: string[];
    readonly concessionValue: number | null;
    readonly otherFinancialEconomicRequirements: string[];
    readonly legalRequirements: string[];
    readonly contractSigningSubject: ContractSigningSubject | null;
    readonly contractSigningTermDays: number | null;
    readonly additionalDispositiveItems: string[];
    readonly motives: string | null;
    readonly signatoryName: string | null;
}

export interface FirstRankedDecisionDataInput
    extends ConcessionaireSelectionDecisionCommonDataInput {
    readonly commissionProtocolNumber: string | null;
    readonly commissionProtocolDate: Date | null;
    readonly commissionAppointmentAct: string | null;
}

export interface SecondRankedDecisionDataInput
    extends ConcessionaireSelectionDecisionCommonDataInput {
    readonly secondRankAwardReason: SecondRankAwardReason | null;
    readonly improvementConditionRequired: boolean | null;
    readonly improvementConditions: string | null;
}

export type ConcessionaireSelectionDecisionDataInput =
    | FirstRankedDecisionDataInput
    | SecondRankedDecisionDataInput;

export interface SignConcessionaireSelectionDecisionInput {
    readonly signedDocumentId: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
}

const legalBasisBaseByKind: Record<
    ConcessionaireSelectionDecisionKind,
    string
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        "На основание чл. 116, ал. 1 и 2 от Закона за концесиите, във връзка с",
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        "На основание член 121, ал. 2 от Закона за концесиите, във връзка с",
};

const notificationTextByKind: Record<
    ConcessionaireSelectionDecisionKind,
    string
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        "Заинтересованите кандидати и участници да бъдат уведомени за това решение по реда и при условията на чл. 119, ал. 1 и 2 от Закона за концесиите.",
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        "Заинтересованите участници да бъдат уведомени за това решение по реда на чл. 119, ал. 1 от Закона за концесиите.",
};

const appealTextByKind: Record<ConcessionaireSelectionDecisionKind, string> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от уведомяването на заинтересованите кандидати и участници за това решение.",
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        "Решението подлежи на обжалване пред Комисията за защита на конкуренцията в 10-дневен срок от уведомяването на заинтересованите участници за това решение.",
};

export class ConcessionaireSelectionDecision extends AuditedEntityBase {
    public static readonly legalBasisBaseByKind = legalBasisBaseByKind;
    public static readonly notificationTextByKind = notificationTextByKind;
    public static readonly appealTextByKind = appealTextByKind;

    private readonly _id: string;
    private readonly _procedureId: string;
    private readonly _kind: ConcessionaireSelectionDecisionKind;
    private _status: ConcessionaireSelectionDecisionStatus;
    private _additionalLegalBasis: string | null;
    private _commissionProtocolNumber: string | null;
    private _commissionProtocolDate: Date | null;
    private _commissionAppointmentAct: string | null;
    private _otherFactualCircumstances: string | null;
    private _awardedParticipant: AwardedParticipant | null;
    private _technicalFunctionalRequirements: string[];
    private _concessionValue: number | null;
    private _otherFinancialEconomicRequirements: string[];
    private _legalRequirements: string[];
    private _secondRankAwardReason: SecondRankAwardReason | null;
    private _improvementConditionRequired: boolean | null;
    private _improvementConditions: string | null;
    private _contractSigningSubject: ContractSigningSubject | null;
    private _contractSigningTermDays: number | null;
    private _additionalDispositiveItems: string[];
    private _motives: string | null;
    private _signatoryName: string | null;
    private _signedDocumentId: string | null;
    private _decisionNumber: string | null;
    private _decisionDate: Date | null;

    public constructor(props: ConcessionaireSelectionDecisionProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._kind = props.kind;
        this._status = props.status;
        this._additionalLegalBasis = props.additionalLegalBasis;
        this._commissionProtocolNumber = props.commissionProtocolNumber;
        this._commissionProtocolDate = props.commissionProtocolDate;
        this._commissionAppointmentAct = props.commissionAppointmentAct;
        this._otherFactualCircumstances = props.otherFactualCircumstances;
        this._awardedParticipant = props.awardedParticipant;
        this._technicalFunctionalRequirements =
            props.technicalFunctionalRequirements;
        this._concessionValue = props.concessionValue;
        this._otherFinancialEconomicRequirements =
            props.otherFinancialEconomicRequirements;
        this._legalRequirements = props.legalRequirements;
        this._secondRankAwardReason = props.secondRankAwardReason;
        this._improvementConditionRequired = props.improvementConditionRequired;
        this._improvementConditions = props.improvementConditions;
        this._contractSigningSubject = props.contractSigningSubject;
        this._contractSigningTermDays = props.contractSigningTermDays;
        this._additionalDispositiveItems = props.additionalDispositiveItems;
        this._motives = props.motives;
        this._signatoryName = props.signatoryName;
        this._signedDocumentId = props.signedDocumentId;
        this._decisionNumber = props.decisionNumber;
        this._decisionDate = props.decisionDate;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get kind(): ConcessionaireSelectionDecisionKind {
        return this._kind;
    }

    public get isSecondRanked(): boolean {
        return this._kind === ConcessionaireSelectionDecisionKind.SecondRanked;
    }

    public get status(): ConcessionaireSelectionDecisionStatus {
        return this._status;
    }

    public get isSigned(): boolean {
        return this._status === ConcessionaireSelectionDecisionStatus.Signed;
    }

    public get legalBasisBase(): string {
        return legalBasisBaseByKind[this._kind];
    }

    public get notificationText(): string {
        return notificationTextByKind[this._kind];
    }

    public get appealText(): string {
        return appealTextByKind[this._kind];
    }

    public get additionalLegalBasis(): string | null {
        return this._additionalLegalBasis;
    }

    public get commissionProtocolNumber(): string | null {
        return this._commissionProtocolNumber;
    }

    public get commissionProtocolDate(): Date | null {
        return this._commissionProtocolDate;
    }

    public get commissionAppointmentAct(): string | null {
        return this._commissionAppointmentAct;
    }

    public get otherFactualCircumstances(): string | null {
        return this._otherFactualCircumstances;
    }

    public get awardedParticipant(): AwardedParticipant | null {
        return this._awardedParticipant
            ? {
                  ...this._awardedParticipant,
                  groupMembers: this._awardedParticipant.groupMembers.map(
                      (member) => ({ ...member }),
                  ),
              }
            : null;
    }

    public get technicalFunctionalRequirements(): string[] {
        return [...this._technicalFunctionalRequirements];
    }

    public get concessionValue(): number | null {
        return this._concessionValue;
    }

    public get otherFinancialEconomicRequirements(): string[] {
        return [...this._otherFinancialEconomicRequirements];
    }

    public get legalRequirements(): string[] {
        return [...this._legalRequirements];
    }

    public get secondRankAwardReason(): SecondRankAwardReason | null {
        return this._secondRankAwardReason;
    }

    public get improvementConditionRequired(): boolean | null {
        return this._improvementConditionRequired;
    }

    public get improvementConditions(): string | null {
        return this._improvementConditions;
    }

    public get contractSigningSubject(): ContractSigningSubject | null {
        return this._contractSigningSubject;
    }

    public get contractSigningTermDays(): number | null {
        return this._contractSigningTermDays;
    }

    public get additionalDispositiveItems(): string[] {
        return [...this._additionalDispositiveItems];
    }

    public get motives(): string | null {
        return this._motives;
    }

    public get signatoryName(): string | null {
        return this._signatoryName;
    }

    public get signedDocumentId(): string | null {
        return this._signedDocumentId;
    }

    public get decisionNumber(): string | null {
        return this._decisionNumber;
    }

    public get decisionDate(): Date | null {
        return this._decisionDate;
    }

    public static create(
        input: CreateConcessionaireSelectionDecisionInput,
    ): Result<{
        concessionaireSelectionDecision: ConcessionaireSelectionDecision;
    }> {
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

        const concessionaireSelectionDecision =
            new ConcessionaireSelectionDecision({
                id: createUuid(),
                procedureId: input.procedureId,
                kind: input.kind,
                status: ConcessionaireSelectionDecisionStatus.Draft,
                additionalLegalBasis: null,
                commissionProtocolNumber: null,
                commissionProtocolDate: null,
                commissionAppointmentAct: null,
                otherFactualCircumstances: null,
                awardedParticipant: null,
                technicalFunctionalRequirements: [],
                concessionValue: null,
                otherFinancialEconomicRequirements: [],
                legalRequirements: [],
                secondRankAwardReason: null,
                improvementConditionRequired: null,
                improvementConditions: null,
                contractSigningSubject: null,
                contractSigningTermDays: null,
                additionalDispositiveItems: [],
                motives: null,
                signatoryName: null,
                signedDocumentId: null,
                decisionNumber: null,
                decisionDate: null,
            });

        return success({ concessionaireSelectionDecision });
    }

    // Editing the decision invalidates any document generated from the previous
    // data, so a re-edit drops back to ReadyForDownload and the PDF has to be
    // generated again before the decision can be signed.
    public updateData(input: ConcessionaireSelectionDecisionDataInput): Result {
        if (this._status === ConcessionaireSelectionDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionNotEditable,
            });
        }

        // The kind is fixed at creation and the Server Action picks its schema
        // from the persisted row, so a shape that does not match is a caller
        // bug rather than user input — the guard keeps a first-only field from
        // ever landing on a second-place decision.
        if (isFirstRankedDataInput(input) !== !this.isSecondRanked) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: validation.keywords.invalid,
            });
        }

        const issues = isFirstRankedDataInput(input)
            ? validateFirstRankedData(input)
            : validateSecondRankedData(input);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._additionalLegalBasis = input.additionalLegalBasis;
        this._otherFactualCircumstances = input.otherFactualCircumstances;
        this._awardedParticipant = toStoredAwardedParticipant(
            input.awardedParticipant,
        );
        this._technicalFunctionalRequirements = [
            ...input.technicalFunctionalRequirements,
        ];
        this._concessionValue = input.concessionValue;
        this._otherFinancialEconomicRequirements = [
            ...input.otherFinancialEconomicRequirements,
        ];
        this._legalRequirements = [...input.legalRequirements];
        this._contractSigningSubject = input.contractSigningSubject;
        this._contractSigningTermDays = input.contractSigningTermDays;
        this._additionalDispositiveItems = [
            ...input.additionalDispositiveItems,
        ];
        this._motives = input.motives;
        this._signatoryName = input.signatoryName;

        if (isFirstRankedDataInput(input)) {
            this._commissionProtocolNumber = input.commissionProtocolNumber;
            this._commissionProtocolDate = input.commissionProtocolDate;
            this._commissionAppointmentAct = input.commissionAppointmentAct;
        } else {
            this._secondRankAwardReason = input.secondRankAwardReason;
            this._improvementConditionRequired =
                input.improvementConditionRequired;
            this._improvementConditions = input.improvementConditionRequired
                ? input.improvementConditions
                : null;
        }

        this._status = ConcessionaireSelectionDecisionStatus.ReadyForDownload;

        return success();
    }

    public markReadyForSign(): void {
        if (
            this._status ===
            ConcessionaireSelectionDecisionStatus.ReadyForDownload
        ) {
            this._status = ConcessionaireSelectionDecisionStatus.ReadyForSign;
        }
    }

    public ensureCanGenerateDocument(): Result {
        if (this._status === ConcessionaireSelectionDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionSigned,
            });
        }

        if (this._status === ConcessionaireSelectionDecisionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionNotReadyForDownload,
            });
        }

        return success();
    }

    public get isDeletable(): boolean {
        return deletableConcessionaireSelectionDecisionStatuses.includes(
            this._status,
        );
    }

    public ensureDeletable(): Result {
        if (!this.isDeletable) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionNotDeletable,
            });
        }

        return success();
    }

    public sign(input: SignConcessionaireSelectionDecisionInput): Result {
        if (
            this._status !== ConcessionaireSelectionDecisionStatus.ReadyForSign
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionCannotBeSigned,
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

        this._signedDocumentId = input.signedDocumentId;
        this._decisionNumber = input.decisionNumber;
        this._decisionDate = input.decisionDate;
        this._status = ConcessionaireSelectionDecisionStatus.Signed;

        return success();
    }

    // Completing the procedure requires the concessionaire to have been selected
    // by a signed decision; any earlier status means it is still being prepared.
    public ensureSigned(): Result {
        if (this._status !== ConcessionaireSelectionDecisionStatus.Signed) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionNotSigned,
            });
        }

        return success();
    }
}

export function isFirstRankedDataInput(
    input: ConcessionaireSelectionDecisionDataInput,
): input is FirstRankedDecisionDataInput {
    return "commissionProtocolNumber" in input;
}

function toStoredAwardedParticipant(
    input: AwardedParticipant | null,
): AwardedParticipant | null {
    if (input === null) {
        return null;
    }

    return {
        name: input.name,
        registrationData: input.registrationData,
        nationality: input.nationality,
        isGroup: input.isGroup,
        groupMembers: input.isGroup
            ? input.groupMembers.map((member) => ({ ...member }))
            : [],
        groupRepresentative: input.isGroup ? input.groupRepresentative : null,
    };
}

function validateAdditionalLegalBasis(
    value: string | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [];
    }

    return validation.validateMaxLength({
        path: ["additionalLegalBasis"],
        value,
        maxLength: StringType.Text500,
    });
}

function validateOtherFactualCircumstances(
    value: string | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [];
    }

    return validation.validateMaxLength({
        path: ["otherFactualCircumstances"],
        value,
        maxLength: StringType.Text4000,
    });
}

function validateSpecificationBlock(
    input: ConcessionaireSelectionDecisionCommonDataInput,
): readonly ValidationIssue[] {
    return [
        ...validateRequirementList(
            "technicalFunctionalRequirements",
            input.technicalFunctionalRequirements,
            keywords.procedures.errors.technicalFunctionalRequirementsRequired,
        ),
        ...validation.validateNumber({
            path: ["concessionValue"],
            value: input.concessionValue,
            min: 0,
            max: concessionValueMax,
            integer: false,
            maxDecimalPlaces: 2,
        }),
        ...validateOptionalTextList(
            "otherFinancialEconomicRequirements",
            input.otherFinancialEconomicRequirements,
        ),
        ...validateRequirementList(
            "legalRequirements",
            input.legalRequirements,
            keywords.procedures.errors.legalRequirementsRequired,
        ),
    ];
}

function validateDispositiveBlock(
    input: ConcessionaireSelectionDecisionCommonDataInput,
): readonly ValidationIssue[] {
    return [
        ...validateContractSigningSubject(input.contractSigningSubject),
        ...validation.validateNumber({
            path: ["contractSigningTermDays"],
            value: input.contractSigningTermDays,
            min: 1,
            max: contractSigningTermDaysMax,
        }),
        ...validateOptionalTextList(
            "additionalDispositiveItems",
            input.additionalDispositiveItems,
        ),
        ...validation.validateRequiredText({
            path: ["motives"],
            value: input.motives,
            maxLength: StringType.Text4000,
        }),
        ...validateSignatoryName(input.signatoryName),
    ];
}

function validateFirstRankedData(
    input: FirstRankedDecisionDataInput,
): readonly ValidationIssue[] {
    return [
        ...validateAdditionalLegalBasis(input.additionalLegalBasis),
        ...validation.validateRequiredText({
            path: ["commissionProtocolNumber"],
            value: input.commissionProtocolNumber,
            maxLength: StringType.Text25,
        }),
        ...validateRequiredDate(
            ["commissionProtocolDate"],
            input.commissionProtocolDate,
        ),
        ...validation.validateRequiredText({
            path: ["commissionAppointmentAct"],
            value: input.commissionAppointmentAct,
            maxLength: StringType.Text500,
        }),
        ...validateOtherFactualCircumstances(input.otherFactualCircumstances),
        ...validateAwardedParticipant(input.awardedParticipant),
        ...validateSpecificationBlock(input),
        ...validateDispositiveBlock(input),
    ];
}

function validateSecondRankedData(
    input: SecondRankedDecisionDataInput,
): readonly ValidationIssue[] {
    return [
        ...validateAdditionalLegalBasis(input.additionalLegalBasis),
        ...validateOtherFactualCircumstances(input.otherFactualCircumstances),
        ...validateAwardedParticipant(input.awardedParticipant),
        ...validateSpecificationBlock(input),
        ...validateSecondRankAwardReason(input.secondRankAwardReason),
        ...validateImprovementCondition(input),
        ...validateDispositiveBlock(input),
    ];
}

function validateSecondRankAwardReason(
    value: SecondRankAwardReason | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["secondRankAwardReason"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidSecondRankAwardReason(value)) {
        return [
            {
                path: ["secondRankAwardReason"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return [];
}

function validateImprovementCondition(
    input: SecondRankedDecisionDataInput,
): readonly ValidationIssue[] {
    if (input.improvementConditionRequired == null) {
        return [
            {
                path: ["improvementConditionRequired"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!input.improvementConditionRequired) {
        return [];
    }

    return validation.validateRequiredText({
        path: ["improvementConditions"],
        value: input.improvementConditions,
        maxLength: StringType.Text4000,
    });
}

function validateSignData(
    input: SignConcessionaireSelectionDecisionInput,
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

function validateRequiredDate(
    path: readonly (string | number)[],
    value: Date | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [{ path, messageKeyword: validation.keywords.required }];
    }

    if (Number.isNaN(value.getTime())) {
        return [{ path, messageKeyword: validation.keywords.invalid }];
    }

    return [];
}

function validateAwardedParticipant(
    value: AwardedParticipant | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["awardedParticipant"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    const issues: ValidationIssue[] = [];

    issues.push(
        ...validation.validateRequiredText({
            path: ["awardedParticipant", "name"],
            value: value.name,
            maxLength: StringType.Text250,
        }),
    );

    issues.push(
        ...validation.validateRequiredText({
            path: ["awardedParticipant", "registrationData"],
            value: value.registrationData,
            maxLength: StringType.Text250,
        }),
    );

    if (!value.nationality.trim()) {
        issues.push({
            path: ["awardedParticipant", "nationality"],
            messageKeyword: validation.keywords.required,
        });
    } else if (!countries.has(value.nationality)) {
        issues.push({
            path: ["awardedParticipant", "nationality"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    if (!value.isGroup) {
        if (
            value.groupMembers.length > 0 ||
            value.groupRepresentative != null
        ) {
            issues.push({
                path: ["awardedParticipant", "groupMembers"],
                messageKeyword: keywords.procedures.errors.groupDataMustBeEmpty,
            });
        }

        return issues;
    }

    if (value.groupMembers.length === 0) {
        issues.push({
            path: ["awardedParticipant", "groupMembers"],
            messageKeyword: keywords.procedures.errors.groupMembersRequired,
        });
    }

    value.groupMembers.forEach((member, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["awardedParticipant", "groupMembers", index, "name"],
                value: member.name,
                maxLength: StringType.Text250,
            }),
        );
        issues.push(
            ...validation.validateRequiredText({
                path: [
                    "awardedParticipant",
                    "groupMembers",
                    index,
                    "registrationData",
                ],
                value: member.registrationData,
                maxLength: StringType.Text250,
            }),
        );
    });

    issues.push(
        ...validation.validateRequiredText({
            path: ["awardedParticipant", "groupRepresentative"],
            value: value.groupRepresentative,
            maxLength: StringType.Text250,
        }),
    );

    return issues;
}

function validateRequirementList(
    field: string,
    value: string[],
    emptyMessageKeyword: string,
): readonly ValidationIssue[] {
    if (value.length === 0) {
        return [{ path: [field], messageKeyword: emptyMessageKeyword }];
    }

    return validateOptionalTextList(field, value);
}

function validateOptionalTextList(
    field: string,
    value: string[],
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    value.forEach((item, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: [field, index],
                value: item,
                maxLength: StringType.Text8000,
            }),
        );
    });

    return issues;
}

function validateContractSigningSubject(
    value: ContractSigningSubject | null,
): readonly ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["contractSigningSubject"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidContractSigningSubject(value)) {
        return [
            {
                path: ["contractSigningSubject"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return [];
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
