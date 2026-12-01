import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for concession-publication integration assertions. Like
// the shared test-repository, these run outside any unit-of-work and use
// `prisma` directly (not getDatabaseClient()), reading the committed state a
// Server Action left.
export const concessionPublicationTestingRepository = {
    findStateGazetteById(concessionPublicationId: string) {
        return prisma.concessionPublication.findUnique({
            where: { id: concessionPublicationId },
            select: {
                concessionId: true,
                publicationNumber: true,
                publishedAt: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDate: true,
                stateGazetteIssueDeferredAt: true,
            },
        });
    },
    findAllByConcessionId(concessionId: string) {
        return prisma.concessionPublication.findMany({
            where: { concessionId },
            select: {
                id: true,
                kind: true,
                formKey: true,
                publicationFormId: true,
                correctsPublicationId: true,
            },
        });
    },
    findFormAnswersById(publicationFormId: string) {
        return prisma.publicationForm.findUnique({
            where: { id: publicationFormId },
            select: { answers: true },
        });
    },
    findFormStatusById(publicationFormId: string) {
        return prisma.publicationForm.findUnique({
            where: { id: publicationFormId },
            select: { status: true },
        });
    },
};
