import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    createConcessionOfficer,
    createRegisteredConcession,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { attachConcessionExecutionInfo } from "../../../../../modules/concessions/tests/integration/concession-initial-data-factory";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const openedAt = new Date("2024-05-01T10:00:00.000Z");
const publishedAt = new Date("2026-02-01T10:00:00.000Z");

let sequence = 8000;

function get(executionInfoId: string) {
    return GET(
        new Request(
            `http://localhost/concessions/execution-info/${executionInfoId}`,
        ),
        { params: Promise.resolve({ executionInfoId }) },
    );
}

async function createPublishedReport(options: {
    readonly published?: boolean;
    readonly withDocument: boolean;
}): Promise<{
    readonly executionInfoId: string;
    readonly concessionId: string;
}> {
    sequence += 1;
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("ExecInfoRoute Municipality"),
        concedentName: uniqueName("ExecInfoRoute Concedent"),
    });
    const { concessionId } = await createRegisteredConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("ExecInfoRoute Concession"),
        openedAt,
        sequence,
    });
    const { executionInfoId, publicationFormId } =
        await attachConcessionExecutionInfo({
            concessionId,
            reportingYear: 2025,
            ...(options.published === false
                ? {}
                : { status: PublicationFormStatus.Published, publishedAt }),
        });

    if (options.withDocument) {
        const { documentId } = await createPublicImageDocument({
            scopeId: publicationFormId,
        });
        await prisma.publicationForm.update({
            where: { id: publicationFormId },
            data: { exportedDocumentId: documentId },
        });
    }

    return { executionInfoId, concessionId };
}

describe("GET /concessions/execution-info/[executionInfoId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a stored report document", async () => {
            // Arrange
            const { executionInfoId } = await createPublishedReport({
                withDocument: true,
            });
            signOut();

            // Act
            const response = await get(executionInfoId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
            expect(response.headers.get("cache-control")).toBe("no-store");
        });
    });

    describe("failure", () => {
        it("does not find a report id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a report that does not exist", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a report that is not published", async () => {
            // Arrange
            const { executionInfoId } = await createPublishedReport({
                published: false,
                withDocument: true,
            });
            signOut();

            // Act / Assert
            await expect(get(executionInfoId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a published report whose document has not been generated yet", async () => {
            // Arrange
            const { executionInfoId } = await createPublishedReport({
                withDocument: false,
            });
            signOut();

            // Act / Assert
            await expect(get(executionInfoId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find the report of an amendment working copy", async () => {
            // Arrange
            const { executionInfoId, concessionId } =
                await createPublishedReport({ withDocument: true });
            const { concessionId: originalId } = await createPublishedReport({
                withDocument: false,
            });
            // An amendment carries no procedure of its own: a faithful copy would
            // violate the unique procedureId, which the schema states as a CHECK.
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    amendmentOfConcessionId: originalId,
                    procedureId: null,
                },
            });
            signOut();

            // Act / Assert
            await expect(get(executionInfoId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find the report of a concession that is not public", async () => {
            // Arrange
            const { executionInfoId, concessionId } =
                await createPublishedReport({ withDocument: true });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { status: "DRAFT", terminatedOn: null },
            });
            signOut();

            // Act / Assert
            await expect(get(executionInfoId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });
    });
});
