import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { concessionAuthorizationService } from "../../concession-authorization-service";
import {
    attachConcessionDocument,
    attachConcessionExecutionInfo,
    attachConcessionPublication,
    createConcessionOfficer,
    createSpecialLawConcession,
} from "./concession-initial-data-factory";

const missingId = "00000000-0000-4000-8000-000000000000";

async function createConcessionForOwnOfficer(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Seaside Municipality"),
        concedentName: uniqueName("Seaside Beaches Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Концесия за морски плаж"),
    });

    return { organizationId, concessionId };
}

async function signInAsForeignOfficer(): Promise<void> {
    await createConcessionOfficer({
        organizationName: uniqueName("Foreign Municipality"),
        concedentName: uniqueName("Foreign Beaches Concedent"),
    });
}

describe("concessionAuthorizationService.canCreateConcession", () => {
    describe("success", () => {
        it("allows an officer creating for their own concedent", async () => {
            // Arrange
            const { organizationId } = await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canCreateConcession(
                    organizationId,
                ),
            ).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("refuses an officer creating for another concedent", async () => {
            // Arrange
            const { organizationId } = await createConcessionForOwnOfficer();
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canCreateConcession(
                    organizationId,
                ),
            ).rejects.toThrow();
        });
    });
});

describe("concessionAuthorizationService.canManageConcession", () => {
    describe("success", () => {
        it("allows an officer of the concession's own concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcession(
                    concessionId,
                ),
            ).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("refuses an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcession(
                    concessionId,
                ),
            ).rejects.toThrow();
        });

        it("ends the request for a concession that does not exist", async () => {
            // Arrange
            await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcession(missingId),
            ).rejects.toThrow();
        });
    });
});

describe("concessionAuthorizationService.canManageConcessionDocument", () => {
    describe("success", () => {
        it("returns the document together with the concession it authorized against", async () => {
            // Arrange
            const { organizationId, concessionId } =
                await createConcessionForOwnOfficer();
            const { concessionDocumentId } = await attachConcessionDocument({
                concessionId,
            });

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionDocument(
                    concessionDocumentId,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.concessionDocument.id).toBe(
                concessionDocumentId,
            );
            expect(result.value.concession.id).toBe(concessionId);
            expect(result.value.concession.concedentOrganizationId).toBe(
                organizationId,
            );
        });
    });

    describe("failure", () => {
        it("refuses an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();
            const { concessionDocumentId } = await attachConcessionDocument({
                concessionId,
            });
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionDocument(
                    concessionDocumentId,
                ),
            ).rejects.toThrow();
        });

        // A document whose concession is missing is unrepresentable: the
        // concessionId foreign key is ON DELETE RESTRICT, so only an unknown id
        // can reach the not-found branch.
        it("ends the request for a document that does not exist", async () => {
            // Arrange
            await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionDocument(
                    missingId,
                ),
            ).rejects.toThrow();
        });
    });
});

describe("concessionAuthorizationService.canManageConcessionPublication", () => {
    describe("success", () => {
        it("returns the publication together with the concession it authorized against", async () => {
            // Arrange
            const { organizationId, concessionId } =
                await createConcessionForOwnOfficer();
            const { concessionPublicationId } =
                await attachConcessionPublication({ concessionId });

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionPublication(
                    concessionPublicationId,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.concessionPublication.id).toBe(
                concessionPublicationId,
            );
            expect(result.value.concession.id).toBe(concessionId);
            expect(result.value.concession.concedentOrganizationId).toBe(
                organizationId,
            );
        });
    });

    describe("failure", () => {
        it("refuses an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();
            const { concessionPublicationId } =
                await attachConcessionPublication({ concessionId });
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionPublication(
                    concessionPublicationId,
                ),
            ).rejects.toThrow();
        });

        it("ends the request for a publication that does not exist", async () => {
            // Arrange
            await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionPublication(
                    missingId,
                ),
            ).rejects.toThrow();
        });
    });
});

describe("concessionAuthorizationService.canManageConcessionExecutionInfo", () => {
    describe("success", () => {
        it("returns the report together with the concession it authorized against", async () => {
            // Arrange
            const { organizationId, concessionId } =
                await createConcessionForOwnOfficer();
            const { executionInfoId } = await attachConcessionExecutionInfo({
                concessionId,
            });

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.executionInfo.id).toBe(executionInfoId);
            expect(result.value.concession.id).toBe(concessionId);
            expect(result.value.concession.concedentOrganizationId).toBe(
                organizationId,
            );
        });

        it("accepts the concession the report belongs to when the caller names it", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();
            const { executionInfoId } = await attachConcessionExecutionInfo({
                concessionId,
            });

            // Act
            const result =
                await concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId, concessionId },
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value.executionInfo.concessionId).toBe(concessionId);
        });
    });

    describe("failure", () => {
        it("refuses an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionForOwnOfficer();
            const { executionInfoId } = await attachConcessionExecutionInfo({
                concessionId,
            });
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId },
                ),
            ).rejects.toThrow();
        });

        // A report nested under another concession's URL addresses nothing,
        // even when the caller may manage both concessions.
        it("ends the request for a report nested under a concession it does not belong to", async () => {
            // Arrange
            const { organizationId, concessionId } =
                await createConcessionForOwnOfficer();
            const { executionInfoId } = await attachConcessionExecutionInfo({
                concessionId,
            });
            const { concessionId: otherConcessionId } =
                await createSpecialLawConcession({
                    concedentOrganizationId: organizationId,
                    concessionName: uniqueName("Друга концесия за морски плаж"),
                });

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId, concessionId: otherConcessionId },
                ),
            ).rejects.toThrow();
        });

        it("ends the request for a report that does not exist", async () => {
            // Arrange
            await createConcessionForOwnOfficer();

            // Act & Assert
            await expect(
                concessionAuthorizationService.canManageConcessionExecutionInfo(
                    { executionInfoId: missingId },
                ),
            ).rejects.toThrow();
        });
    });
});
