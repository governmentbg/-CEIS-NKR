import { createUuid } from "@/building-blocks/domain/ids";
import type {
    ConcessionDocumentType,
    PrismaClient,
    ProcedureDocumentType,
} from "@/generated/prisma/client";

import { concedentOfficer } from "./concedent-officer";

// The suite runs without blob storage, so the publish gates that only an upload
// can satisfy through the UI — signed decisions and required documents — are
// written straight to the database, as the integration fixtures do.

const audit = {
    createdByUserId: concedentOfficer.userId,
    updatedByUserId: concedentOfficer.userId,
};

const requiredProcedureDocumentTypes: readonly ProcedureDocumentType[] = [
    "CONCESSION_DOCUMENTATION",
    "CONCESSION_JUSTIFICATION",
];

const requiredZuchkConcessionDocumentTypes: readonly ConcessionDocumentType[] =
    ["CONTRACT_ORIGINAL"];

async function createDocument(
    prisma: PrismaClient,
    scopeId: string,
    name: string,
): Promise<string> {
    const documentId = createUuid();

    await prisma.document.create({
        data: {
            id: documentId,
            name: `${name}.pdf`,
            cloudName: `${scopeId}/${documentId}.pdf`,
            bucket: "e2e-without-blob-storage",
            contentType: "application/pdf",
            extension: "pdf",
            size: 1024,
            sha256Hash: `${"A".repeat(43)}=`,
            scopeId,
            ...audit,
        },
    });

    return documentId;
}

export async function seedProcedurePublicationGates(
    prisma: PrismaClient,
    procedureId: string,
): Promise<void> {
    await prisma.openingDecision.update({
        where: { procedureId },
        data: {
            status: "SIGNED",
            decisionNumber: "РД-11-2/2026",
            decisionDate: new Date("2026-01-15T00:00:00.000Z"),
        },
    });

    for (const type of requiredProcedureDocumentTypes) {
        const documentId = await createDocument(prisma, procedureId, type);

        await prisma.procedureDocument.create({
            data: {
                id: createUuid(),
                procedureId,
                type,
                description: type,
                ...audit,
                entries: {
                    create: { id: createUuid(), documentId, ...audit },
                },
            },
        });
    }
}

export async function seedZuchkConcessionDocuments(
    prisma: PrismaClient,
    concessionId: string,
): Promise<void> {
    for (const type of requiredZuchkConcessionDocumentTypes) {
        const documentId = await createDocument(prisma, concessionId, type);

        await prisma.concessionDocument.create({
            data: {
                id: createUuid(),
                concessionId,
                type,
                description: type,
                ...audit,
                entries: {
                    create: { id: createUuid(), documentId, ...audit },
                },
            },
        });
    }
}
