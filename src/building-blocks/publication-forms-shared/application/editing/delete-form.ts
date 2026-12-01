import "server-only";

import { executeInTransaction } from "../../../infrastructure/database";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";

// Permanently removes a form and its submission attempts. Used when the record
// that owns the form is abandoned (e.g. discarding the amendment a corrigendum
// draft belongs to). There is no cross-module foreign key from the owning record
// to the form, so the owner must delete it explicitly; callers guard against
// removing a form that already reached TED.
export async function deleteForm(publicationFormId: string): Promise<void> {
    await executeInTransaction(async () => {
        await publicationFormSubmissionRepository.deleteAllForForm(
            publicationFormId,
        );
        await publicationFormRepository.delete(publicationFormId);
    });
}
