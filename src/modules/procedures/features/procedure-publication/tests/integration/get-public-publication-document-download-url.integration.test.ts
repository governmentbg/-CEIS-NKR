import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { publicProcedureTestingRepository } from "../../../procedure/tests/integration/public-procedure-testing-repository";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { getPublicPublicationDocumentDownloadUrl } from "../../application/get-public-publication-document-download-url/get-public-publication-document-download-url";

const publishedAt = new Date("2024-05-01T10:00:00.000Z");

async function createPublishedNotice(label: string): Promise<{
    readonly procedureId: string;
    readonly procedurePublicationId: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { procedureId } = await createPublishedProcedureForOfficer({
        concessionName: uniqueName(`${label} Concession`),
        publicationNumber: uniqueName("121"),
        publishedAt,
    });
    const { procedurePublicationId } =
        await publicProcedureTestingRepository.findConcessionNoticeId(
            procedureId,
        );

    return { procedureId, procedurePublicationId };
}

async function attachNoticeDocument(
    procedureId: string,
    procedurePublicationId: string,
): Promise<string> {
    const { documentId } = await createPublicImageDocument({
        scopeId: procedureId,
    });
    await publicProcedureTestingRepository.attachPublicationNoticeDocument(
        procedurePublicationId,
        documentId,
    );

    return documentId;
}

describe("getPublicPublicationDocumentDownloadUrl", () => {
    describe("success", () => {
        it("returns a download url for the stored notice document of a published procedure", async () => {
            // Arrange
            const { procedureId, procedurePublicationId } =
                await createPublishedNotice("PublicationDoc");
            const documentId = await attachNoticeDocument(
                procedureId,
                procedurePublicationId,
            );
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(documentId);
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });
    });

    describe("failure", () => {
        it("returns a not-found result for a published notice whose document has not been generated yet", async () => {
            // Arrange
            const { procedurePublicationId } = await createPublishedNotice(
                "PublicationDoc Pending",
            );
            signOut();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a notice that has not been published", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("PublicationDoc Draft Org"),
                concedentName: uniqueName("PublicationDoc Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("PublicationDoc Draft Concession"),
            });
            const publicationResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(publicationResult);
            const { procedurePublicationId } = publicationResult.value;
            await attachNoticeDocument(procedureId, procedurePublicationId);
            signOut();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        // An amendment cannot create a publication of its own today
        // (`amendmentCannotGoLive`), so the row is written directly: the rule
        // being covered is that a notice hanging off an amendment working copy
        // stays private no matter how it came to exist.
        it("returns a not-found result for a notice of an amendment working copy", async () => {
            // Arrange
            const { procedureId } = await createPublishedNotice(
                "PublicationDoc Amendment",
            );
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { procedurePublicationId } =
                await publicProcedureTestingRepository.createPublishedNoticeForProcedure(
                    amendmentResult.value.amendmentId,
                    publishedAt,
                );
            await attachNoticeDocument(procedureId, procedurePublicationId);
            signOut();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("returns a not-found result for a publication id that does not exist", async () => {
            // Arrange
            signOut();

            // Act
            const result = await getPublicPublicationDocumentDownloadUrl({
                procedurePublicationId: createUuid(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
