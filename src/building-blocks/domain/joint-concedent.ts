import type { ValidationIssue } from "./result";
import { StringType } from "./string-type";
import { validation } from "./validation";

export interface JointConcedent {
    readonly organizationId: string;
    readonly concedentName: string;
}

export function validateConcedentName(
    value: string,
    { isRequired }: { readonly isRequired: boolean },
): readonly ValidationIssue[] {
    const path = ["concedentName"];

    return isRequired
        ? validation.validateRequiredText({
              path,
              value,
              maxLength: StringType.Text100,
          })
        : validation.validateMaxLength({
              path,
              value,
              maxLength: StringType.Text100,
          });
}

// The partners are fixed when the record is created (ADR 0006), so an edit
// restates each existing partner's name exactly once and can neither add nor
// drop one.
export function validateJointConcedentNames(
    existing: readonly JointConcedent[],
    names: readonly JointConcedent[],
    { isRequired }: { readonly isRequired: boolean },
): readonly ValidationIssue[] {
    const existingIds = new Set(existing.map((row) => row.organizationId));
    const namedIds = new Set(names.map((row) => row.organizationId));
    const isSamePartnerSet =
        names.length === existing.length &&
        namedIds.size === existingIds.size &&
        [...namedIds].every((id) => existingIds.has(id));
    if (!isSamePartnerSet) {
        return [
            {
                path: ["jointConcedentNames"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return names.flatMap((row, index) => {
        const path = ["jointConcedentNames", String(index), "concedentName"];

        return isRequired
            ? validation.validateRequiredText({
                  path,
                  value: row.concedentName,
                  maxLength: StringType.Text100,
              })
            : validation.validateMaxLength({
                  path,
                  value: row.concedentName,
                  maxLength: StringType.Text100,
              });
    });
}

export function renameJointConcedents(
    existing: readonly JointConcedent[],
    names: readonly JointConcedent[],
): JointConcedent[] {
    const nameByOrganizationId = new Map(
        names.map((row) => [row.organizationId, row.concedentName.trim()]),
    );

    return existing.map((row) => ({
        organizationId: row.organizationId,
        concedentName:
            nameByOrganizationId.get(row.organizationId) ?? row.concedentName,
    }));
}

export function copyJointConcedents(
    rows: readonly JointConcedent[],
): JointConcedent[] {
    return rows.map((row) => ({ ...row }));
}
