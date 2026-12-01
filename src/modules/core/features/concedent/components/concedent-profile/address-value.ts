import { str } from "@/building-blocks/application/localization-client";
import type {
    ResultError,
    ValidationIssue,
} from "@/building-blocks/domain/result";
import type { ContactDetailsItemInput } from "../../application/concedent-contact-details/contact-details.validation";
import type { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import type { ConcedentContactDetailsReadModel } from "../../infrastructure/models/concedent-read-models";

// One contact-details section, mirroring `contactDetailsItemSchema` minus the
// `type` discriminator (the form attaches that on submit). All values are flat
// ids/strings so the form can hand them straight to the server action.
export type AddressValue = {
    districtId: string;
    municipalityId: string;
    settlementId: string;
    nutsCode: string;
    postCode: string;
    address: string;
    email: string;
    websiteUrl: string;
    phoneNumber: string;
    faxNumber: string;
    serviceName: string;
};

export const emptyAddressValue: AddressValue = {
    districtId: "",
    municipalityId: "",
    settlementId: "",
    nutsCode: "",
    postCode: "",
    address: "",
    email: "",
    websiteUrl: "",
    phoneNumber: "",
    faxNumber: "",
    serviceName: "",
};

// Seeds the editable form state from a loaded contact-details read model,
// mapping nulls to the empty strings the form inputs expect.
export function toAddressValue(
    contact: ConcedentContactDetailsReadModel | null,
): AddressValue {
    if (!contact) {
        return { ...emptyAddressValue };
    }

    return {
        districtId: contact.districtId ?? "",
        municipalityId: contact.municipalityId ?? "",
        settlementId: contact.settlementId ?? "",
        nutsCode: contact.nutsCode ?? "",
        postCode: contact.postCode ?? "",
        address: contact.address ?? "",
        email: contact.email ?? "",
        websiteUrl: contact.websiteUrl ?? "",
        phoneNumber: contact.phoneNumber ?? "",
        faxNumber: contact.faxNumber ?? "",
        serviceName: contact.serviceName ?? "",
    };
}

// Fields the server requires for every section (faxNumber is optional, and
// serviceName is required only for the service section — handled below).
const requiredAddressFields = [
    "districtId",
    "municipalityId",
    "settlementId",
    "nutsCode",
    "postCode",
    "address",
    "email",
    "websiteUrl",
    "phoneNumber",
] as const satisfies ReadonlyArray<keyof AddressValue>;

// Client-side required-field check mirroring the server's required rules, so an
// empty submit surfaces per-field errors immediately. Issue paths are the
// `${prefix}.${field}` form-field names, which the inputs match against to show
// inline errors. Format validation (email/url/phone/etc.) stays on the server.
export function getMissingRequiredAddressIssues(
    prefix: string,
    value: AddressValue,
    requireServiceName: boolean,
): ValidationIssue[] {
    const fields: Array<keyof AddressValue> = [...requiredAddressFields];
    if (requireServiceName) {
        fields.push("serviceName");
    }

    return fields
        .filter((field) => value[field].trim() === "")
        .map((field) => ({
            path: [`${prefix}.${field}`],
            messageKeyword: str.core.validation.required,
        }));
}

// The contact-details array is always submitted in this order, so a server
// issue path of `contactDetails.<index>.<field>` maps to this section prefix.
const contactDetailsPrefixesByIndex = ["concedent", "service"] as const;

// Server validation issues for the contact-details collection arrive with array
// paths (`contactDetails.0.email`), but the inputs match against the flat
// `${prefix}.${field}` form-field names. This rewrites those paths so the inline
// field errors light up; non-matching paths (the core name fields) pass through.
export function remapContactDetailsIssuePaths(error: ResultError): ResultError {
    if (!error.issues) {
        return error;
    }

    return {
        ...error,
        issues: error.issues.map((issue) => {
            const [head, index, field] = issue.path;

            if (
                head !== "contactDetails" ||
                typeof index !== "number" ||
                typeof field !== "string"
            ) {
                return issue;
            }

            const prefix = contactDetailsPrefixesByIndex[index];
            if (!prefix) {
                return issue;
            }

            return { ...issue, path: [`${prefix}.${field}`] };
        }),
    };
}

// Builds the server-action contact-details item for a section. Empty optional
// fields collapse to null so the schema/domain treat them as absent.
export function toContactItem(
    type: ConcedentContactDetailsType,
    value: AddressValue,
): ContactDetailsItemInput {
    return {
        type,
        districtId: value.districtId,
        municipalityId: value.municipalityId,
        settlementId: value.settlementId,
        nutsCode: value.nutsCode,
        postCode: value.postCode,
        address: value.address,
        email: value.email,
        websiteUrl: value.websiteUrl,
        phoneNumber: value.phoneNumber,
        faxNumber: value.faxNumber || null,
        serviceName: value.serviceName || null,
    };
}
