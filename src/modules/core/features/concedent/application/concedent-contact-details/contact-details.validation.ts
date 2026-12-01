import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    emailSchema,
    formStringSchema,
    maxLengthStringSchema,
    optionalPhoneSchema,
    requiredStringSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";
import {
    phoneMaxLength,
    phoneRegex,
    postCodeRegex,
    websiteUrlMaxLength,
    websiteUrlRegex,
} from "@/building-blocks/domain/validation";
import {
    ContactDetailsAddressMaxLength,
    ContactDetailsServiceNameMaxLength,
} from "../../domain/concedent-contact-details";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";

const requiredPhoneSchema = requiredStringSchema.pipe(
    z
        .string()
        .max(phoneMaxLength, {
            error: `${str.core.validation.maxLength}|max:${phoneMaxLength}`,
        })
        .refine((value) => phoneRegex.test(value), {
            error: str.core.validation.invalidPhone,
        }),
);

export const contactDetailsItemSchema = z.object({
    type: z.preprocess(
        (value) => (typeof value === "string" ? value : ""),
        z.enum(ConcedentContactDetailsType, {
            error: str.core.validation.invalid,
        }),
    ),
    districtId: requiredStringSchema,
    municipalityId: requiredStringSchema,
    settlementId: requiredStringSchema.pipe(uuIdSchema),
    nutsCode: requiredStringSchema,
    postCode: requiredStringSchema.pipe(
        z.string().regex(postCodeRegex, {
            error: str.core.validation.invalid,
        }),
    ),
    address: requiredStringSchema.pipe(
        maxLengthStringSchema(ContactDetailsAddressMaxLength),
    ),
    email: emailSchema(true),
    websiteUrl: requiredStringSchema
        .pipe(maxLengthStringSchema(websiteUrlMaxLength))
        .pipe(
            z.string().regex(websiteUrlRegex, {
                error: str.core.validation.invalidUrl,
            }),
        ),
    phoneNumber: requiredPhoneSchema,
    faxNumber: optionalPhoneSchema,
    serviceName: formStringSchema
        .pipe(
            z
                .string()
                .trim()
                .max(ContactDetailsServiceNameMaxLength, {
                    error: `${str.core.validation.maxLength}|max:${ContactDetailsServiceNameMaxLength}`,
                }),
        )
        .transform((value) => value || null),
});

export const contactDetailsCollectionSchema = z.array(contactDetailsItemSchema);

export type ContactDetailsItemInput = z.output<typeof contactDetailsItemSchema>;
