import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    createConcessionDocument,
    createConcessionOfficer,
    createProcedureBornConcession,
    createRegisteredConcession,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import {
    signInAsSeededSystemModerator,
    signOut,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const openedAt = new Date("2024-05-01T10:00:00.000Z");

let sequence = 7000;

function get(concessionDocumentId: string, concessionDocumentEntryId: string) {
    return GET(
        new Request(
            `http://localhost/concessions/documents/${concessionDocumentId}/${concessionDocumentEntryId}`,
        ),
        {
            params: Promise.resolve({
                concessionDocumentId,
                concessionDocumentEntryId,
            }),
        },
    );
}

async function createOpenConcessionWithDocument(
    options: { readonly isDocumentPublic?: boolean } = {},
) {
    sequence += 1;
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("ConcDocRoute Municipality"),
        concedentName: uniqueName("ConcDocRoute Concedent"),
    });
    const { concessionId } = await createRegisteredConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("ConcDocRoute Concession"),
        openedAt,
        sequence,
    });
    const document = await createConcessionDocument({
        concessionId,
        description: uniqueName("Договор"),
        isDocumentPublic: options.isDocumentPublic,
    });

    return { concessionId, ...document };
}

describe("GET /concessions/documents/[concessionDocumentId]/[concessionDocumentEntryId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for the public version of an open concession's document", async () => {
            // Arrange
            const { concessionDocumentId, currentEntryId } =
                await createOpenConcessionWithDocument();
            signOut();

            // Act
            const response = await get(concessionDocumentId, currentEntryId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
            expect(response.headers.get("cache-control")).toBe("no-store");
        });
    });

    describe("failure", () => {
        it("does not find a document whose id is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid", createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an entry whose id is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid(), "not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an entry that does not exist", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid(), createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find an entry that belongs to a different document", async () => {
            // Arrange
            const first = await createOpenConcessionWithDocument();
            const second = await createOpenConcessionWithDocument();
            signOut();

            // Act / Assert
            await expect(
                get(first.concessionDocumentId, second.currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a private document for an anonymous caller", async () => {
            // Arrange
            const { concessionDocumentId, currentEntryId } =
                await createOpenConcessionWithDocument({
                    isDocumentPublic: false,
                });
            signOut();

            // Act / Assert
            await expect(
                get(concessionDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a private document even for a signed-in moderator", async () => {
            // Arrange
            const { concessionDocumentId, currentEntryId } =
                await createOpenConcessionWithDocument({
                    isDocumentPublic: false,
                });
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                get(concessionDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a document of a concession that has not been opened", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("ConcDocRoute Draft Municipality"),
                concedentName: uniqueName("ConcDocRoute Draft Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("ConcDocRoute Draft Concession"),
                isAboveEuropeanThreshold: false,
            });
            const { concessionDocumentId, currentEntryId } =
                await createConcessionDocument({
                    concessionId,
                    description: uniqueName("Договор"),
                });
            signOut();

            // Act / Assert
            await expect(
                get(concessionDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a document of a concession whose Lot ID has not been minted", async () => {
            // Arrange
            const { concessionId, concessionDocumentId, currentEntryId } =
                await createOpenConcessionWithDocument();
            await prisma.concession.update({
                where: { id: concessionId },
                data: { publicationNumber: null },
            });
            signOut();

            // Act / Assert
            await expect(
                get(concessionDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });
    });
});
