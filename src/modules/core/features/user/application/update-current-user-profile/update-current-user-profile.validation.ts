import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    emailSchema,
    formStringSchema,
    maxLengthStringSchema,
    optionalPhoneSchema,
    requiredStringSchema,
} from "@/building-blocks/application/validation";
import { cultureTypes } from "@/building-blocks/domain/culture-type";
import {
    firstNameMaxLength,
    lastNameMaxLength,
    workPositionMaxLength,
} from "../../domain/user";

export const updateCurrentUserProfileSchema = z.object({
    email: emailSchema(true),
    culture: z.preprocess(
        (value) => (typeof value === "string" ? value : ""),
        z.enum(cultureTypes, {
            error: str.core.validation.invalid,
        }),
    ),
    firstName: requiredStringSchema.pipe(
        maxLengthStringSchema(firstNameMaxLength),
    ),
    lastName: formStringSchema
        .pipe(maxLengthStringSchema(lastNameMaxLength))
        .transform((v) => v || null),
    middleName: formStringSchema
        .pipe(maxLengthStringSchema(firstNameMaxLength))
        .transform((v) => v || null),
    workPosition: formStringSchema
        .pipe(maxLengthStringSchema(workPositionMaxLength))
        .transform((v) => v || null),
    phone: optionalPhoneSchema,
});

export type UpdateCurrentUserProfileFormInput = z.input<
    typeof updateCurrentUserProfileSchema
>;

export type UpdateCurrentUserProfileInput = z.output<
    typeof updateCurrentUserProfileSchema
>;
