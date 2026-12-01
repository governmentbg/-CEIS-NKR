import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsUser } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createProcedureDocumentAction,
    ProcedureDocumentType,
} from "../../../procedure-documents";
import { procedureDocumentTestingRepository } from "../../../procedure-documents/tests/integration/procedure-document-testing-repository";
import { createProcedurePublicationAction } from "../../../procedure-publication";
import type {
    ProcedureListQuery,
    ProcedureSortColumn,
} from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

function buildQuery(
    organizationId: string,
    overrides: Partial<
        Omit<ProcedureListQuery, "concedentOrganizationId">
    > = {},
): ProcedureListQuery {
    const base: ListQueryParams<ProcedureSortColumn> = {
        page: 1,
        pageSize: 20,
        order: "asc",
    };

    return { ...base, ...overrides, concedentOrganizationId: organizationId };
}

// Four procedures of one concedent, of which only the open migrated one whose
// basic data is not yet enriched awaits enrichment.
async function createProceduresAroundEnrichment() {
    const context = await createConcedentOfficer({
        organizationName: uniqueName("Enrichment List Municipality"),
        concedentName: uniqueName("Enrichment List Concedent"),
    });
    const createOpen = async (name: string) => {
        const { procedureId } = await createProcedureForOfficer({
            concessionName: uniqueName(name),
        });
        await procedureTestingRepository.markOpenForSubmission(procedureId);

        return procedureId;
    };
    const awaitingId = await createOpen("Awaiting Enrichment Concession");
    await procedureTestingRepository.stampMigrated(awaitingId);
    const enrichedId = await createOpen("Enriched Concession");
    await procedureTestingRepository.stampMigrated(enrichedId);
    await procedureTestingRepository.stampBasicDataEnriched(enrichedId);
    await createOpen("Native Open Concession");
    const { procedureId: migratedDraftId } = await createProcedureForOfficer({
        concessionName: uniqueName("Migrated Draft Concession"),
    });
    await procedureTestingRepository.stampMigrated(migratedDraftId);

    return { organizationId: context.organizationId, awaitingId };
}

describe("procedureReadOnlyRepository.countAwaitingEnrichment", () => {
    describe("success", () => {
        it("counts only the open migrated procedures not yet enriched", async () => {
            // Arrange
            const { organizationId } = await createProceduresAroundEnrichment();

            // Act
            const count =
                await procedureReadOnlyRepository.countAwaitingEnrichment(
                    organizationId,
                );

            // Assert
            expect(count).toBe(1);
        });
    });
});

describe("procedureReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("narrows the page to the procedures awaiting enrichment", async () => {
            // Arrange
            const { organizationId, awaitingId } =
                await createProceduresAroundEnrichment();

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(organizationId, { isAwaitingEnrichment: true }),
            );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([awaitingId]);
            expect(result.total).toBe(1);
        });

        it("flags only the open migrated procedure not yet enriched as awaiting enrichment", async () => {
            // Arrange
            const { organizationId, awaitingId } =
                await createProceduresAroundEnrichment();

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(organizationId),
            );

            // Assert
            expect(result.items).toHaveLength(4);
            expect(
                result.items
                    .filter((item) => item.isAwaitingEnrichment)
                    .map((item) => item.id),
            ).toEqual([awaitingId]);
        });

        it("returns only the procedures of the requested concedent organization", async () => {
            // Arrange
            const ownConcessionName = uniqueName(
                "Harbour Expansion Concession",
            );
            const owner = await createConcedentOfficer({
                organizationName: "ProcReadList Harbour Municipality",
                concedentName: "ProcReadList Harbour Roads Concedent",
            });
            await createProcedureForOfficer({
                concessionName: ownConcessionName,
            });
            // Switches the signed-in officer to the other organization.
            await createConcedentOfficer({
                organizationName: "ProcReadList Foreign Municipality",
                concedentName: "ProcReadList Foreign Roads Concedent",
            });
            await createProcedureForOfficer({
                concessionName: "Foreign Bypass Concession",
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(owner.organizationId),
            );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items.map((item) => item.concessionName)).toEqual([
                ownConcessionName,
            ]);
        });

        it("matches the search term against the concession name case-insensitively", async () => {
            // Arrange
            const matchingName = "Riverside Bridge Concession";
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Riverside Municipality",
                concedentName: "ProcReadList Riverside Roads Concedent",
            });
            await createProcedureForOfficer({ concessionName: matchingName });
            await createProcedureForOfficer({
                concessionName: "Mountain Tunnel Concession",
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, { search: "riverside" }),
            );

            // Assert
            expect(result.items.map((item) => item.concessionName)).toEqual([
                matchingName,
            ]);
        });

        it("matches the search term against the registry file's publication number case-insensitively", async () => {
            // Arrange
            const publicationNumber = uniqueName("ProcReadList Search PN");
            const searchTerm = publicationNumber.toLowerCase();
            const context = await createConcedentOfficer({
                organizationName: uniqueName("ProcReadList PN Municipality"),
                concedentName: uniqueName("ProcReadList PN Roads Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Numbered Harbour Concession"),
            });
            await procedureTestingRepository.markOpenForSubmission(
                procedureId,
                publicationNumber,
            );
            const { procedureId: otherOpenId } =
                await createProcedureForOfficer({
                    concessionName: uniqueName("Other Numbered Concession"),
                });
            await procedureTestingRepository.markOpenForSubmission(otherOpenId);
            await createProcedureForOfficer({
                concessionName: uniqueName("Unnumbered Draft Concession"),
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, { search: searchTerm }),
            );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([procedureId]);
            expect(result.items[0]?.publicationNumber).toBe(publicationNumber);
        });

        it("exposes the EU threshold flag of each procedure", async () => {
            // Arrange
            const aboveName = "Above Threshold Concession";
            const belowName = "Below Threshold Concession";
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Threshold Municipality",
                concedentName: "ProcReadList Threshold Roads Concedent",
            });
            await createProcedureForOfficer({
                concessionName: aboveName,
                isAboveEuropeanThreshold: true,
            });
            await createProcedureForOfficer({
                concessionName: belowName,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, {
                    sortBy: "concessionName",
                    order: "asc",
                }),
            );

            // Assert
            expect(
                result.items.map((item) => ({
                    concessionName: item.concessionName,
                    isAboveEuropeanThreshold: item.isAboveEuropeanThreshold,
                })),
            ).toEqual([
                { concessionName: aboveName, isAboveEuropeanThreshold: true },
                { concessionName: belowName, isAboveEuropeanThreshold: false },
            ]);
        });

        it("exposes whether each procedure was migrated", async () => {
            // Arrange
            const migratedName = "Migrated Procedure Concession";
            const nativeName = "Native Procedure Concession";
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Migrated Municipality",
                concedentName: "ProcReadList Migrated Roads Concedent",
            });
            const { procedureId: migratedProcedureId } =
                await createProcedureForOfficer({
                    concessionName: migratedName,
                });
            await createProcedureForOfficer({ concessionName: nativeName });
            await procedureTestingRepository.stampMigrated(migratedProcedureId);

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, {
                    sortBy: "concessionName",
                    order: "asc",
                }),
            );

            // Assert
            expect(
                result.items.map((item) => ({
                    concessionName: item.concessionName,
                    isMigrated: item.isMigrated,
                })),
            ).toEqual([
                { concessionName: migratedName, isMigrated: true },
                { concessionName: nativeName, isMigrated: false },
            ]);
        });

        it("sorts by concession name in descending order", async () => {
            // Arrange
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Summit Municipality",
                concedentName: "ProcReadList Summit Roads Concedent",
            });
            await createProcedureForOfficer({
                concessionName: "Alpha Bridge Concession",
            });
            await createProcedureForOfficer({
                concessionName: "Bravo Bridge Concession",
            });
            await createProcedureForOfficer({
                concessionName: "Charlie Bridge Concession",
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, {
                    sortBy: "concessionName",
                    order: "desc",
                }),
            );

            // Assert
            expect(result.items.map((item) => item.concessionName)).toEqual([
                "Charlie Bridge Concession",
                "Bravo Bridge Concession",
                "Alpha Bridge Concession",
            ]);
        });

        it("returns the requested page sorted by concession name with pagination metadata", async () => {
            // Arrange
            const pageSize = 2;
            const totalProcedures = 5;
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Prairie Municipality",
                concedentName: "ProcReadList Prairie Roads Concedent",
            });
            for (let index = 0; index < totalProcedures; index++) {
                await createProcedureForOfficer({
                    concessionName: `Prairie Concession ${index}`,
                });
            }

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId, {
                    page: 2,
                    pageSize,
                    sortBy: "concessionName",
                    order: "asc",
                }),
            );

            // Assert
            expect(result.total).toBe(totalProcedures);
            expect(result.page).toBe(2);
            expect(result.pageSize).toBe(pageSize);
            expect(result.totalPages).toBe(3);
            expect(result.items.map((item) => item.concessionName)).toEqual([
                "Prairie Concession 2",
                "Prairie Concession 3",
            ]);
        });

        it("returns an empty page when the organization has no procedures", async () => {
            // Arrange
            const context = await createConcedentOfficer({
                organizationName: "ProcReadList Empty Municipality",
                concedentName: "ProcReadList Empty Roads Concedent",
            });

            // Act
            const result = await procedureReadOnlyRepository.findAll(
                buildQuery(context.organizationId),
            );

            // Assert
            expect(result.total).toBe(0);
            expect(result.items).toEqual([]);
            expect(result.totalPages).toBe(1);
        });
    });
});

describe("procedureReadOnlyRepository.findPubliclyVisible", () => {
    describe("success", () => {
        it("excludes a state-kind match for a procedure whose primary concedent is state-typed but conducts it jointly, while a joint-kind match includes it", async () => {
            // Arrange
            const concessionName = uniqueName(
                "ProcReadPublic Joint Concession",
            );
            const publicationNumber = uniqueName("ProcReadPublic Joint PN");
            const noticePublishedFrom = new Date("2024-07-01T00:00:00.000Z");
            const noticePublishedBefore = new Date("2024-07-02T00:00:00.000Z");
            const publishedAt = new Date("2024-07-01T12:00:00.000Z");
            const stateOfficer = await createConcedentOfficer({
                organizationName: uniqueName("ProcReadPublic State Ministry"),
                concedentName: uniqueName("ProcReadPublic State Concedent"),
                concedentType: ConcedentType.State,
            });
            const jointConcedent = await createConcedent({
                organizationName: uniqueName(
                    "ProcReadPublic Joint Municipality",
                ),
                concedentName: uniqueName("ProcReadPublic Joint Concedent"),
            });
            await signInAsUser(stateOfficer.userId);
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber,
                publishedAt,
                jointConcedentOrganizationIds: [jointConcedent.organizationId],
            });

            // Act
            const stateKindResult =
                await procedureReadOnlyRepository.findPubliclyVisible({
                    concessionName,
                    concessionKinds: ["state"],
                    concessionKindMatchOrganizationIds: [
                        stateOfficer.organizationId,
                    ],
                    noticePublishedFrom,
                    noticePublishedBefore,
                });
            const jointKindResult =
                await procedureReadOnlyRepository.findPubliclyVisible({
                    concessionName,
                    concessionKinds: ["joint"],
                    noticePublishedFrom,
                    noticePublishedBefore,
                });

            // Assert
            expect(stateKindResult).toEqual([]);
            expect(jointKindResult).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        it("includes a notice published exactly at the window start, excluding ones at the window end, before, and after", async () => {
            // Arrange
            const noticePublishedFrom = new Date("2024-08-01T00:00:00.000Z");
            const noticePublishedBefore = new Date("2024-08-02T00:00:00.000Z");
            const testBase = uniqueName("ProcReadPublic Window");
            const atStartName = `${testBase} At Start`;
            const atStartPublicationNumber = uniqueName(
                "ProcReadPublic Window PN",
            );
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadPublic Window Municipality",
                ),
                concedentName: uniqueName("ProcReadPublic Window Concedent"),
            });
            const { procedureId: atStartId } =
                await createPublishedProcedureForOfficer({
                    concessionName: atStartName,
                    publicationNumber: atStartPublicationNumber,
                    publishedAt: noticePublishedFrom,
                });
            await createPublishedProcedureForOfficer({
                concessionName: `${testBase} At End`,
                publicationNumber: uniqueName("ProcReadPublic Window PN"),
                publishedAt: noticePublishedBefore,
            });
            await createPublishedProcedureForOfficer({
                concessionName: `${testBase} Before Window`,
                publicationNumber: uniqueName("ProcReadPublic Window PN"),
                publishedAt: new Date("2024-07-31T23:59:59.999Z"),
            });
            await createPublishedProcedureForOfficer({
                concessionName: `${testBase} After Window`,
                publicationNumber: uniqueName("ProcReadPublic Window PN"),
                publishedAt: new Date("2024-08-02T00:00:00.001Z"),
            });

            // Act
            const result =
                await procedureReadOnlyRepository.findPubliclyVisible({
                    concessionName: testBase,
                    noticePublishedFrom,
                    noticePublishedBefore,
                });

            // Assert
            expect(result).toEqual([
                {
                    id: atStartId,
                    concessionName: atStartName,
                    publicationNumber: atStartPublicationNumber,
                },
            ]);
        });

        it("excludes a draft procedure whose concession notice was published inside the window", async () => {
            // Arrange
            const concessionName = uniqueName(
                "ProcReadPublic Draft Concession",
            );
            const noticePublishedFrom = new Date("2024-09-01T00:00:00.000Z");
            const noticePublishedBefore = new Date("2024-09-02T00:00:00.000Z");
            const publishedAt = new Date("2024-09-01T12:00:00.000Z");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadPublic Draft Municipality",
                ),
                concedentName: uniqueName("ProcReadPublic Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName,
            });
            const publicationResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(publicationResult);
            await procedureTestingRepository.markPublicationPublished(
                publicationResult.value.procedurePublicationId,
                publishedAt,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findPubliclyVisible({
                    concessionName,
                    noticePublishedFrom,
                    noticePublishedBefore,
                });

            // Assert
            expect(result).toEqual([]);
        });
    });
});

// Builds a procedure together with one procedure document (and its initial
// entry) and one publication, published and open for submission so the
// fixture is actually publicly visible, all through the real Server Actions,
// so findChangedPubliclyVisible specs can independently backdate/forward
// exactly the one relation each case covers.
async function createProcedureWithTrackedRelations(
    concessionName: string,
): Promise<{
    readonly procedureId: string;
    readonly procedureDocumentId: string;
    readonly procedureDocumentEntryId: string;
    readonly procedurePublicationId: string;
    readonly publicationNumber: string;
}> {
    await createConcedentOfficer({
        organizationName: uniqueName("ProcReadChanged Municipality"),
        concedentName: uniqueName("ProcReadChanged Concedent"),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName,
    });

    const { documentId } = await createPublicImageDocument({
        scopeId: procedureId,
    });
    const documentResult = await createProcedureDocumentAction({
        procedureId,
        documentId,
        type: ProcedureDocumentType.Other,
        description: uniqueName("ProcReadChanged Document"),
    });
    expectSuccessResult(documentResult);
    const procedureDocumentId = documentResult.value.procedureDocumentId;

    const [entry] =
        await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
            procedureDocumentId,
        );
    if (!entry) {
        throw new Error(
            `Expected procedure document ${procedureDocumentId} to have an entry.`,
        );
    }

    const publicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(publicationResult);
    const procedurePublicationId =
        publicationResult.value.procedurePublicationId;
    const publicationNumber = uniqueName("ProcReadChanged PN");

    await procedureTestingRepository.markPublicationPublished(
        procedurePublicationId,
        new Date("2020-01-01T00:00:00.000Z"),
    );
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        publicationNumber,
    );

    return {
        procedureId,
        procedureDocumentId,
        procedureDocumentEntryId: entry.id,
        procedurePublicationId,
        publicationNumber,
    };
}

async function findBatchIdOrThrow(procedureId: string): Promise<string> {
    const procedure = await procedureTestingRepository.findById(procedureId);
    if (!procedure?.batchId) {
        throw new Error(
            `Expected procedure ${procedureId} to be in a registry file.`,
        );
    }

    return procedure.batchId;
}

describe("procedureReadOnlyRepository.findChangedPubliclyVisible", () => {
    describe("success", () => {
        it("returns an empty array immediately for an empty procedureIds list", async () => {
            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [],
                    new Date("2024-01-01T00:00:00.000Z"),
                    new Date("2024-01-02T00:00:00.000Z"),
                );

            // Assert
            expect(result).toEqual([]);
        });

        it("includes a procedure whose own row changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Procedure");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId, publicationNumber } =
                await createProcedureWithTrackedRelations(concessionName);
            await procedureTestingRepository.setUpdatedAt(
                procedureId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        it("includes a procedure whose procedure document changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Document");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId, procedureDocumentId, publicationNumber } =
                await createProcedureWithTrackedRelations(concessionName);
            await procedureDocumentTestingRepository.setUpdatedAt(
                procedureDocumentId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        it("includes a procedure whose procedure document entry changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Entry");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId, procedureDocumentEntryId, publicationNumber } =
                await createProcedureWithTrackedRelations(concessionName);
            await procedureDocumentTestingRepository.setEntryUpdatedAt(
                procedureDocumentEntryId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        it("includes a procedure whose publication changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Publication");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId, procedurePublicationId, publicationNumber } =
                await createProcedureWithTrackedRelations(concessionName);
            await procedureTestingRepository.setPublicationUpdatedAt(
                procedurePublicationId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        it("includes a procedure whose registry file was closed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Batch Closed");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId, publicationNumber } =
                await createProcedureWithTrackedRelations(concessionName);
            const batchId = await findBatchIdOrThrow(procedureId);
            const { documentId } = await createPublicImageDocument({
                scopeId: batchId,
            });
            await procedureTestingRepository.markBatchClosed(
                batchId,
                documentId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([
                { id: procedureId, concessionName, publicationNumber },
            ]);
        });

        // Attaching or replacing the closing document touches the file's row but
        // changes nothing the public can see.
        it("excludes a procedure whose registry file row changed without being closed", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Batch Touched");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            const { procedureId } =
                await createProcedureWithTrackedRelations(concessionName);
            const batchId = await findBatchIdOrThrow(procedureId);
            await procedureTestingRepository.setBatchUpdatedAt(
                batchId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([]);
        });

        it("excludes a draft procedure whose row changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Draft");
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const insideWindow = new Date("2024-10-01T12:00:00.000Z");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadChanged Draft Municipality",
                ),
                concedentName: uniqueName("ProcReadChanged Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName,
            });
            await procedureTestingRepository.setUpdatedAt(
                procedureId,
                insideWindow,
            );

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([]);
        });

        it("excludes a procedure when nothing on it, its documents, entries, or publications changed in the window", async () => {
            // Arrange
            const concessionName = uniqueName("ProcReadChanged Untouched");
            // The fixture's real timestamps land at the current time, safely
            // outside this fixed past window, so this case needs no backdating
            // to be a genuine "no relation changed" baseline.
            const updatedFrom = new Date("2024-10-01T00:00:00.000Z");
            const updatedBefore = new Date("2024-10-02T00:00:00.000Z");
            const { procedureId } =
                await createProcedureWithTrackedRelations(concessionName);

            // Act
            const result =
                await procedureReadOnlyRepository.findChangedPubliclyVisible(
                    [procedureId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([]);
        });
    });
});

describe("procedureReadOnlyRepository.isPubliclyVisible", () => {
    describe("success", () => {
        it("returns true for a fully public procedure with a published concession notice", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("ProcReadVisible Municipality"),
                concedentName: uniqueName("ProcReadVisible Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("ProcReadVisible Public Concession"),
                publicationNumber: uniqueName("ProcReadVisible PN"),
                publishedAt: new Date("2024-11-01T00:00:00.000Z"),
            });

            // Act
            const result =
                await procedureReadOnlyRepository.isPubliclyVisible(
                    procedureId,
                );

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a draft procedure with a published concession notice", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadVisible Draft Municipality",
                ),
                concedentName: uniqueName("ProcReadVisible Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("ProcReadVisible Draft Concession"),
            });
            const publicationResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(publicationResult);
            await procedureTestingRepository.markPublicationPublished(
                publicationResult.value.procedurePublicationId,
                new Date("2024-11-01T00:00:00.000Z"),
            );

            // Act
            const result =
                await procedureReadOnlyRepository.isPubliclyVisible(
                    procedureId,
                );

            // Assert
            expect(result).toBe(false);
        });

        it("returns true for a migrated procedure that the previous registry published without a national notice", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadVisible Migrated Municipality",
                ),
                concedentName: uniqueName("ProcReadVisible Migrated Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName(
                    "ProcReadVisible Migrated Concession",
                ),
            });
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            await procedureTestingRepository.stampMigrated(procedureId);

            // Act
            const result =
                await procedureReadOnlyRepository.isPubliclyVisible(
                    procedureId,
                );

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a published-status procedure with no publication at all", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "ProcReadVisible NoPub Municipality",
                ),
                concedentName: uniqueName("ProcReadVisible NoPub Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("ProcReadVisible NoPub Concession"),
            });
            await procedureTestingRepository.markOpenForSubmission(procedureId);

            // Act
            const result =
                await procedureReadOnlyRepository.isPubliclyVisible(
                    procedureId,
                );

            // Assert
            expect(result).toBe(false);
        });
    });
});
