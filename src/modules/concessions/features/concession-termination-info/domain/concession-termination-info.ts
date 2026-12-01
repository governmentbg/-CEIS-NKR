import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    type ConcessionTerminationBreachingParty,
    isValidConcessionTerminationBreachingParty,
} from "./concession-termination-breaching-party";
import { ConcessionTerminationInfoStatus } from "./concession-termination-info-status";
import {
    ConcessionTerminationLegalBasis,
    isLegalBasisAllowedForLaw,
} from "./concession-termination-legal-basis";
import {
    isTerminationInfoLaw,
    type TerminationInfoLaw,
} from "./termination-info-law";

interface ConcessionTerminationInfoData {
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
    readonly terminationDate: Date | null;
    readonly legalBasis: ConcessionTerminationLegalBasis | null;
    readonly otherContractualBasis: string | null;
    readonly additionalInformation: string | null;
    readonly signatoryName: string | null;
    readonly actName: string | null;
    readonly actNumber: string | null;
    readonly actDate: Date | null;
    readonly stateEnterpriseOtherCondition: string | null;
    readonly otherBasis: string | null;
    readonly objectAcceptanceDate: Date | null;
    readonly handoverProtocolNumber: string | null;
    readonly handoverProtocolDate: Date | null;
    readonly breachingParty: ConcessionTerminationBreachingParty | null;
    readonly otherLegalBasis: string | null;
}

export interface ConcessionTerminationInfoProps
    extends IAuditedEntity,
        ConcessionTerminationInfoData {
    readonly id: string;
    readonly concessionId: string;
    readonly law: TerminationInfoLaw;
    readonly status: ConcessionTerminationInfoStatus;
    readonly signedDocumentId: string | null;
    readonly publishedAt: Date | null;
}

export interface CreateConcessionTerminationInfoInput {
    readonly concessionId: string;
    readonly law: ConcessionLaw;
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
}

interface TerminationInfoCommonDataInput {
    readonly terminationDate: Date | null;
    readonly legalBasis: ConcessionTerminationLegalBasis | null;
    readonly otherContractualBasis: string | null;
    readonly additionalInformation: string | null;
    readonly signatoryName: string | null;
}

export interface ZpbTerminationInfoDataInput
    extends TerminationInfoCommonDataInput {
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
    readonly actName: string | null;
    readonly actNumber: string | null;
    readonly actDate: Date | null;
    readonly stateEnterpriseOtherCondition: string | null;
    readonly otherBasis: string | null;
    readonly objectAcceptanceDate: Date | null;
    readonly handoverProtocolNumber: string | null;
    readonly handoverProtocolDate: Date | null;
}

export interface ZuchkTerminationInfoDataInput
    extends TerminationInfoCommonDataInput {
    readonly breachingParty: ConcessionTerminationBreachingParty | null;
    readonly otherLegalBasis: string | null;
}

export type ConcessionTerminationInfoDataInput =
    | ZpbTerminationInfoDataInput
    | ZuchkTerminationInfoDataInput;

export interface ConcessionTerminationInfoDataContext {
    readonly contractSignedOn: Date | null;
}

const errors = keywords.concessions.errors;

export class ConcessionTerminationInfo extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private readonly _law: TerminationInfoLaw;
    private _status: ConcessionTerminationInfoStatus;
    private _depositName: string | null;
    private _depositSections: string | null;
    private _resourceType: string | null;
    private _terminationDate: Date | null;
    private _legalBasis: ConcessionTerminationLegalBasis | null;
    private _otherContractualBasis: string | null;
    private _additionalInformation: string | null;
    private _signatoryName: string | null;
    private _actName: string | null;
    private _actNumber: string | null;
    private _actDate: Date | null;
    private _stateEnterpriseOtherCondition: string | null;
    private _otherBasis: string | null;
    private _objectAcceptanceDate: Date | null;
    private _handoverProtocolNumber: string | null;
    private _handoverProtocolDate: Date | null;
    private _breachingParty: ConcessionTerminationBreachingParty | null;
    private _otherLegalBasis: string | null;
    private _signedDocumentId: string | null;
    private _publishedAt: Date | null;

    public constructor(props: ConcessionTerminationInfoProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
        this._law = props.law;
        this._status = props.status;
        this._depositName = props.depositName;
        this._depositSections = props.depositSections;
        this._resourceType = props.resourceType;
        this._terminationDate = props.terminationDate;
        this._legalBasis = props.legalBasis;
        this._otherContractualBasis = props.otherContractualBasis;
        this._additionalInformation = props.additionalInformation;
        this._signatoryName = props.signatoryName;
        this._actName = props.actName;
        this._actNumber = props.actNumber;
        this._actDate = props.actDate;
        this._stateEnterpriseOtherCondition =
            props.stateEnterpriseOtherCondition;
        this._otherBasis = props.otherBasis;
        this._objectAcceptanceDate = props.objectAcceptanceDate;
        this._handoverProtocolNumber = props.handoverProtocolNumber;
        this._handoverProtocolDate = props.handoverProtocolDate;
        this._breachingParty = props.breachingParty;
        this._otherLegalBasis = props.otherLegalBasis;
        this._signedDocumentId = props.signedDocumentId;
        this._publishedAt = props.publishedAt;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get law(): TerminationInfoLaw {
        return this._law;
    }

    public get status(): ConcessionTerminationInfoStatus {
        return this._status;
    }

    public get isPublished(): boolean {
        return this._status === ConcessionTerminationInfoStatus.Published;
    }

    public get depositName(): string | null {
        return this._depositName;
    }

    public get depositSections(): string | null {
        return this._depositSections;
    }

    public get resourceType(): string | null {
        return this._resourceType;
    }

    public get terminationDate(): Date | null {
        return copyDate(this._terminationDate);
    }

    public get legalBasis(): ConcessionTerminationLegalBasis | null {
        return this._legalBasis;
    }

    public get otherContractualBasis(): string | null {
        return this._otherContractualBasis;
    }

    public get additionalInformation(): string | null {
        return this._additionalInformation;
    }

    public get signatoryName(): string | null {
        return this._signatoryName;
    }

    public get actName(): string | null {
        return this._actName;
    }

    public get actNumber(): string | null {
        return this._actNumber;
    }

    public get actDate(): Date | null {
        return copyDate(this._actDate);
    }

    public get stateEnterpriseOtherCondition(): string | null {
        return this._stateEnterpriseOtherCondition;
    }

    public get otherBasis(): string | null {
        return this._otherBasis;
    }

    public get objectAcceptanceDate(): Date | null {
        return copyDate(this._objectAcceptanceDate);
    }

    public get handoverProtocolNumber(): string | null {
        return this._handoverProtocolNumber;
    }

    public get handoverProtocolDate(): Date | null {
        return copyDate(this._handoverProtocolDate);
    }

    public get breachingParty(): ConcessionTerminationBreachingParty | null {
        return this._breachingParty;
    }

    public get otherLegalBasis(): string | null {
        return this._otherLegalBasis;
    }

    public get signedDocumentId(): string | null {
        return this._signedDocumentId;
    }

    public get publishedAt(): Date | null {
        return copyDate(this._publishedAt);
    }

    // The three deposit values are the ЗПБ object's prefill, read once from the
    // concession's published Формуляр; a ЗУЧК record has no such object.
    public static create(
        input: CreateConcessionTerminationInfoInput,
    ): Result<{ concessionTerminationInfo: ConcessionTerminationInfo }> {
        if (!isTerminationInfoLaw(input.law)) {
            return failure({
                kind: failureKind.state,
                messageKeyword: errors.concessionTerminationInfoNotAvailable,
            });
        }

        const issues = validation.validateUuId({
            path: ["concessionId"],
            value: input.concessionId,
            isRequired: true,
        });
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const isZpb = input.law === ConcessionLaw.Zpb;

        return success({
            concessionTerminationInfo: new ConcessionTerminationInfo({
                id: createUuid(),
                concessionId: input.concessionId,
                law: input.law,
                status: ConcessionTerminationInfoStatus.Draft,
                depositName: isZpb ? toOptionalText(input.depositName) : null,
                depositSections: isZpb
                    ? toOptionalText(input.depositSections)
                    : null,
                resourceType: isZpb ? toOptionalText(input.resourceType) : null,
                terminationDate: null,
                legalBasis: null,
                otherContractualBasis: null,
                additionalInformation: null,
                signatoryName: null,
                actName: null,
                actNumber: null,
                actDate: null,
                stateEnterpriseOtherCondition: null,
                otherBasis: null,
                objectAcceptanceDate: null,
                handoverProtocolNumber: null,
                handoverProtocolDate: null,
                breachingParty: null,
                otherLegalBasis: null,
                signedDocumentId: null,
                publishedAt: null,
            }),
        });
    }

    // A signed file is never discarded as a side effect of editing: the official
    // removes it explicitly first. A changed save invalidates the generated
    // versions and drops back to ReadyForDownload; a save that changes nothing
    // keeps the status as it is.
    public updateData(
        input: ConcessionTerminationInfoDataInput,
        context: ConcessionTerminationInfoDataContext,
    ): Result<{ readonly changed: boolean }> {
        if (this.isPublished) {
            return notEditable();
        }

        if (this._status === ConcessionTerminationInfoStatus.Signed) {
            return signedDocumentAttached();
        }

        if (isZpbDataInput(input) !== (this._law === ConcessionLaw.Zpb)) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: validation.keywords.invalid,
            });
        }

        const issues = isZpbDataInput(input)
            ? validateZpbData(input, context)
            : validateZuchkData(input, context);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const data = isZpbDataInput(input)
            ? toZpbData(input)
            : toZuchkData(input);

        if (isSameData(this.toData(), data)) {
            return success({ changed: false });
        }

        this.assignData(data);
        this._status = ConcessionTerminationInfoStatus.ReadyForDownload;

        return success({ changed: true });
    }

    public ensureCanGenerateDocument(): Result {
        switch (this._status) {
            case ConcessionTerminationInfoStatus.ReadyForDownload:
            case ConcessionTerminationInfoStatus.ReadyForSign:
                return success();
            case ConcessionTerminationInfoStatus.Draft:
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        errors.concessionTerminationInfoNotReadyForDownload,
                });
            case ConcessionTerminationInfoStatus.Signed:
                return signedDocumentAttached();
            case ConcessionTerminationInfoStatus.Published:
                return notEditable();
        }
    }

    public markReadyForSign(): Result {
        const generateResult = this.ensureCanGenerateDocument();
        if (!generateResult.isSuccess) {
            return generateResult;
        }

        this._status = ConcessionTerminationInfoStatus.ReadyForSign;

        return success();
    }

    public attachSignedDocument(
        documentId: string,
    ): Result<{ replacedDocumentId: string | null }> {
        if (this.isPublished) {
            return notEditable();
        }

        if (
            this._status !== ConcessionTerminationInfoStatus.ReadyForSign &&
            this._status !== ConcessionTerminationInfoStatus.Signed
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword: errors.concessionTerminationInfoNotReadyForSign,
            });
        }

        const issues = validation.validateUuId({
            path: ["signedDocumentId"],
            value: documentId,
            isRequired: true,
        });
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const replacedDocumentId = this._signedDocumentId;
        this._signedDocumentId = documentId;
        this._status = ConcessionTerminationInfoStatus.Signed;

        return success({ replacedDocumentId });
    }

    public removeSignedDocument(): Result<{ detachedDocumentId: string }> {
        if (this.isPublished) {
            return notEditable();
        }

        if (
            this._status !== ConcessionTerminationInfoStatus.Signed ||
            this._signedDocumentId === null
        ) {
            return notSigned();
        }

        const detachedDocumentId = this._signedDocumentId;
        this._signedDocumentId = null;
        this._status = ConcessionTerminationInfoStatus.ReadyForSign;

        return success({ detachedDocumentId });
    }

    public publish(now: Date): Result {
        if (this.isPublished) {
            return notEditable();
        }

        if (this._status !== ConcessionTerminationInfoStatus.Signed) {
            return notSigned();
        }

        this._status = ConcessionTerminationInfoStatus.Published;
        this._publishedAt = new Date(now);

        return success();
    }

    public ensureDeletable(): Result {
        if (this.isPublished) {
            return failure({
                kind: failureKind.state,
                messageKeyword: errors.concessionTerminationInfoNotDeletable,
            });
        }

        return success();
    }

    private toData(): ConcessionTerminationInfoData {
        return {
            depositName: this._depositName,
            depositSections: this._depositSections,
            resourceType: this._resourceType,
            terminationDate: this._terminationDate,
            legalBasis: this._legalBasis,
            otherContractualBasis: this._otherContractualBasis,
            additionalInformation: this._additionalInformation,
            signatoryName: this._signatoryName,
            actName: this._actName,
            actNumber: this._actNumber,
            actDate: this._actDate,
            stateEnterpriseOtherCondition: this._stateEnterpriseOtherCondition,
            otherBasis: this._otherBasis,
            objectAcceptanceDate: this._objectAcceptanceDate,
            handoverProtocolNumber: this._handoverProtocolNumber,
            handoverProtocolDate: this._handoverProtocolDate,
            breachingParty: this._breachingParty,
            otherLegalBasis: this._otherLegalBasis,
        };
    }

    private assignData(data: ConcessionTerminationInfoData): void {
        this._depositName = data.depositName;
        this._depositSections = data.depositSections;
        this._resourceType = data.resourceType;
        this._terminationDate = data.terminationDate;
        this._legalBasis = data.legalBasis;
        this._otherContractualBasis = data.otherContractualBasis;
        this._additionalInformation = data.additionalInformation;
        this._signatoryName = data.signatoryName;
        this._actName = data.actName;
        this._actNumber = data.actNumber;
        this._actDate = data.actDate;
        this._stateEnterpriseOtherCondition =
            data.stateEnterpriseOtherCondition;
        this._otherBasis = data.otherBasis;
        this._objectAcceptanceDate = data.objectAcceptanceDate;
        this._handoverProtocolNumber = data.handoverProtocolNumber;
        this._handoverProtocolDate = data.handoverProtocolDate;
        this._breachingParty = data.breachingParty;
        this._otherLegalBasis = data.otherLegalBasis;
    }
}

export function isZpbDataInput(
    input: ConcessionTerminationInfoDataInput,
): input is ZpbTerminationInfoDataInput {
    return "actName" in input;
}

function notEditable(): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword: errors.concessionTerminationInfoNotEditable,
    });
}

function signedDocumentAttached(): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword: errors.concessionTerminationInfoSignedDocumentAttached,
    });
}

function notSigned(): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword: errors.concessionTerminationInfoNotSigned,
    });
}

function copyDate(value: Date | null): Date | null {
    return value ? new Date(value) : null;
}

function toOptionalText(value: string | null): string | null {
    const text = value?.trim() ?? "";
    return text === "" ? null : text;
}

function toRequiredText(value: string | null): string {
    return (value ?? "").trim();
}

function toStoredDate(value: Date | null): Date | null {
    return value ? toCalendarDate(value) : null;
}

// A conditional field that does not apply to the chosen ground is dropped, so
// text typed for another ground never reaches the document.
function whenBasis(
    legalBasis: ConcessionTerminationLegalBasis | null,
    expected: ConcessionTerminationLegalBasis,
    value: string | null,
): string | null {
    return legalBasis === expected ? toOptionalText(value) : null;
}

function toCommonData(input: TerminationInfoCommonDataInput) {
    return {
        terminationDate: toStoredDate(input.terminationDate),
        legalBasis: input.legalBasis,
        otherContractualBasis: whenBasis(
            input.legalBasis,
            ConcessionTerminationLegalBasis.OtherContractualGround,
            input.otherContractualBasis,
        ),
        additionalInformation: toOptionalText(input.additionalInformation),
        signatoryName: toRequiredText(input.signatoryName),
    };
}

function toZpbData(
    input: ZpbTerminationInfoDataInput,
): ConcessionTerminationInfoData {
    return {
        ...toCommonData(input),
        depositName: toRequiredText(input.depositName),
        depositSections: toOptionalText(input.depositSections),
        resourceType: toRequiredText(input.resourceType),
        actName: toRequiredText(input.actName),
        actNumber: toRequiredText(input.actNumber),
        actDate: toStoredDate(input.actDate),
        stateEnterpriseOtherCondition: whenBasis(
            input.legalBasis,
            ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition,
            input.stateEnterpriseOtherCondition,
        ),
        otherBasis: whenBasis(
            input.legalBasis,
            ConcessionTerminationLegalBasis.Other,
            input.otherBasis,
        ),
        objectAcceptanceDate: toStoredDate(input.objectAcceptanceDate),
        handoverProtocolNumber: toRequiredText(input.handoverProtocolNumber),
        handoverProtocolDate: toStoredDate(input.handoverProtocolDate),
        breachingParty: null,
        otherLegalBasis: null,
    };
}

function toZuchkData(
    input: ZuchkTerminationInfoDataInput,
): ConcessionTerminationInfoData {
    return {
        ...toCommonData(input),
        depositName: null,
        depositSections: null,
        resourceType: null,
        actName: null,
        actNumber: null,
        actDate: null,
        stateEnterpriseOtherCondition: null,
        otherBasis: null,
        objectAcceptanceDate: null,
        handoverProtocolNumber: null,
        handoverProtocolDate: null,
        breachingParty:
            input.legalBasis === ConcessionTerminationLegalBasis.ContractBreach
                ? input.breachingParty
                : null,
        otherLegalBasis: whenBasis(
            input.legalBasis,
            ConcessionTerminationLegalBasis.OtherLegalGround,
            input.otherLegalBasis,
        ),
    };
}

function isSameData(
    left: ConcessionTerminationInfoData,
    right: ConcessionTerminationInfoData,
): boolean {
    return (Object.keys(left) as (keyof ConcessionTerminationInfoData)[]).every(
        (key) => isSameValue(left[key], right[key]),
    );
}

function isSameValue(left: unknown, right: unknown): boolean {
    if (left instanceof Date && right instanceof Date) {
        return left.getTime() === right.getTime();
    }

    return left === right;
}

function validateCommonData(
    law: TerminationInfoLaw,
    input: TerminationInfoCommonDataInput,
    context: ConcessionTerminationInfoDataContext,
): ValidationIssue[] {
    return [
        ...validateDateNotBeforeContractSigning(
            "terminationDate",
            input.terminationDate,
            context.contractSignedOn,
            errors.terminationDateBeforeContractSigning,
        ),
        ...validateLegalBasis(law, input.legalBasis),
        ...validateConditionalText(
            "otherContractualBasis",
            input.legalBasis ===
                ConcessionTerminationLegalBasis.OtherContractualGround,
            input.otherContractualBasis,
        ),
        ...validation.validateMaxLength({
            path: ["additionalInformation"],
            value: input.additionalInformation,
            maxLength: StringType.Text4000,
        }),
        ...validation.validateRequiredText({
            path: ["signatoryName"],
            value: input.signatoryName,
            maxLength: StringType.Text250,
        }),
    ];
}

function validateZpbData(
    input: ZpbTerminationInfoDataInput,
    context: ConcessionTerminationInfoDataContext,
): ValidationIssue[] {
    return [
        ...validation.validateRequiredText({
            path: ["depositName"],
            value: input.depositName,
            maxLength: StringType.Text4000,
        }),
        ...validation.validateMaxLength({
            path: ["depositSections"],
            value: input.depositSections,
            maxLength: StringType.Text4000,
        }),
        ...validation.validateRequiredText({
            path: ["resourceType"],
            value: input.resourceType,
            maxLength: StringType.Text500,
        }),
        ...validateCommonData(ConcessionLaw.Zpb, input, context),
        ...validation.validateRequiredText({
            path: ["actName"],
            value: input.actName,
            maxLength: StringType.Text500,
        }),
        ...validation.validateRequiredText({
            path: ["actNumber"],
            value: input.actNumber,
            maxLength: StringType.Text100,
        }),
        ...validateDateNotBeforeContractSigning(
            "actDate",
            input.actDate,
            context.contractSignedOn,
            errors.terminationActDateBeforeContractSigning,
        ),
        ...validateConditionalText(
            "stateEnterpriseOtherCondition",
            input.legalBasis ===
                ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition,
            input.stateEnterpriseOtherCondition,
        ),
        ...validateConditionalText(
            "otherBasis",
            input.legalBasis === ConcessionTerminationLegalBasis.Other,
            input.otherBasis,
        ),
        ...validateRequiredDate(
            "objectAcceptanceDate",
            input.objectAcceptanceDate,
        ),
        ...validation.validateRequiredText({
            path: ["handoverProtocolNumber"],
            value: input.handoverProtocolNumber,
            maxLength: StringType.Text100,
        }),
        ...validateRequiredDate(
            "handoverProtocolDate",
            input.handoverProtocolDate,
        ),
    ];
}

function validateZuchkData(
    input: ZuchkTerminationInfoDataInput,
    context: ConcessionTerminationInfoDataContext,
): ValidationIssue[] {
    return [
        ...validateCommonData(ConcessionLaw.Zuchk, input, context),
        ...validateBreachingParty(input),
        ...validateConditionalText(
            "otherLegalBasis",
            input.legalBasis ===
                ConcessionTerminationLegalBasis.OtherLegalGround,
            input.otherLegalBasis,
        ),
    ];
}

function validateLegalBasis(
    law: TerminationInfoLaw,
    value: ConcessionTerminationLegalBasis | null,
): ValidationIssue[] {
    if (value == null) {
        return [
            {
                path: ["legalBasis"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isLegalBasisAllowedForLaw(law, value)) {
        return [
            {
                path: ["legalBasis"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return [];
}

function validateConditionalText(
    field: string,
    applies: boolean,
    value: string | null,
): readonly ValidationIssue[] {
    if (!applies) {
        return [];
    }

    return validation.validateRequiredText({
        path: [field],
        value,
        maxLength: StringType.Text4000,
    });
}

function validateBreachingParty(
    input: ZuchkTerminationInfoDataInput,
): ValidationIssue[] {
    if (input.legalBasis !== ConcessionTerminationLegalBasis.ContractBreach) {
        return [];
    }

    if (input.breachingParty == null) {
        return [
            {
                path: ["breachingParty"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!isValidConcessionTerminationBreachingParty(input.breachingParty)) {
        return [
            {
                path: ["breachingParty"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return [];
}

function validateRequiredDate(
    field: string,
    value: Date | null,
): ValidationIssue[] {
    if (value == null) {
        return [
            { path: [field], messageKeyword: validation.keywords.required },
        ];
    }

    if (Number.isNaN(value.getTime())) {
        return [{ path: [field], messageKeyword: validation.keywords.invalid }];
    }

    return [];
}

// A concession without a signing date, such as a migrated one, has nothing to
// compare against, so the check is skipped rather than failed.
function validateDateNotBeforeContractSigning(
    field: string,
    value: Date | null,
    contractSignedOn: Date | null,
    messageKeyword: string,
): ValidationIssue[] {
    const issues = validateRequiredDate(field, value);
    if (issues.length > 0 || value == null || contractSignedOn == null) {
        return issues;
    }

    if (
        toCalendarDate(value).getTime() <
        toCalendarDate(contractSignedOn).getTime()
    ) {
        return [{ path: [field], messageKeyword }];
    }

    return [];
}
