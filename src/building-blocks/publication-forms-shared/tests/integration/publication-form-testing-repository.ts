import type { LegacyNoticeCurrency } from "@/generated/prisma/client";
import { prisma } from "../../../infrastructure/database";

// Direct database writes for publication-form integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()).
export const publicationFormTestingRepository = {
    // Only the legacy data migration stores a legacy notice XML, writing the
    // row directly, so specs stamp it here.
    async stampLegacyNotice(
        formId: string,
        data: {
            readonly legacyNoticeXml: string | null;
            readonly legacyNoticeCurrency: LegacyNoticeCurrency | null;
        },
    ) {
        await prisma.publicationForm.update({ where: { id: formId }, data });
    },
    // The legacy migration writes a published notice of the previous registry
    // straight into the table, as the state a run of its scripts leaves behind.
    async stampMigratedPublishedNotice(
        formId: string,
        data: {
            readonly legacyNoticeXml: string;
            readonly legacyNoticeCurrency: LegacyNoticeCurrency;
        },
    ) {
        await prisma.publicationForm.update({
            where: { id: formId },
            data: { ...data, isMigrated: true, status: "published" },
        });
    },
    findById(formId: string) {
        return prisma.publicationForm.findUnique({ where: { id: formId } });
    },
};
