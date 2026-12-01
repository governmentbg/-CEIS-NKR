import type { ValidationIssue } from "../result";
import {
    createValidationIssue,
    type ValidationPath,
} from "../validation/validation-issue";
import { validationKeywords } from "../validation/validation-keywords";
import { districts } from "./district";
import { municipalities } from "./municipality";
import { nutsCodes } from "./nuts-code";
import { settlements } from "./settlement";

export type ValidateLocationInput = {
    readonly basePath: ValidationPath;
    readonly districtId: string | null | undefined;
    readonly municipalityId: string | null | undefined;
    readonly settlementId: string | null | undefined;
    readonly nutsCode: string | null | undefined;
};

// Validates that the provided nomenclature references exist and that the
// administrative dependency district -> municipality -> settlement is respected.
// The nuts code is independent and only checked for existence. Required-ness is
// enforced by the caller; an absent value here simply skips its checks.
export function validateLocation({
    basePath,
    districtId,
    municipalityId,
    settlementId,
    nutsCode,
}: ValidateLocationInput): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (districtId && !districts.has(districtId)) {
        issues.push(
            createValidationIssue(
                [...basePath, "districtId"],
                validationKeywords.invalid,
            ),
        );
    }

    if (
        municipalityId &&
        (!municipalities.has(municipalityId) ||
            !districtId ||
            !municipalities.isInDistrict(municipalityId, districtId))
    ) {
        issues.push(
            createValidationIssue(
                [...basePath, "municipalityId"],
                validationKeywords.invalid,
            ),
        );
    }

    if (
        settlementId &&
        (!settlements.has(settlementId) ||
            !municipalityId ||
            !settlements.isInMunicipality(settlementId, municipalityId))
    ) {
        issues.push(
            createValidationIssue(
                [...basePath, "settlementId"],
                validationKeywords.invalid,
            ),
        );
    }

    if (nutsCode && !nutsCodes.has(nutsCode)) {
        issues.push(
            createValidationIssue(
                [...basePath, "nutsCode"],
                validationKeywords.invalid,
            ),
        );
    }

    return issues;
}
