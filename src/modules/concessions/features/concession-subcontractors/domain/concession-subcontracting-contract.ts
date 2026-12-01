import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { formatIsoCalendarDate } from "@/building-blocks/domain/calendar-date";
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
import {
    type ConcessionSubcontractingContractStatus,
    isValidConcessionSubcontractingContractStatus,
} from "./concession-subcontracting-contract-status";

export const ConcessionSubcontractingContractNumberMaxLength =
    StringType.Text100;
export const ConcessionSubcontractingContractTermMaxMonths = 420;
export const ConcessionSubcontractingSubcontractorNameMaxLength =
    StringType.Text250;
export const ConcessionSubcontractingSubcontractorRegisterMaxLength =
    StringType.Text250;
export const ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength =
    StringType.Text100;

export interface ConcessionSubcontractingContractProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionId: string;
    readonly status: ConcessionSubcontractingContractStatus;
    readonly contractNumber: string;
    readonly signedDate: Date;
    readonly providedToConcedentDate: Date;
    readonly effectiveDate: Date;
    readonly termInMonths: number;
    readonly subcontractorName: string;
    readonly subcontractorCountryCode: string | null;
    readonly subcontractorRegister: string | null;
    readonly subcontractorRegistrationNumber: string | null;
    readonly subcontractorNamedInApplication: boolean | null;
    readonly activityIds: string[];
}

export interface FillConcessionSubcontractingContractInput {
    readonly status: string;
    readonly contractNumber: string;
    readonly signedDate: Date | null;
    readonly providedToConcedentDate: Date | null;
    readonly effectiveDate: Date | null;
    readonly termInMonths: number | null;
    readonly subcontractorName: string;
    readonly subcontractorCountryCode: string | null;
    readonly subcontractorRegister: string | null;
    readonly subcontractorRegistrationNumber: string | null;
    readonly subcontractorNamedInApplication: boolean | null;
    readonly activityIds: readonly string[];
}

export interface CreateConcessionSubcontractingContractInput
    extends FillConcessionSubcontractingContractInput {
    readonly concessionId: string;
}

export class ConcessionSubcontractingContract extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private _status: ConcessionSubcontractingContractStatus;
    private _contractNumber: string;
    private _signedDate: Date;
    private _providedToConcedentDate: Date;
    private _effectiveDate: Date;
    private _termInMonths: number;
    private _subcontractorName: string;
    private _subcontractorCountryCode: string | null;
    private _subcontractorRegister: string | null;
    private _subcontractorRegistrationNumber: string | null;
    private _subcontractorNamedInApplication: boolean | null;
    private _activityIds: string[];

    public constructor(props: ConcessionSubcontractingContractProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
        this._status = props.status;
        this._contractNumber = props.contractNumber;
        this._signedDate = new Date(props.signedDate);
        this._providedToConcedentDate = new Date(props.providedToConcedentDate);
        this._effectiveDate = new Date(props.effectiveDate);
        this._termInMonths = props.termInMonths;
        this._subcontractorName = props.subcontractorName;
        this._subcontractorCountryCode = props.subcontractorCountryCode;
        this._subcontractorRegister = props.subcontractorRegister;
        this._subcontractorRegistrationNumber =
            props.subcontractorRegistrationNumber;
        this._subcontractorNamedInApplication =
            props.subcontractorNamedInApplication;
        this._activityIds = [...props.activityIds];
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get status(): ConcessionSubcontractingContractStatus {
        return this._status;
    }

    public get contractNumber(): string {
        return this._contractNumber;
    }

    public get signedDate(): Date {
        return new Date(this._signedDate);
    }

    public get providedToConcedentDate(): Date {
        return new Date(this._providedToConcedentDate);
    }

    public get effectiveDate(): Date {
        return new Date(this._effectiveDate);
    }

    public get termInMonths(): number {
        return this._termInMonths;
    }

    public get subcontractorName(): string {
        return this._subcontractorName;
    }

    public get subcontractorCountryCode(): string | null {
        return this._subcontractorCountryCode;
    }

    public get subcontractorRegister(): string | null {
        return this._subcontractorRegister;
    }

    public get subcontractorRegistrationNumber(): string | null {
        return this._subcontractorRegistrationNumber;
    }

    public get subcontractorNamedInApplication(): boolean | null {
        return this._subcontractorNamedInApplication;
    }

    public get activityIds(): readonly string[] {
        return [...this._activityIds];
    }

    public static create(
        input: CreateConcessionSubcontractingContractInput,
    ): Result<ConcessionSubcontractingContract> {
        const issues = [
            ...validation.validateUuId({
                path: ["concessionId"],
                value: input.concessionId,
                isRequired: true,
            }),
            ...validateFill(input),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success(
            new ConcessionSubcontractingContract({
                id: createUuid(),
                concessionId: input.concessionId,
                status: input.status as ConcessionSubcontractingContractStatus,
                contractNumber: input.contractNumber.trim(),
                signedDate: input.signedDate as Date,
                providedToConcedentDate: input.providedToConcedentDate as Date,
                effectiveDate: input.effectiveDate as Date,
                termInMonths: input.termInMonths as number,
                subcontractorName: input.subcontractorName.trim(),
                subcontractorCountryCode: input.subcontractorCountryCode,
                subcontractorRegister: input.subcontractorRegister,
                subcontractorRegistrationNumber:
                    input.subcontractorRegistrationNumber,
                subcontractorNamedInApplication:
                    input.subcontractorNamedInApplication,
                activityIds: [...new Set(input.activityIds)],
            }),
        );
    }

    public update(input: FillConcessionSubcontractingContractInput): Result {
        const issues = validateFill(input);
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._status = input.status as ConcessionSubcontractingContractStatus;
        this._contractNumber = input.contractNumber.trim();
        this._signedDate = input.signedDate as Date;
        this._providedToConcedentDate = input.providedToConcedentDate as Date;
        this._effectiveDate = input.effectiveDate as Date;
        this._termInMonths = input.termInMonths as number;
        this._subcontractorName = input.subcontractorName.trim();
        this._subcontractorCountryCode = input.subcontractorCountryCode;
        this._subcontractorRegister = input.subcontractorRegister;
        this._subcontractorRegistrationNumber =
            input.subcontractorRegistrationNumber;
        this._subcontractorNamedInApplication =
            input.subcontractorNamedInApplication;
        this._activityIds = [...new Set(input.activityIds)];
        return success();
    }
}

function validateFill(
    input: FillConcessionSubcontractingContractInput,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [
        ...validateRequiredDate(["signedDate"], input.signedDate),
        ...validateRequiredDate(
            ["providedToConcedentDate"],
            input.providedToConcedentDate,
        ),
        ...validateRequiredDate(["effectiveDate"], input.effectiveDate),
        ...validation.validateRequiredText({
            path: ["contractNumber"],
            value: input.contractNumber,
            maxLength: ConcessionSubcontractingContractNumberMaxLength,
        }),
        ...validation.validateNumber({
            path: ["termInMonths"],
            value: input.termInMonths,
            min: 1,
            max: ConcessionSubcontractingContractTermMaxMonths,
            integer: true,
        }),
        ...validation.validateRequiredText({
            path: ["subcontractorName"],
            value: input.subcontractorName,
            maxLength: ConcessionSubcontractingSubcontractorNameMaxLength,
        }),
        ...validateOptionalText(
            ["subcontractorRegister"],
            input.subcontractorRegister,
            {
                maxLength:
                    ConcessionSubcontractingSubcontractorRegisterMaxLength,
            },
        ),
        ...validateOptionalText(
            ["subcontractorRegistrationNumber"],
            input.subcontractorRegistrationNumber,
            {
                maxLength:
                    ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength,
            },
        ),
        ...validateNomenclatureId(input.subcontractorCountryCode, {
            isRequired: false,
            path: ["subcontractorCountryCode"],
            has: (id) => countries.has(id),
        }),
        ...validateIdList(["activityIds"], input.activityIds),
    ];

    if (!isValidConcessionSubcontractingContractStatus(input.status)) {
        issues.push({
            path: ["status"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    issues.push(...validateDateOrder(input));

    return issues;
}

function validateRequiredDate(
    path: readonly string[],
    value: Date | null,
): readonly ValidationIssue[] {
    if (value === null) {
        return [{ path, messageKeyword: validation.keywords.required }];
    }

    if (Number.isNaN(value.getTime())) {
        return [{ path, messageKeyword: validation.keywords.invalid }];
    }

    return [];
}

function validateOptionalText(
    path: readonly string[],
    value: string | null,
    options: { readonly maxLength: StringType },
): readonly ValidationIssue[] {
    if (value === null) {
        return [];
    }

    return validation.validateRequiredText({
        path: [...path],
        value,
        maxLength: options.maxLength,
    });
}

function validateIdList(
    path: readonly string[],
    values: readonly string[],
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    values.forEach((value, index) => {
        const idIssues = validation.validateUuId({
            path: [...path, index],
            value,
            isRequired: true,
        });
        issues.push(...idIssues);
    });

    return issues;
}

// Duplicated per entity rather than shared, matching this codebase's existing
// convention (e.g. Concession.concessionaireNationality).
function validateNomenclatureId(
    value: string | null | undefined,
    options: {
        readonly isRequired: boolean;
        readonly path: string[];
        readonly has: (id: string) => boolean;
    },
): readonly ValidationIssue[] {
    if (!options.isRequired && value == null) {
        return [];
    }

    if (!value?.trim()) {
        return [
            {
                path: options.path,
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (!options.has(value)) {
        return [
            { path: options.path, messageKeyword: validation.keywords.invalid },
        ];
    }

    return [];
}

function validateDateOrder(
    input: FillConcessionSubcontractingContractInput,
): readonly ValidationIssue[] {
    const { signedDate, providedToConcedentDate, effectiveDate } = input;

    if (
        signedDate === null ||
        providedToConcedentDate === null ||
        Number.isNaN(signedDate.getTime()) ||
        Number.isNaN(providedToConcedentDate.getTime())
    ) {
        return [];
    }

    const issues: ValidationIssue[] = [];

    if (
        formatIsoCalendarDate(providedToConcedentDate) <
        formatIsoCalendarDate(signedDate)
    ) {
        issues.push({
            path: ["providedToConcedentDate"],
            messageKeyword:
                keywords.concessions.errors
                    .subcontractingContractProvidedDateBeforeSignedDate,
        });
    }

    if (
        effectiveDate !== null &&
        !Number.isNaN(effectiveDate.getTime()) &&
        formatIsoCalendarDate(effectiveDate) <
            formatIsoCalendarDate(providedToConcedentDate)
    ) {
        issues.push({
            path: ["effectiveDate"],
            messageKeyword:
                keywords.concessions.errors
                    .subcontractingContractEffectiveDateBeforeProvidedDate,
        });
    }

    return issues;
}
