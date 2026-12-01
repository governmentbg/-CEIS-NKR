import { validateBulgarianEgn } from "./validate-bulgarian-egn";
import { validateBulgarianEik } from "./validate-bulgarian-eik";
import { validateMaxLength } from "./validate-max-length";
import { validateMinLength } from "./validate-min-length";
import { validateNumber } from "./validate-number";
import { validatePresence } from "./validate-presence";
import { validateRegex } from "./validate-regex";
import { validateRequiredText } from "./validate-required-text";
import { validateSha256Hash } from "./validate-sha256-hash";
import { validateUuId } from "./validate-uuid";
import { validationKeywords } from "./validation-keywords";

export * from "./regex";
export type { ValidateMaxLengthInput } from "./validate-max-length";
export type { ValidatePresenceInput } from "./validate-presence";
export type { ValidateRegexInput } from "./validate-regex";

export const validation = {
    keywords: validationKeywords,
    validateBulgarianEgn,
    validateBulgarianEik,
    validateMaxLength,
    validateMinLength,
    validateNumber,
    validatePresence,
    validateRegex,
    validateRequiredText,
    validateSha256Hash,
    validateUuId,
} as const;
