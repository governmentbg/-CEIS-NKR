import { z } from "zod";

import { toCalendarDate } from "../../domain/calendar-date";
import { uuidVersion } from "../../domain/ids";
import { phoneMaxLength, phoneRegex } from "../../domain/validation";
import { authorizationRoleNames } from "../../infrastructure/authorization";
import { str } from "../localization";

export const uuIdSchema = z.uuid({
    version: uuidVersion,
    error: str.core.validation.invalidUuid,
});

// A date-only field stored in a `@db.Date` column: whatever instant the browser
// sends, it is kept as the Bulgarian calendar day it was entered for (see
// `calendar-date.ts`).
export const calendarDateSchema = z.date().transform(toCalendarDate);

export const formStringSchema = z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z.string(),
);

export const checkboxBooleanSchema = z.preprocess(
    (value) => value === "on",
    z.boolean(),
);

export const requiredStringSchema = formStringSchema.pipe(
    z.string().trim().min(1, { error: str.core.validation.required }),
);

export function maxLengthStringSchema(max: number) {
    return z
        .string()
        .max(max, { error: `${str.core.validation.maxLength}|max:${max}` });
}

export const optionalPhoneSchema = formStringSchema
    .pipe(
        z
            .string()
            .trim()
            .max(phoneMaxLength, {
                error: `${str.core.validation.maxLength}|max:${phoneMaxLength}`,
            })
            .refine((v) => v === "" || phoneRegex.test(v), {
                error: str.core.validation.invalidPhone,
            }),
    )
    .transform((v) => v || null);

export const rolesSchema = z
    .array(
        z.preprocess(
            (v) => (typeof v === "string" ? v : ""),
            z.enum(authorizationRoleNames, {
                error: str.core.validation.invalidRole,
            }),
        ),
    )
    .min(1, { error: str.core.validation.roleRequired });

export function emailSchema(required: true): z.ZodType<string>;
export function emailSchema(required: false): z.ZodType<string | null>;
export function emailSchema(
    required: boolean,
): z.ZodType<string> | z.ZodType<string | null> {
    const base = formStringSchema.pipe(
        z
            .string()
            .trim()
            .refine((v) => v === "" || z.email().safeParse(v).success, {
                error: str.core.validation.invalidEmail,
            }),
    );
    return required
        ? base.refine((v) => v !== "", { error: str.core.validation.required })
        : base.transform((v) => v || null);
}
