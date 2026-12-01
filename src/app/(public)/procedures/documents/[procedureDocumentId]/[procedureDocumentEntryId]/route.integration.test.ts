import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    createConcedentOfficer,
    createProcedureDocument,
    createProcedureForOfficer,
    ProcedureDocumentType,
    procedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import {
    signInAsSeededSystemModerator,
    signOut,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

function get(procedureDocumentId: string, procedureDocumentEntryId: string) {
    return GET(
        new Request(
            `http://localhost/procedures/documents/${procedureDocumentId}/${procedureDocumentEntryId}`,
        ),
        {
            params: Promise.resolve({
                procedureDocumentId,
                procedureDocumentEntryId,
            }),
        },
    );
}

async function createPublishedProcedureWithDocument(
    options: { readonly isDocumentPublic?: boolean } = {},
) {
    await createConcedentOfficer({
        organizationName: uniqueName("DocRoute Municipality"),
        concedentName: uniqueName("DocRoute Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName("DocRoute Concession"),
    });
    const document = await createProcedureDocument({
        procedureId,
        type: ProcedureDocumentType.ConcessionDocumentation,
        description: uniqueName("Documentation"),
        isDocumentPublic: options.isDocumentPublic,
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);

    return { procedureId, ...document };
}

describe("GET /procedures/documents/[procedureDocumentId]/[procedureDocumentEntryId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for the public version of a published procedure's document", async () => {
            // Arrange
            const { procedureDocumentId, currentEntryId } =
                await createPublishedProcedureWithDocument();
            signOut();

            // Act
            const response = await get(procedureDocumentId, currentEntryId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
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
            const first = await createPublishedProcedureWithDocument();
            const second = await createPublishedProcedureWithDocument();
            signOut();

            // Act / Assert
            await expect(
                get(first.procedureDocumentId, second.currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a private document for an anonymous caller", async () => {
            // Arrange
            const { procedureDocumentId, currentEntryId } =
                await createPublishedProcedureWithDocument({
                    isDocumentPublic: false,
                });
            signOut();

            // Act / Assert
            await expect(
                get(procedureDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a private document even for a signed-in moderator", async () => {
            // Arrange
            const { procedureDocumentId, currentEntryId } =
                await createPublishedProcedureWithDocument({
                    isDocumentPublic: false,
                });
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                get(procedureDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });

        it("does not find a document of a procedure that has not been published", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("DocRoute Draft Municipality"),
                concedentName: uniqueName("DocRoute Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("DocRoute Draft Concession"),
            });
            const { procedureDocumentId, currentEntryId } =
                await createProcedureDocument({
                    procedureId,
                    type: ProcedureDocumentType.ConcessionDocumentation,
                    description: uniqueName("Documentation"),
                });
            signOut();

            // Act / Assert
            await expect(
                get(procedureDocumentId, currentEntryId),
            ).rejects.toMatchObject(notFoundDigest);
        });
    });
});
