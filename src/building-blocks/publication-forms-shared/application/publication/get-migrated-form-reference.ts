import "server-only";

import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

// What a Bulgarian corrigendum names as the publication it corrects when that
// publication was migrated from the legacy registry, which minted it no notice
// identifier or number. The reference is never printed or sent to a publisher —
// it marks the form as a corrigendum and records what it corrects — so the
// form's own id stands in rather than a notice number the notice never bore
// (docs/adr/migration/migration-0005-migrated-records-basic-data-enrichment.md).
// Null for a form that was not migrated, whose missing identity is a fault.
export async function getMigratedFormReference(
    publicationFormId: string,
): Promise<string | null> {
    const isMigrated =
        await publicationFormReadOnlyRepository.isMigratedById(
            publicationFormId,
        );

    return isMigrated ? publicationFormId : null;
}
