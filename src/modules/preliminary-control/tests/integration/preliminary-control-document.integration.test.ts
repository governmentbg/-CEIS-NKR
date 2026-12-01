import { describe, expect, it } from "vitest";
import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { generatePreliminaryControlDocumentAction } from "../../application/generate-preliminary-control-document/generate-preliminary-control-document.action";
import { savePreliminaryControlDocumentAction } from "../../application/save-preliminary-control-document/save-preliminary-control-document.action";
import {
    createControl,
    generateContent,
    loadToken,
    opinion,
    saveContent,
} from "./preliminary-control-fixtures";
import { preliminaryControlTestingRepository } from "./preliminary-control-testing-repository";

describe("savePreliminaryControlDocumentAction", () => {
    describe("success", () => {
        it("overwrites the draft in place with sanitized content", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const sanitizedContent = "<p>Становище</p>";

            // Act
            const result = await saveContent(
                controlId,
                `${sanitizedContent}<script>alert(1)</script>`,
            );

            // Assert
            expectSuccessResult(result);
            const versions =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(versions).toHaveLength(1);
            expect(versions[0]).toMatchObject({
                versionNumber: 1,
                status: "ACTIVE",
                htmlContent: sanitizedContent,
                documentId: null,
            });
        });

        it("writes nothing when the content is unchanged", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const content = "<p>Без промяна</p>";
            expectSuccessResult(await saveContent(controlId, content));
            const tokenBefore = await loadToken(controlId);

            // Act
            const result = await saveContent(controlId, content);

            // Assert
            expectSuccessResult(result);
            await expect(loadToken(controlId)).resolves.toEqual(tokenBefore);
        });

        it("archives a generated version and saves the change as the next version", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const generatedContent = "<p>Първа версия</p>";
            const changedContent = "<p>Втора версия</p>";
            expectSuccessResult(
                await generateContent(controlId, generatedContent),
            );

            // Act
            const result = await saveContent(controlId, changedContent);

            // Assert
            expectSuccessResult(result);
            const [first, second] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(first).toMatchObject({
                versionNumber: 1,
                status: "ARCHIVED",
                htmlContent: generatedContent,
            });
            expect(first?.documentId).not.toBeNull();
            expect(second).toMatchObject({
                versionNumber: 2,
                status: "ACTIVE",
                htmlContent: changedContent,
                documentId: null,
                generatedAt: null,
            });
        });
    });

    describe("failure", () => {
        it("refuses a save made against a version another save has since changed", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const staleToken = await loadToken(controlId);
            const otherAdministratorsContent = "<p>Записано от друг</p>";
            expectSuccessResult(
                await saveContent(controlId, otherAdministratorsContent),
            );

            // Act
            const result = await savePreliminaryControlDocumentAction({
                controlId,
                type: opinion,
                htmlContent: "<p>Остаряло</p>",
                ...staleToken,
            });

            // Assert
            expectFailureResult(result, { kind: "state" });
            expect(result.error.messageKeyword).toBe(
                str.preliminaryControl.errors.documentChanged,
            );
            const [active] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(active?.htmlContent).toBe(otherAdministratorsContent);
        });

        it("forbids a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const token = await loadToken(controlId);
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                savePreliminaryControlDocumentAction({
                    controlId,
                    type: opinion,
                    htmlContent: "<p>Забранено</p>",
                    ...token,
                }),
            ).rejects.toThrow();
        });
    });
});

describe("generatePreliminaryControlDocumentAction", () => {
    describe("success", () => {
        it("saves the editor's content and freezes the draft with its PDF", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const name = uniqueName("Морски плаж");
            const controlId = await createControl(name);
            const content = "<p>Становище по <strong>проекта</strong></p>";
            const t = await getTranslator();
            const expectedFileName = `${t(str.preliminaryControl.documentTypes.opinion)} - ${name} - ${t(str.preliminaryControl.pdf.fileNameVersion, { number: 1 })}.pdf`;

            // Act
            const result = await generateContent(controlId, content);

            // Assert
            expectSuccessResult(result);
            const [version] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(version).toMatchObject({
                id: result.value.versionId,
                versionNumber: 1,
                status: "ACTIVE",
                htmlContent: content,
            });
            expect(version?.generatedAt).toBeInstanceOf(Date);
            const pdf =
                await preliminaryControlTestingRepository.findPdfDocument(
                    version?.documentId ?? "",
                );
            expect(pdf).toMatchObject({
                name: expectedFileName,
                contentType: "application/pdf",
                scopeId: controlId,
            });
        });

        it("archives a generated version and freezes the changed content as the next version", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            expectSuccessResult(
                await generateContent(controlId, "<p>Първа версия</p>"),
            );
            const changedContent = "<p>Втора версия</p>";

            // Act
            const result = await generateContent(controlId, changedContent);

            // Assert
            expectSuccessResult(result);
            const [first, second] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(first?.status).toBe("ARCHIVED");
            expect(second).toMatchObject({
                id: result.value.versionId,
                versionNumber: 2,
                status: "ACTIVE",
                htmlContent: changedContent,
            });
            expect(second?.documentId).not.toBeNull();
            expect(second?.documentId).not.toBe(first?.documentId);
        });
    });

    describe("failure", () => {
        it("refuses content without visible text and stores no PDF", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();

            // Act
            const result = await generateContent(controlId, "<p></p><p> </p>");

            // Assert
            expectFailureResult(result, { kind: "state" });
            expect(result.error.messageKeyword).toBe(
                str.preliminaryControl.errors.emptyContent,
            );
            const [version] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(version?.documentId).toBeNull();
        });

        it("refuses to regenerate a version whose content is unchanged", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const content = "<p>Генерирано</p>";
            expectSuccessResult(await generateContent(controlId, content));

            // Act
            const result = await generateContent(controlId, content);

            // Assert
            expectFailureResult(result, { kind: "state" });
            expect(result.error.messageKeyword).toBe(
                str.preliminaryControl.errors.alreadyGenerated,
            );
            await expect(
                preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                ),
            ).resolves.toHaveLength(1);
        });

        it("refuses a generation made against a version another save has since changed", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const staleToken = await loadToken(controlId);
            expectSuccessResult(
                await saveContent(controlId, "<p>Записано от друг</p>"),
            );

            // Act
            const result = await generatePreliminaryControlDocumentAction({
                controlId,
                type: opinion,
                htmlContent: "<p>Остаряло</p>",
                ...staleToken,
            });

            // Assert
            expectFailureResult(result, { kind: "state" });
            expect(result.error.messageKeyword).toBe(
                str.preliminaryControl.errors.documentChanged,
            );
            const [version] =
                await preliminaryControlTestingRepository.findVersions(
                    controlId,
                    opinion,
                );
            expect(version?.documentId).toBeNull();
        });

        it("forbids a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const controlId = await createControl();
            const token = await loadToken(controlId);
            await signInAsSeededSystemModerator();

            // Act & Assert
            await expect(
                generatePreliminaryControlDocumentAction({
                    controlId,
                    type: opinion,
                    htmlContent: "<p>Забранено</p>",
                    ...token,
                }),
            ).rejects.toThrow();
        });
    });
});
