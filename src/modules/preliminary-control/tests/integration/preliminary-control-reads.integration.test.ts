import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { getPreliminaryControlDocumentDownloadUrl } from "../../application/get-preliminary-control-document-download-url/get-preliminary-control-document-download-url";
import { getPreliminaryControlDocumentView } from "../../application/get-preliminary-control-document-view/get-preliminary-control-document-view";
import { getPreliminaryControls } from "../../application/get-preliminary-controls/get-preliminary-controls";
import {
    createControl,
    generateContent,
    opinion,
} from "./preliminary-control-fixtures";
import { preliminaryControlTestingRepository } from "./preliminary-control-testing-repository";

describe("getPreliminaryControls", () => {
    describe("success", () => {
        it("searches names case-insensitively, sorts and pages, and reports generation", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const sharedTerm = uniqueName("Плаж").replace(" ", "-");
            const [firstId, secondId] = [
                await createControl(`${sharedTerm} Б`),
                await createControl(`${sharedTerm} А`),
                await createControl(`${sharedTerm} В`),
            ];
            await createControl(uniqueName("Друг"));
            expectSuccessResult(
                await generateContent(secondId ?? "", "<p>Становище</p>"),
            );

            // Act
            const firstPage = await getPreliminaryControls({
                page: 1,
                pageSize: 2,
                sortBy: "name",
                order: "asc",
                search: sharedTerm.toUpperCase(),
            });

            // Assert
            expect(firstPage.total).toBe(3);
            expect(firstPage.totalPages).toBe(2);
            expect(firstPage.items.map((item) => item.name)).toEqual([
                `${sharedTerm} А`,
                `${sharedTerm} Б`,
            ]);
            const [generated, notGenerated] = firstPage.items;
            expect(generated?.id).toBe(secondId);
            expect(generated?.lastGeneratedAt).toBeInstanceOf(Date);
            expect(generated?.canDelete).toBe(false);
            expect(notGenerated?.id).toBe(firstId);
            expect(notGenerated?.lastGeneratedAt).toBeNull();
            expect(notGenerated?.canDelete).toBe(true);
        });
    });
});

describe("getPreliminaryControlDocumentView", () => {
    describe("success", () => {
        it("returns the active version and the history newest first", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            expectSuccessResult(await generateContent(controlId, "<p>1</p>"));
            const activeContent = "<p>2</p>";
            expectSuccessResult(
                await generateContent(controlId, activeContent),
            );

            // Act
            const view = await getPreliminaryControlDocumentView({
                controlId,
                type: opinion,
            });

            // Assert
            expect(view?.active).toMatchObject({
                htmlContent: activeContent,
                hasPdf: true,
            });
            expect(
                view?.versions.map((version) => [
                    version.versionNumber,
                    version.status,
                ]),
            ).toEqual([
                [2, "ACTIVE"],
                [1, "ARCHIVED"],
            ]);
        });

        it("returns null for a malformed control id", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const view = await getPreliminaryControlDocumentView({
                controlId: "not-a-uuid",
                type: opinion,
            });

            // Assert
            expect(view).toBeNull();
        });
    });
});

describe("getPreliminaryControlDocumentDownloadUrl", () => {
    describe("success", () => {
        it("returns a download URL for a generated version of the control", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const generateResult = await generateContent(
                controlId,
                "<p>Становище</p>",
            );
            expectSuccessResult(generateResult);
            const [version] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );

            // Act
            const result = await getPreliminaryControlDocumentDownloadUrl({
                controlId,
                documentId: generateResult.value.versionId,
            });

            // Assert
            expectSuccessResult(result);
            const pdf =
                await preliminaryControlTestingRepository.findPdfDocument(
                    version?.documentId ?? "",
                );
            expect(result.value.url).toContain(pdf?.cloudName);
        });
    });

    describe("failure", () => {
        it("rejects a generated version addressed under another control", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const ownerControlId = await createControl();
            const otherControlId = await createControl();
            const generateResult = await generateContent(
                ownerControlId,
                "<p>Становище</p>",
            );
            expectSuccessResult(generateResult);

            // Act
            const result = await getPreliminaryControlDocumentDownloadUrl({
                controlId: otherControlId,
                documentId: generateResult.value.versionId,
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });

        it("forbids a system moderator, who does not manage all procedures", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const generateResult = await generateContent(
                controlId,
                "<p>Становище</p>",
            );
            expectSuccessResult(generateResult);
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                getPreliminaryControlDocumentDownloadUrl({
                    controlId,
                    documentId: generateResult.value.versionId,
                }),
            ).rejects.toThrow();
        });

        it("rejects a draft that has no PDF", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const [draft] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );

            // Act
            const result = await getPreliminaryControlDocumentDownloadUrl({
                controlId,
                documentId: draft?.id ?? "",
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });
    });
});
