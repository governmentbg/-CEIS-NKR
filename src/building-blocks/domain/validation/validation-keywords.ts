import { str } from "../../application/localization/keywords";

export const validationKeywords = {
    invalid: str.core.validation.invalid,
    invalidEmail: str.core.validation.invalidEmail,
    invalidNumber: str.core.validation.invalidNumber,
    invalidPhone: str.core.validation.invalidPhone,
    invalidSha256Hash: str.core.validation.invalidSha256Hash,
    invalidEgn: str.core.validation.invalidEgn,
    invalidEik: str.core.validation.invalidEik,
    invalidUuid: str.core.validation.invalidUuid,
    invalidUrl: str.core.validation.invalidUrl,
    duplicate: str.core.validation.duplicate,
    maxCount: str.core.validation.maxCount,
    maxLength: str.core.validation.maxLength,
    maxNumber: str.core.validation.maxNumber,
    minLength: str.core.validation.minLength,
    minNumber: str.core.validation.minNumber,
    required: str.core.validation.required,
} as const;
