import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import type { ConcedentContactDetails } from "../../domain/concedent-contact-details";
import type { ContactDetailsItemInput } from "./contact-details.validation";

// Matches each existing contact-details record to its incoming values by type
// (the `(concedentId, type)` pair is unique) and applies the domain update.
// Returns the first domain failure, or the mutated records on success.
export function applyContactDetailsUpdates(
    existing: readonly ConcedentContactDetails[],
    inputs: readonly ContactDetailsItemInput[],
): Result<ConcedentContactDetails[]> {
    const updated: ConcedentContactDetails[] = [];

    for (const contactDetails of existing) {
        const input = inputs.find((item) => item.type === contactDetails.type);

        if (!input) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: ["contactDetails"],
                        messageKeyword: str.core.validation.required,
                    },
                ],
            });
        }

        const updateResult = contactDetails.update(input);

        if (!updateResult.isSuccess) {
            return updateResult;
        }

        updated.push(contactDetails);
    }

    const existingTypes = new Set(existing.map((item) => item.type));
    const seenInputTypes = new Set<ContactDetailsItemInput["type"]>();

    for (const input of inputs) {
        if (!existingTypes.has(input.type) || seenInputTypes.has(input.type)) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: ["contactDetails"],
                        messageKeyword: str.core.validation.invalid,
                    },
                ],
            });
        }

        seenInputTypes.add(input.type);
    }

    return success(updated);
}
