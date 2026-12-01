import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";
import { validateLocation } from "@/building-blocks/domain/nomenclatures";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    emailRegex,
    phoneRegex,
    postCodeRegex,
    validation,
    websiteUrlMaxLength,
    websiteUrlRegex,
} from "@/building-blocks/domain/validation";
import { ConcedentContactDetailsType } from "./concedent-contact-details-type";

export const ContactDetailsAddressMaxLength = StringType.Text250;
export const ContactDetailsServiceNameMaxLength = StringType.Text250;
export const ContactDetailsNomenclatureCodeMaxLength = StringType.Text10;
export const ContactDetailsPostCodeLength = 4;

export interface UpdateConcedentContactDetailsInput {
    readonly districtId: string;
    readonly municipalityId: string;
    readonly settlementId: string;
    readonly nutsCode: string;
    readonly postCode: string;
    readonly address: string;
    readonly email: string;
    readonly websiteUrl: string;
    readonly phoneNumber: string;
    readonly faxNumber: string | null;
    readonly serviceName: string | null;
}

export interface ConcedentContactDetailsProps extends IAuditedEntity {
    readonly id: string;
    readonly concedentId: string;
    readonly type: ConcedentContactDetailsType;
    readonly districtId: string | null;
    readonly municipalityId: string | null;
    readonly settlementId: string | null;
    readonly nutsCode: string | null;
    readonly postCode: string | null;
    readonly address: string | null;
    readonly email: string | null;
    readonly websiteUrl: string | null;
    readonly phoneNumber: string | null;
    readonly faxNumber: string | null;
    readonly serviceName: string | null;
}

export class ConcedentContactDetails extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concedentId: string;
    private readonly _type: ConcedentContactDetailsType;
    private _districtId: string | null;
    private _municipalityId: string | null;
    private _settlementId: string | null;
    private _nutsCode: string | null;
    private _postCode: string | null;
    private _address: string | null;
    private _email: string | null;
    private _websiteUrl: string | null;
    private _phoneNumber: string | null;
    private _faxNumber: string | null;
    private _serviceName: string | null;

    public constructor(props: ConcedentContactDetailsProps) {
        super(props);
        this._id = props.id;
        this._concedentId = props.concedentId;
        this._type = props.type;
        this._districtId = props.districtId;
        this._municipalityId = props.municipalityId;
        this._settlementId = props.settlementId;
        this._nutsCode = props.nutsCode;
        this._postCode = props.postCode;
        this._address = props.address;
        this._email = props.email;
        this._websiteUrl = props.websiteUrl;
        this._phoneNumber = props.phoneNumber;
        this._faxNumber = props.faxNumber;
        this._serviceName = props.serviceName;
    }

    public get id(): string {
        return this._id;
    }

    public get concedentId(): string {
        return this._concedentId;
    }

    public get type(): ConcedentContactDetailsType {
        return this._type;
    }

    public get districtId(): string | null {
        return this._districtId;
    }

    public get municipalityId(): string | null {
        return this._municipalityId;
    }

    public get settlementId(): string | null {
        return this._settlementId;
    }

    public get nutsCode(): string | null {
        return this._nutsCode;
    }

    public get postCode(): string | null {
        return this._postCode;
    }

    public get address(): string | null {
        return this._address;
    }

    public get email(): string | null {
        return this._email;
    }

    public get websiteUrl(): string | null {
        return this._websiteUrl;
    }

    public get phoneNumber(): string | null {
        return this._phoneNumber;
    }

    public get faxNumber(): string | null {
        return this._faxNumber;
    }

    public get serviceName(): string | null {
        return this._serviceName;
    }

    public update(input: UpdateConcedentContactDetailsInput): Result {
        const districtId = input.districtId.trim();
        const municipalityId = input.municipalityId.trim();
        const settlementId = input.settlementId.trim();
        const nutsCode = input.nutsCode.trim();
        const postCode = input.postCode.trim();
        const address = input.address.trim();
        const email = input.email.trim();
        const websiteUrl = input.websiteUrl.trim();
        const phoneNumber = input.phoneNumber.trim();
        const faxNumber = input.faxNumber?.trim() ?? "";
        const serviceName = input.serviceName?.trim() ?? "";
        const requiresServiceName =
            this._type === ConcedentContactDetailsType.Service;

        const issues = collectValidationIssues(this._type, {
            districtId,
            municipalityId,
            settlementId,
            nutsCode,
            postCode,
            address,
            email,
            websiteUrl,
            phoneNumber,
            faxNumber,
            serviceName,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._districtId = districtId;
        this._municipalityId = municipalityId;
        this._settlementId = settlementId;
        this._nutsCode = nutsCode;
        this._postCode = postCode;
        this._address = address;
        this._email = email;
        this._websiteUrl = websiteUrl;
        this._phoneNumber = phoneNumber;
        this._faxNumber = faxNumber || null;
        this._serviceName = requiresServiceName ? serviceName : null;

        return success();
    }

    public isValid(): boolean {
        return (
            collectValidationIssues(this._type, {
                districtId: this._districtId,
                municipalityId: this._municipalityId,
                settlementId: this._settlementId,
                nutsCode: this._nutsCode,
                postCode: this._postCode,
                address: this._address,
                email: this._email,
                websiteUrl: this._websiteUrl,
                phoneNumber: this._phoneNumber,
                faxNumber: this._faxNumber,
                serviceName: this._serviceName,
            }).length === 0
        );
    }

    public static create(
        concedentId: string,
        type: ConcedentContactDetailsType,
    ): ConcedentContactDetails {
        return new ConcedentContactDetails({
            id: createUuid(),
            concedentId,
            type,
            districtId: null,
            municipalityId: null,
            settlementId: null,
            nutsCode: null,
            postCode: null,
            address: null,
            email: null,
            websiteUrl: null,
            phoneNumber: null,
            faxNumber: null,
            serviceName: null,
        });
    }
}

interface ContactDetailsValidationValues {
    readonly districtId: string | null;
    readonly municipalityId: string | null;
    readonly settlementId: string | null;
    readonly nutsCode: string | null;
    readonly postCode: string | null;
    readonly address: string | null;
    readonly email: string | null;
    readonly websiteUrl: string | null;
    readonly phoneNumber: string | null;
    readonly faxNumber: string | null;
    readonly serviceName: string | null;
}

function collectValidationIssues(
    type: ConcedentContactDetailsType,
    values: ContactDetailsValidationValues,
): ValidationIssue[] {
    const requiresServiceName = type === ConcedentContactDetailsType.Service;

    return [
        ...validation.validateRequiredText({
            path: ["districtId"],
            value: values.districtId,
            maxLength: ContactDetailsNomenclatureCodeMaxLength,
        }),
        ...validation.validateRequiredText({
            path: ["municipalityId"],
            value: values.municipalityId,
            maxLength: ContactDetailsNomenclatureCodeMaxLength,
        }),
        ...validation.validateUuId({
            path: ["settlementId"],
            value: values.settlementId,
            isRequired: true,
        }),
        ...validation.validateRequiredText({
            path: ["nutsCode"],
            value: values.nutsCode,
            maxLength: ContactDetailsNomenclatureCodeMaxLength,
        }),
        ...validation.validateRegex({
            path: ["postCode"],
            value: values.postCode,
            regex: postCodeRegex,
            messageKeyword: validation.keywords.invalid,
            isRequired: true,
        }),
        ...validation.validateRequiredText({
            path: ["address"],
            value: values.address,
            maxLength: ContactDetailsAddressMaxLength,
        }),
        ...validation.validateRegex({
            path: ["email"],
            value: values.email,
            regex: emailRegex,
            messageKeyword: validation.keywords.invalidEmail,
            isRequired: true,
        }),
        ...validation.validateMaxLength({
            path: ["websiteUrl"],
            value: values.websiteUrl,
            maxLength: websiteUrlMaxLength,
        }),
        ...validation.validateRegex({
            path: ["websiteUrl"],
            value: values.websiteUrl,
            regex: websiteUrlRegex,
            messageKeyword: validation.keywords.invalidUrl,
            isRequired: true,
        }),
        ...validation.validateRegex({
            path: ["phoneNumber"],
            value: values.phoneNumber,
            regex: phoneRegex,
            messageKeyword: validation.keywords.invalidPhone,
            isRequired: true,
        }),
        ...validation.validateRegex({
            path: ["faxNumber"],
            value: values.faxNumber,
            regex: phoneRegex,
            messageKeyword: validation.keywords.invalidPhone,
            isRequired: false,
        }),
        ...(requiresServiceName
            ? validation.validateRequiredText({
                  path: ["serviceName"],
                  value: values.serviceName,
                  maxLength: ContactDetailsServiceNameMaxLength,
              })
            : []),
        ...validateLocation({
            basePath: [],
            districtId: values.districtId,
            municipalityId: values.municipalityId,
            settlementId: values.settlementId,
            nutsCode: values.nutsCode,
        }),
    ];
}
