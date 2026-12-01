import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-detail-initial-data-factory";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const publishedAt = new Date("2024-05-01T10:00:00.000Z");

function get(procedurePublicationId: string) {
    return GET(
        new Request(
            `http://localhost/procedures/publications/${procedurePublicationId}`,
        ),
        { params: Promise.resolve({ procedurePublicationId }) },
    );
}

async function createPublishedNotice(options: {
    readonly withDocument: boolean;
}): Promise<{ readonly procedurePublicationId: string }> {
    await createConcedentOfficer({
        organizationName: uniqueName("PublicationRoute Municipality"),
        concedentName: uniqueName("PublicationRoute Concedent"),
    });
    const { procedureId } = await createPublishedProcedureForOfficer({
        concessionName: uniqueName("PublicationRoute Concession"),
        publicationNumber: uniqueName("121"),
        publishedAt,
    });
    const { procedurePublicationId } =
        await publicProcedureTestingRepository.findConcessionNoticeId(
            procedureId,
        );

    if (options.withDocument) {
        const { documentId } = await createPublicImageDocument({
            scopeId: procedureId,
        });
        await publicProcedureTestingRepository.attachPublicationNoticeDocument(
            procedurePublicationId,
            documentId,
        );
    }

    return { procedurePublicationId };
}

describe("GET /procedures/publications/[procedurePublicationId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a stored notice document", async () => {
            // Arrange
            const { procedurePublicationId } = await createPublishedNotice({
                withDocument: true,
            });
            signOut();

            // Act
            const response = await get(procedurePublicationId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find a publication id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a publication that does not exist", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a published notice whose document has not been generated yet", async () => {
            // Arrange
            const { procedurePublicationId } = await createPublishedNotice({
                withDocument: false,
            });
            signOut();

            // Act / Assert
            await expect(get(procedurePublicationId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });
    });
});
