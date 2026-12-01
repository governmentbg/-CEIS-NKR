import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { prisma } from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedentOfficer,
    createConcessionForProcedure,
    createOpenedConcessionForProcedure,
    createProcedureAmendmentAction,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
    procedureTestingRepository,
    publicProcedureTestingRepository,
} from "@/tests/integration/public-procedure-register-initial-data-factory";
import {
    createPublicImageDocument,
    renameConcedentProfile,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { parsePublicProcedureFilters } from "../../components/public-procedure-register-filters";
import {
    ConcessionKind,
    PublicConcessionSubjectType as ConcessionSubjectType,
    PublicProcedureStatus as ProcedureStatus,
    PublicProcedureType as ProcedureType,
    PublicProcedureBatchStatus,
    type PublicProcedureFilterCriteria,
    type PublicProcedureRegisterQuery as PublicProcedureListQuery,
} from "../../domain/public-procedure-register-query";
import { publicProcedureRegisterReadOnlyRepository } from "../../infrastructure/public-procedure-register-read-only-repository";

// Every case scopes its assertions to the procedures it created — the public
// register is deliberately unscoped, so it also returns rows other specs left
// behind in the shared test database.
function buildQuery(
    overrides: Partial<PublicProcedureListQuery> = {},
): PublicProcedureListQuery {
    return { page: 1, pageSize: 20, order: "asc", ...overrides };
}

async function findAllIds(
    criteria: PublicProcedureFilterCriteria = {},
): Promise<readonly string[]> {
    const result = await publicProcedureRegisterReadOnlyRepository.findAll(
        buildQuery({ ...criteria, pageSize: 200 }),
    );

    return result.items.map((item) => item.id);
}

const januaryFirst = new Date("2024-01-01T10:00:00.000Z");
const februaryFirst = new Date("2024-02-01T10:00:00.000Z");
const marchFirst = new Date("2024-03-01T10:00:00.000Z");
const aprilFirst = new Date("2024-04-01T10:00:00.000Z");
// 00:30 on 1 February in Sofia (UTC+2 that month), which is still 31 January in
// UTC — so a period opening on 1 February contains it only once its bounds are
// resolved in the registry's zone.
const justAfterMidnightSofiaOnFebruaryFirst = new Date(
    "2024-01-31T22:30:00.000Z",
);

// Ends the procedure and closes the registry file it is entered in. Closing
// through the Server Action needs the whole termination flow, which the
// procedure feature's own specs cover; the register only reads the outcome.
async function closeRegistryFile(
    procedureId: string,
    closedOn: Date,
): Promise<void> {
    await publicProcedureTestingRepository.createSignedTerminationDecision(
        procedureId,
        closedOn,
    );
    const procedure = await procedureTestingRepository.findById(procedureId);
    if (!procedure?.batchId) {
        throw new Error(
            `Expected procedure ${procedureId} to be in a registry file.`,
        );
    }
    const { documentId } = await createPublicImageDocument({
        scopeId: procedure.batchId,
    });
    await procedureTestingRepository.markBatchClosed(
        procedure.batchId,
        documentId,
        closedOn,
    );
}

// The previous registry published an above-threshold procedure only in TED, so
// the migration loads it in a public status with no national notice.
async function createMigratedProcedureWithoutNotice(
    concessionName: string,
): Promise<string> {
    const { procedureId } = await createProcedureForOfficer({
        concessionName,
    });
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        uniqueName("121-138"),
    );
    await procedureTestingRepository.stampMigrated(procedureId);

    return procedureId;
}

describe("publicProcedureRegisterReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("excludes a draft procedure", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Draft Municipality"),
                concedentName: uniqueName("PublicReg Draft Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("PublicReg Draft Concession"),
            });

            // Act
            const ids = await findAllIds();

            // Assert
            expect(ids).not.toContain(procedureId);
        });

        it("excludes a procedure whose notice is not yet published", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Unpublished Municipality",
                ),
                concedentName: uniqueName("PublicReg Unpublished Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("PublicReg Unpublished Concession"),
            });
            await procedureTestingRepository.markOpenForSubmission(
                procedureId,
                uniqueName("111-001"),
            );

            // Act
            const ids = await findAllIds();

            // Assert
            expect(ids).not.toContain(procedureId);
        });

        it("excludes an amendment working copy", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Amendment Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Amendment Municipality",
                ),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Amended Concession"),
                publicationNumber: uniqueName("112-001"),
                publishedAt: januaryFirst,
            });
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);

            // Act
            const ids = await findAllIds({ concedentName });

            // Assert
            expect(ids).toContain(procedureId);
            expect(ids).not.toContain(amendmentResult.value.amendmentId);
        });

        it("returns procedures from every concedent organization", async () => {
            // Arrange
            const concedentSuffix = uniqueName("BothConcedents");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg First Municipality"),
                concedentName: `PublicReg First ${concedentSuffix}`,
            });
            const first = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg First Concession"),
                publicationNumber: uniqueName("113-001"),
                publishedAt: januaryFirst,
            });
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Second Municipality"),
                concedentName: `PublicReg Second ${concedentSuffix}`,
            });
            const second = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Second Concession"),
                publicationNumber: uniqueName("113-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const ids = await findAllIds({ concedentName: concedentSuffix });

            // Assert
            expect(ids).toContain(first.procedureId);
            expect(ids).toContain(second.procedureId);
        });

        it("returns one item per procedure when a published corrigendum also exists", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Corrigendum Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Corrigendum Municipality",
                ),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Corrigendum Concession"),
                publicationNumber: uniqueName("114-001"),
                publishedAt: januaryFirst,
            });
            await publicProcedureTestingRepository.createPublishedCorrigendum(
                procedureId,
                februaryFirst,
            );

            // Act
            const ids = await findAllIds({ concedentName });

            // Assert
            expect(ids.filter((id) => id === procedureId)).toHaveLength(1);
        });

        it("orders by notice publication date descending by default", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Order Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Order Municipality"),
                concedentName,
            });
            const oldest = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Order Oldest"),
                publicationNumber: uniqueName("115-001"),
                publishedAt: januaryFirst,
            });
            const newest = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Order Newest"),
                publicationNumber: uniqueName("115-002"),
                publishedAt: marchFirst,
            });

            // Act
            const ids = await findAllIds({
                concedentName,
                openedFrom: januaryFirst,
                openedTo: marchFirst,
            });

            // Assert
            expect(ids.indexOf(newest.procedureId)).toBeLessThan(
                ids.indexOf(oldest.procedureId),
            );
        });

        it("orders by notice publication date ascending when requested", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Ascending Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Ascending Municipality",
                ),
                concedentName,
            });
            const oldest = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Ascending Oldest"),
                publicationNumber: uniqueName("116-001"),
                publishedAt: januaryFirst,
            });
            const newest = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Ascending Newest"),
                publicationNumber: uniqueName("116-002"),
                publishedAt: marchFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        pageSize: 200,
                        sortBy: "noticePublishedAt",
                        order: "asc",
                        concedentName,
                        openedFrom: januaryFirst,
                        openedTo: marchFirst,
                    }),
                );
            const ids = result.items.map((item) => item.id);

            // Assert
            expect(ids.indexOf(oldest.procedureId)).toBeLessThan(
                ids.indexOf(newest.procedureId),
            );
        });

        it("orders by concession name through the procedure relation", async () => {
            // Arrange
            const suffix = uniqueName("SortName");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg SortName Municipality"),
                concedentName: uniqueName("PublicReg SortName Concedent"),
            });
            const later = await createPublishedProcedureForOfficer({
                concessionName: `Zulu ${suffix}`,
                publicationNumber: uniqueName("117-002"),
                publishedAt: marchFirst,
            });
            const earlier = await createPublishedProcedureForOfficer({
                concessionName: `Alpha ${suffix}`,
                publicationNumber: uniqueName("117-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        pageSize: 200,
                        sortBy: "concessionName",
                        order: "asc",
                        concessionName: suffix,
                    }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                earlier.procedureId,
                later.procedureId,
            ]);
        });

        it("filters by a case-insensitive publication number substring", async () => {
            // Arrange
            const publicationNumber = uniqueName("118-001");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Number Municipality"),
                concedentName: uniqueName("PublicReg Number Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Number Concession"),
                publicationNumber,
                publishedAt: januaryFirst,
            });

            // Act
            const ids = await findAllIds({
                publicationNumber: publicationNumber.toUpperCase(),
            });

            // Assert
            expect(ids).toEqual([procedureId]);
        });

        it("filters by a case-insensitive concession name substring", async () => {
            // Arrange
            const concessionName = uniqueName(
                "PublicReg Searchable Concession",
            );
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Name Municipality"),
                concedentName: uniqueName("PublicReg Name Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("119-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const ids = await findAllIds({
                concessionName: concessionName.toUpperCase(),
            });

            // Assert
            expect(ids).toEqual([procedureId]);
        });

        it("filters by the primary concedent's name", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Primary Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Primary Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Primary Concession"),
                publicationNumber: uniqueName("120-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const ids = await findAllIds({ concedentName });

            // Assert
            expect(ids).toEqual([procedureId]);
        });

        it("filters by a name matching only one of several joint concedents", async () => {
            // Arrange
            const firstJointConcedentName = uniqueName(
                "PublicReg Joint First Concedent",
            );
            const secondJointConcedentName = uniqueName(
                "PublicReg Joint Second Concedent",
            );
            const firstJointPartner = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Joint First Org"),
                concedentName: firstJointConcedentName,
            });
            const secondJointPartner = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Joint Second Org"),
                concedentName: secondJointConcedentName,
            });
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Leading Municipality"),
                concedentName: uniqueName("PublicReg Leading Concedent"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Joint Concession"),
                publicationNumber: uniqueName("121-001"),
                publishedAt: januaryFirst,
                jointConcedentOrganizationIds: [
                    firstJointPartner.organizationId,
                    secondJointPartner.organizationId,
                ],
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: secondJointConcedentName }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([procedureId]);
            // The row was found by a joint concedent's name, so it must carry
            // every joint concedent's name rather than only the leading one's.
            expect(result.items[0]?.jointConcedentNames).toEqual([
                firstJointConcedentName,
                secondJointConcedentName,
            ]);
        });

        it("finds a procedure by both the concedent name it states and the renamed profile name, and shows the stated one", async () => {
            // Arrange
            const statedConcedentName = uniqueName(
                "PublicReg Stated Concedent",
            );
            const renamedConcedentName = uniqueName(
                "PublicReg Renamed Concedent",
            );
            const { organizationId } = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Renamed Municipality"),
                concedentName: statedConcedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Renamed Concession"),
                publicationNumber: uniqueName("121-003"),
                publishedAt: januaryFirst,
            });
            await renameConcedentProfile({
                organizationId,
                concedentName: renamedConcedentName,
            });

            // Act
            const [byStatedName, byRenamedName] = await Promise.all([
                publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: statedConcedentName }),
                ),
                publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: renamedConcedentName }),
                ),
            ]);

            // Assert
            for (const result of [byStatedName, byRenamedName]) {
                expect(result.items).toHaveLength(1);
                expect(result.items[0]).toMatchObject({
                    id: procedureId,
                    concedentName: statedConcedentName,
                });
            }
        });

        it("finds a joint procedure by both a partner's stated name and its renamed profile name, and shows the stated one", async () => {
            // Arrange
            const statedPartnerName = uniqueName("PublicReg Stated Partner");
            const renamedPartnerName = uniqueName("PublicReg Renamed Partner");
            const partner = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Renamed Partner Org"),
                concedentName: statedPartnerName,
            });
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Renamed Leading Org"),
                concedentName: uniqueName("PublicReg Renamed Leading"),
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName(
                    "PublicReg Renamed Joint Concession",
                ),
                publicationNumber: uniqueName("121-004"),
                publishedAt: januaryFirst,
                jointConcedentOrganizationIds: [partner.organizationId],
            });
            await renameConcedentProfile({
                organizationId: partner.organizationId,
                concedentName: renamedPartnerName,
            });

            // Act
            const [byStatedName, byRenamedName] = await Promise.all([
                publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: statedPartnerName }),
                ),
                publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: renamedPartnerName }),
                ),
            ]);

            // Assert
            for (const result of [byStatedName, byRenamedName]) {
                expect(result.items).toHaveLength(1);
                expect(result.items[0]).toMatchObject({
                    id: procedureId,
                    jointConcedentNames: [statedPartnerName],
                });
            }
        });

        it("returns no joint concedent name for a single-concedent procedure", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Single Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Single Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Single Concession"),
                publicationNumber: uniqueName("121-002"),
                publishedAt: januaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items).toHaveLength(1);
            expect(result.items[0]).toMatchObject({
                id: procedureId,
                isJointConcession: false,
                jointConcedentNames: [],
            });
        });

        it("filters a joint concession out of its primary concedent's kind", async () => {
            // Arrange
            const jointPartner = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Kind Partner"),
                concedentName: uniqueName("PublicReg Kind Partner Concedent"),
            });
            const leadingConcedentName = uniqueName("PublicReg Kind Leading");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Kind Municipality"),
                concedentName: leadingConcedentName,
            });
            const joint = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Kind Joint Concession"),
                publicationNumber: uniqueName("122-001"),
                publishedAt: januaryFirst,
                jointConcedentOrganizationIds: [jointPartner.organizationId],
            });
            const single = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Kind Single Concession"),
                publicationNumber: uniqueName("122-002"),
                publishedAt: januaryFirst,
            });

            // Act
            const jointIds = await findAllIds({
                concedentName: leadingConcedentName,
                concessionKinds: [ConcessionKind.Joint],
            });
            const municipalIds = await findAllIds({
                concedentName: leadingConcedentName,
                concessionKinds: [ConcessionKind.Municipal],
            });

            // Assert
            expect(jointIds).toEqual([joint.procedureId]);
            expect(municipalIds).toEqual([single.procedureId]);
        });

        it("filters by the concedent's own kind", async () => {
            // Arrange
            const stateConcedentName = uniqueName("PublicReg State Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg State Organization"),
                concedentName: stateConcedentName,
                concedentType: ConcedentType.State,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg State Concession"),
                publicationNumber: uniqueName("123-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const stateIds = await findAllIds({
                concedentName: stateConcedentName,
                concessionKinds: [ConcessionKind.State],
            });
            const municipalIds = await findAllIds({
                concedentName: stateConcedentName,
                concessionKinds: [ConcessionKind.Municipal],
            });

            // Assert
            expect(stateIds).toEqual([procedureId]);
            expect(municipalIds).toEqual([]);
        });

        it("filters by procedure type", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Type Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Type Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Type Concession"),
                publicationNumber: uniqueName("124-001"),
                publishedAt: januaryFirst,
            });
            await publicProcedureTestingRepository.setSubjectAndType(
                procedureId,
                {
                    procedureType: ProcedureType.CompetitiveDialogue,
                    concessionSubjectType: ConcessionSubjectType.Services,
                },
            );

            // Act
            const matchingIds = await findAllIds({
                concedentName,
                procedureTypes: [ProcedureType.CompetitiveDialogue],
            });
            const otherIds = await findAllIds({
                concedentName,
                procedureTypes: [ProcedureType.Open],
            });

            // Assert
            expect(matchingIds).toEqual([procedureId]);
            expect(otherIds).toEqual([]);
        });

        it("filters by concession subject type", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Subject Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Subject Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Subject Concession"),
                publicationNumber: uniqueName("125-001"),
                publishedAt: januaryFirst,
            });
            await publicProcedureTestingRepository.setSubjectAndType(
                procedureId,
                {
                    procedureType: ProcedureType.Open,
                    concessionSubjectType: ConcessionSubjectType.Construction,
                },
            );

            // Act
            const matchingIds = await findAllIds({
                concedentName,
                subjectTypes: [ConcessionSubjectType.Construction],
            });
            const otherIds = await findAllIds({
                concedentName,
                subjectTypes: [ConcessionSubjectType.Services],
            });

            // Assert
            expect(matchingIds).toEqual([procedureId]);
            expect(otherIds).toEqual([]);
        });

        it("filters by a legacy subject type of a migrated procedure and returns it on the item", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Legacy Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Legacy Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Legacy Concession"),
                publicationNumber: uniqueName("125-002"),
                publishedAt: januaryFirst,
            });
            const legacySubjectType =
                ConcessionSubjectType.LegacyConstructionZk2006;
            await prisma.procedure.update({
                where: { id: procedureId },
                data: {
                    isMigrated: true,
                    concessionSubjectType: legacySubjectType,
                },
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concedentName,
                        subjectTypes: [legacySubjectType],
                    }),
                );
            const otherIds = await findAllIds({
                concedentName,
                subjectTypes: [ConcessionSubjectType.Construction],
            });

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([procedureId]);
            expect(result.items[0]?.concessionSubjectType).toBe(
                legacySubjectType,
            );
            expect(otherIds).toEqual([]);
        });

        it("returns a null procedure type for a migrated procedure that never recorded one", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg No Type Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg No Type Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg No Type Concession"),
                publicationNumber: uniqueName("125-003"),
                publishedAt: januaryFirst,
            });
            await prisma.procedure.update({
                where: { id: procedureId },
                data: { isMigrated: true, procedureType: null },
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([procedureId]);
            expect(result.items[0]?.procedureType).toBeNull();
        });

        it("filters above and below the European threshold", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Threshold Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Threshold Municipality",
                ),
                concedentName,
            });
            const above = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Above Concession"),
                publicationNumber: uniqueName("126-001"),
                publishedAt: januaryFirst,
                isAboveEuropeanThreshold: true,
            });
            const below = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Below Concession"),
                publicationNumber: uniqueName("126-002"),
                publishedAt: januaryFirst,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const aboveIds = await findAllIds({
                concedentName,
                isAboveEuropeanThreshold: true,
            });
            const belowIds = await findAllIds({
                concedentName,
                isAboveEuropeanThreshold: false,
            });

            // Assert
            expect(aboveIds).toEqual([above.procedureId]);
            expect(belowIds).toEqual([below.procedureId]);
        });

        it("filters by a subset of published statuses", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Status Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Status Municipality"),
                concedentName,
            });
            const open = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Open Concession"),
                publicationNumber: uniqueName("127-001"),
                publishedAt: januaryFirst,
            });
            const suspended = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Suspended Concession"),
                publicationNumber: uniqueName("127-002"),
                publishedAt: januaryFirst,
            });
            await procedureTestingRepository.setSuspension(
                suspended.procedureId,
            );

            // Act
            const ids = await findAllIds({
                concedentName,
                statuses: [ProcedureStatus.Suspended],
            });

            // Assert
            expect(ids).toEqual([suspended.procedureId]);
            expect(ids).not.toContain(open.procedureId);
        });

        it("filters by an inclusive notice publication date range", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Period Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Period Municipality"),
                concedentName,
            });
            const inRange = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg In Range Concession"),
                publicationNumber: uniqueName("128-001"),
                publishedAt: februaryFirst,
            });
            const outOfRange = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Out Of Range Concession"),
                publicationNumber: uniqueName("128-002"),
                publishedAt: marchFirst,
            });

            // Act
            const ids = await findAllIds({
                concedentName,
                openedFrom: januaryFirst,
                openedTo: februaryFirst,
            });

            // Assert
            expect(ids).toEqual([inRange.procedureId]);
            expect(ids).not.toContain(outOfRange.procedureId);
        });

        it("returns nothing for a range that ends before it starts", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Reversed Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Reversed Municipality"),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Reversed Concession"),
                publicationNumber: uniqueName("133-001"),
                publishedAt: februaryFirst,
            });

            // Act
            const ids = await findAllIds({
                concedentName,
                openedFrom: marchFirst,
                openedTo: januaryFirst,
            });

            // Assert
            expect(ids).toEqual([]);
        });

        it("includes a notice published at the very end of an inclusive to-date", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Boundary Concedent");
            const endOfSofiaDay = new Date("2024-02-01T21:59:59.999Z");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Boundary Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Boundary Concession"),
                publicationNumber: uniqueName("129-001"),
                publishedAt: endOfSofiaDay,
            });

            // Act
            const ids = await findAllIds({
                concedentName,
                openedTo: endOfSofiaDay,
            });

            // Assert
            expect(ids).toEqual([procedureId]);
        });

        it("filters by the signed termination decision date", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Terminated Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Terminated Municipality",
                ),
                concedentName,
            });
            const terminated = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Terminated Concession"),
                publicationNumber: uniqueName("130-001"),
                publishedAt: januaryFirst,
            });
            const stillOpen = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Still Open Concession"),
                publicationNumber: uniqueName("130-002"),
                publishedAt: januaryFirst,
            });
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                terminated.procedureId,
                februaryFirst,
            );

            // Act
            const ids = await findAllIds({
                concedentName,
                terminatedFrom: januaryFirst,
                terminatedTo: marchFirst,
            });

            // Assert
            expect(ids).toEqual([terminated.procedureId]);
            expect(ids).not.toContain(stillOpen.procedureId);
        });

        it("returns only the procedures finished inside the requested period", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Finished Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Finished Org"),
                concedentName,
            });
            const inside = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Finished Inside"),
                publicationNumber: uniqueName("141-001"),
                publishedAt: januaryFirst,
            });
            const outside = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Finished Outside"),
                publicationNumber: uniqueName("141-002"),
                publishedAt: januaryFirst,
            });
            const neverFinished = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Finished Never"),
                publicationNumber: uniqueName("141-003"),
                publishedAt: januaryFirst,
            });
            await procedureTestingRepository.setLifecycleDate(
                inside.procedureId,
                ProcedureStatus.Completed,
                { finishedAt: februaryFirst },
            );
            await procedureTestingRepository.setLifecycleDate(
                outside.procedureId,
                ProcedureStatus.Completed,
                { finishedAt: aprilFirst },
            );

            // Act
            const ids = await findAllIds({
                concedentName,
                finishedFrom: januaryFirst,
                finishedTo: marchFirst,
            });

            // Assert
            expect(ids).toEqual([inside.procedureId]);
            expect(ids).not.toContain(outside.procedureId);
            expect(ids).not.toContain(neverFinished.procedureId);
        });

        it("returns only the procedures suspended inside the requested period", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Suspended Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Suspended Org"),
                concedentName,
            });
            const inside = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Suspended Inside"),
                publicationNumber: uniqueName("142-001"),
                publishedAt: januaryFirst,
            });
            const outside = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Suspended Outside"),
                publicationNumber: uniqueName("142-002"),
                publishedAt: januaryFirst,
            });
            await procedureTestingRepository.setLifecycleDate(
                inside.procedureId,
                ProcedureStatus.Suspended,
                { suspendedAt: februaryFirst },
            );
            await procedureTestingRepository.setLifecycleDate(
                outside.procedureId,
                ProcedureStatus.Suspended,
                { suspendedAt: aprilFirst },
            );

            // Act
            const ids = await findAllIds({
                concedentName,
                suspendedFrom: januaryFirst,
                suspendedTo: marchFirst,
            });

            // Assert
            expect(ids).toEqual([inside.procedureId]);
            expect(ids).not.toContain(outside.procedureId);
        });

        it("returns only the procedures resumed inside the requested period", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Resumed Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Resumed Org"),
                concedentName,
            });
            const inside = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Resumed Inside"),
                publicationNumber: uniqueName("143-001"),
                publishedAt: januaryFirst,
            });
            const neverSuspended = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Resumed Never"),
                publicationNumber: uniqueName("143-002"),
                publishedAt: januaryFirst,
            });
            await procedureTestingRepository.setLifecycleDate(
                inside.procedureId,
                ProcedureStatus.Open,
                { resumptionAt: februaryFirst },
            );

            // Act
            const ids = await findAllIds({
                concedentName,
                resumedFrom: januaryFirst,
                resumedTo: marchFirst,
            });

            // Assert
            expect(ids).toEqual([inside.procedureId]);
            expect(ids).not.toContain(neverSuspended.procedureId);
        });

        // The criteria reach the repository as resolved Sofia day boundaries. A
        // procedure finished just after midnight Sofia belongs to that Bulgarian
        // day, while the same instant is still the previous day in UTC — so a
        // range resolved in the wrong zone would drop it from a period that
        // opens on it.
        it("includes a procedure finished just after midnight on the opening day of the period", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Boundary Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Boundary Org"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Boundary Concession"),
                publicationNumber: uniqueName("144-001"),
                publishedAt: januaryFirst,
            });
            await procedureTestingRepository.setLifecycleDate(
                procedureId,
                ProcedureStatus.Completed,
                { finishedAt: justAfterMidnightSofiaOnFebruaryFirst },
            );
            const { finishedFrom: startOfFebruaryFirst } =
                parsePublicProcedureFilters({ finishedFrom: "2024-02-01" });
            const { finishedTo: endOfJanuaryThirtyFirst } =
                parsePublicProcedureFilters({ finishedTo: "2024-01-31" });

            // Act
            const onOpeningDayIds = await findAllIds({
                concedentName,
                finishedFrom: startOfFebruaryFirst,
            });
            const previousDayIds = await findAllIds({
                concedentName,
                finishedTo: endOfJanuaryThirtyFirst,
            });

            // Assert
            expect(onOpeningDayIds).toEqual([procedureId]);
            expect(previousDayIds).toEqual([]);
        });

        it("returns the signed termination decision date on the item", async () => {
            // Arrange
            const concedentName = uniqueName(
                "PublicReg Terminated Date Concedent",
            );
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Terminated Date Municipality",
                ),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName(
                    "PublicReg Terminated Date Concession",
                ),
                publicationNumber: uniqueName("130-003"),
                publishedAt: januaryFirst,
            });
            await publicProcedureTestingRepository.createSignedTerminationDecision(
                procedureId,
                februaryFirst,
            );

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]?.terminatedAt).toEqual(februaryFirst);
        });

        it("returns no termination date for a procedure without one", async () => {
            // Arrange
            const concedentName = uniqueName(
                "PublicReg No Termination Concedent",
            );
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg No Termination Municipality",
                ),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName(
                    "PublicReg No Termination Concession",
                ),
                publicationNumber: uniqueName("130-004"),
                publishedAt: januaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]?.terminatedAt).toBeNull();
        });

        it("returns the requested page with its pagination metadata", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Paging Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Paging Municipality"),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Paging One"),
                publicationNumber: uniqueName("131-001"),
                publishedAt: januaryFirst,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Paging Two"),
                publicationNumber: uniqueName("131-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ page: 2, pageSize: 1, concedentName }),
                );

            // Assert
            expect(result.total).toBe(2);
            expect(result.totalPages).toBe(2);
            expect(result.page).toBe(2);
            expect(result.items).toHaveLength(1);
        });

        it("returns an empty page when no procedure matches", async () => {
            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concessionName: uniqueName("PublicReg Nothing Matches"),
                    }),
                );

            // Assert
            expect(result.total).toBe(0);
            expect(result.items).toEqual([]);
        });

        it("returns the notice publication date and joint flag on each item", async () => {
            // Arrange
            const jointConcedentName = uniqueName(
                "PublicReg Shape Partner Concedent",
            );
            const jointPartner = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Shape Partner"),
                concedentName: jointConcedentName,
            });
            const concedentName = uniqueName("PublicReg Shape Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Shape Municipality"),
                concedentName,
            });
            const publicationNumber = uniqueName("132-001");
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Shape Concession"),
                publicationNumber,
                publishedAt: februaryFirst,
                jointConcedentOrganizationIds: [jointPartner.organizationId],
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items).toHaveLength(1);
            expect(result.items[0]).toMatchObject({
                id: procedureId,
                publicationNumber,
                noticePublishedAt: februaryFirst,
                isJointConcession: true,
                jointConcedentNames: [jointConcedentName],
                status: ProcedureStatus.Open,
            });
        });

        it("returns the concedent's name and type on each item", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Concedent Shape");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Concedent Org"),
                concedentName,
                concedentType: ConcedentType.State,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Concedent Concession"),
                publicationNumber: uniqueName("134-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]).toMatchObject({
                concedentName,
                concedentType: ConcedentType.State,
            });
        });

        it("returns the published concession the procedure produced", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Concession Concedent");
            const { organizationId } = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Concession Org"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg With Concession"),
                publicationNumber: uniqueName("135-001"),
                publishedAt: januaryFirst,
            });
            const { concessionId, publicationNumber } =
                await createOpenedConcessionForProcedure({
                    procedureId,
                    concedentOrganizationId: organizationId,
                });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]?.concession).toEqual({
                id: concessionId,
                publicationNumber,
                status: "OPEN",
            });
        });

        it("omits a concession that has not been published yet", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Draft Conc Concedent");
            const { organizationId } = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Draft Conc Org"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Draft Concession"),
                publicationNumber: uniqueName("136-001"),
                publishedAt: januaryFirst,
            });
            await createConcessionForProcedure({
                procedureId,
                concedentOrganizationId: organizationId,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]?.concession).toBeNull();
        });

        // The filter has to agree with what the row shows: an unpublished
        // concession renders no link, so the procedure carrying one has to answer
        // "no related concession" rather than being matched as related.
        it("separates the procedures with a published concession from the rest", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg HasConc Concedent");
            const { organizationId } = await createConcedentOfficer({
                organizationName: uniqueName("PublicReg HasConc Org"),
                concedentName,
            });
            const withPublished = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg HasConc Published"),
                publicationNumber: uniqueName("145-001"),
                publishedAt: januaryFirst,
            });
            const withUnpublished = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg HasConc Unpublished"),
                publicationNumber: uniqueName("145-002"),
                publishedAt: januaryFirst,
            });
            const withNone = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg HasConc None"),
                publicationNumber: uniqueName("145-003"),
                publishedAt: januaryFirst,
            });
            await createOpenedConcessionForProcedure({
                procedureId: withPublished.procedureId,
                concedentOrganizationId: organizationId,
            });
            await createConcessionForProcedure({
                procedureId: withUnpublished.procedureId,
                concedentOrganizationId: organizationId,
            });

            // Act
            const relatedIds = await findAllIds({
                concedentName,
                hasRelatedConcession: true,
            });
            const unrelatedIds = await findAllIds({
                concedentName,
                hasRelatedConcession: false,
            });

            // Assert
            expect(relatedIds).toEqual([withPublished.procedureId]);
            expect(unrelatedIds).toEqual(
                expect.arrayContaining([
                    withUnpublished.procedureId,
                    withNone.procedureId,
                ]),
            );
            expect(unrelatedIds).not.toContain(withPublished.procedureId);
        });

        it("returns a null concession for a procedure that produced none", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg No Conc Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg No Conc Org"),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg No Concession"),
                publicationNumber: uniqueName("137-001"),
                publishedAt: januaryFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.items[0]?.concession).toBeNull();
        });

        it("orders by registry file number through the batch relation", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg SortNumber Concedent");
            const suffix = uniqueName("SortNumber");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg SortNumber Org"),
                concedentName,
            });
            const later = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg SortNumber Later"),
                publicationNumber: `1127-2/${suffix}`,
                publishedAt: januaryFirst,
            });
            const earlier = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg SortNumber Earlier"),
                publicationNumber: `1127-1/${suffix}`,
                publishedAt: marchFirst,
            });

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        sortBy: "publicationNumber",
                        order: "asc",
                        concedentName,
                    }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                earlier.procedureId,
                later.procedureId,
            ]);
        });

        it("filters by the registry file status", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg BatchStatus Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg BatchStatus Org"),
                concedentName,
            });
            const open = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Open File"),
                publicationNumber: uniqueName("138-001"),
                publishedAt: januaryFirst,
            });
            const closed = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Closed File"),
                publicationNumber: uniqueName("138-002"),
                publishedAt: februaryFirst,
            });
            await closeRegistryFile(closed.procedureId, marchFirst);

            // Act
            const openIds = await findAllIds({
                concedentName,
                batchStatus: PublicProcedureBatchStatus.Open,
            });
            const closedIds = await findAllIds({
                concedentName,
                batchStatus: PublicProcedureBatchStatus.Closed,
            });
            const anyIds = await findAllIds({ concedentName });

            // Assert
            expect(openIds).toEqual([open.procedureId]);
            expect(closedIds).toEqual([closed.procedureId]);
            expect(anyIds).toHaveLength(2);
        });

        it("returns the registry file status on each item", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg FileStatus Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg FileStatus Org"),
                concedentName,
            });
            const publicationNumber = uniqueName("139-001");
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg FileStatus Concession"),
                publicationNumber,
                publishedAt: januaryFirst,
            });

            // Act
            const beforeClosing =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );
            await closeRegistryFile(procedureId, marchFirst);
            const afterClosing =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(beforeClosing.items[0]).toMatchObject({
                id: procedureId,
                publicationNumber,
                batchStatus: PublicProcedureBatchStatus.Open,
            });
            expect(afterClosing.items[0]).toMatchObject({
                id: procedureId,
                publicationNumber,
                batchStatus: PublicProcedureBatchStatus.Closed,
            });
        });

        it("includes a migrated procedure without a published notice, with no notice date", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg NoNotice Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg NoNotice Municipality"),
                concedentName,
            });
            const procedureId = await createMigratedProcedureWithoutNotice(
                uniqueName("PublicReg NoNotice Concession"),
            );

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName }),
                );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items[0]).toMatchObject({
                id: procedureId,
                noticePublishedAt: null,
            });
        });

        it.each([
            { sortBy: undefined, order: "desc" as const },
            { sortBy: "noticePublishedAt" as const, order: "asc" as const },
            { sortBy: "noticePublishedAt" as const, order: "desc" as const },
        ])(
            "orders a migrated procedure without a notice after every dated one (sort $sortBy, $order)",
            async ({ sortBy, order }) => {
                // Arrange
                const concedentName = uniqueName("PublicReg Last Concedent");
                await createConcedentOfficer({
                    organizationName: uniqueName("PublicReg Last Municipality"),
                    concedentName,
                });
                const undatedId = await createMigratedProcedureWithoutNotice(
                    uniqueName("PublicReg Last Undated"),
                );
                const oldest = await createPublishedProcedureForOfficer({
                    concessionName: uniqueName("PublicReg Last Oldest"),
                    publicationNumber: uniqueName("127-001"),
                    publishedAt: januaryFirst,
                });
                const newest = await createPublishedProcedureForOfficer({
                    concessionName: uniqueName("PublicReg Last Newest"),
                    publicationNumber: uniqueName("127-002"),
                    publishedAt: marchFirst,
                });
                const datedIds =
                    order === "asc"
                        ? [oldest.procedureId, newest.procedureId]
                        : [newest.procedureId, oldest.procedureId];

                // Act
                const result =
                    await publicProcedureRegisterReadOnlyRepository.findAll(
                        buildQuery({ concedentName, sortBy, order }),
                    );

                // Assert
                expect(result.items.map((item) => item.id)).toEqual([
                    ...datedIds,
                    undatedId,
                ]);
            },
        );

        it("pages from the dated procedures into the migrated ones without a notice", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Paging Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName("PublicReg Paging Municipality"),
                concedentName,
            });
            const dated = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Paging Dated"),
                publicationNumber: uniqueName("128-001"),
                publishedAt: januaryFirst,
            });
            const undatedId = await createMigratedProcedureWithoutNotice(
                uniqueName("PublicReg Paging Undated"),
            );

            // Act
            const [firstPage, secondPage] = await Promise.all(
                [1, 2].map((page) =>
                    publicProcedureRegisterReadOnlyRepository.findAll(
                        buildQuery({ concedentName, page, pageSize: 1 }),
                    ),
                ),
            );

            // Assert
            expect(firstPage?.items.map((item) => item.id)).toEqual([
                dated.procedureId,
            ]);
            expect(secondPage?.items.map((item) => item.id)).toEqual([
                undatedId,
            ]);
            expect(secondPage?.total).toBe(2);
        });

        it("orders a migrated procedure without a notice among the dated ones by concession name", async () => {
            // Arrange
            const suffix = uniqueName("SortNoNotice");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg SortNoNotice Municipality",
                ),
                concedentName: uniqueName("PublicReg SortNoNotice Concedent"),
            });
            const later = await createPublishedProcedureForOfficer({
                concessionName: `Zulu ${suffix}`,
                publicationNumber: uniqueName("129-001"),
                publishedAt: januaryFirst,
            });
            const earlierId = await createMigratedProcedureWithoutNotice(
                `Alpha ${suffix}`,
            );

            // Act
            const result =
                await publicProcedureRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        sortBy: "concessionName",
                        order: "asc",
                        concessionName: suffix,
                    }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                earlierId,
                later.procedureId,
            ]);
            expect(result.items[0]?.noticePublishedAt).toBeNull();
            expect(result.items[1]?.noticePublishedAt).toEqual(januaryFirst);
        });

        it.each([{ sortBy: undefined }, { sortBy: "concessionName" as const }])(
            "excludes a migrated procedure without a notice from a notice-date filter (sort $sortBy)",
            async ({ sortBy }) => {
                // Arrange
                const concedentName = uniqueName(
                    "PublicReg NoNoticeDate Concedent",
                );
                await createConcedentOfficer({
                    organizationName: uniqueName(
                        "PublicReg NoNoticeDate Municipality",
                    ),
                    concedentName,
                });
                const dated = await createPublishedProcedureForOfficer({
                    concessionName: uniqueName("PublicReg NoNoticeDate Dated"),
                    publicationNumber: uniqueName("130-001"),
                    publishedAt: februaryFirst,
                });
                await createMigratedProcedureWithoutNotice(
                    uniqueName("PublicReg NoNoticeDate Undated"),
                );

                // Act
                const result =
                    await publicProcedureRegisterReadOnlyRepository.findAll(
                        buildQuery({
                            concedentName,
                            sortBy,
                            openedFrom: januaryFirst,
                        }),
                    );

                // Assert
                expect(result.items.map((item) => item.id)).toEqual([
                    dated.procedureId,
                ]);
            },
        );
    });
});

describe("publicProcedureRegisterReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it("returns every matching row regardless of page size", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Export All Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Export All Municipality",
                ),
                concedentName,
            });
            const first = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export All One"),
                publicationNumber: uniqueName("140-001"),
                publishedAt: januaryFirst,
            });
            const second = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export All Two"),
                publicationNumber: uniqueName("140-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const items =
                await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                    buildQuery({ pageSize: 1, concedentName }),
                    10_000,
                );

            // Assert
            expect(items.map((item) => item.id)).toEqual(
                expect.arrayContaining([first.procedureId, second.procedureId]),
            );
        });

        it("caps the returned rows at the given limit", async () => {
            // Arrange
            const concedentName = uniqueName(
                "PublicReg Export Limit Concedent",
            );
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Export Limit Municipality",
                ),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export Limit One"),
                publicationNumber: uniqueName("141-001"),
                publishedAt: januaryFirst,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export Limit Two"),
                publicationNumber: uniqueName("141-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const items =
                await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                    buildQuery({ concedentName }),
                    1,
                );

            // Assert
            expect(items).toHaveLength(1);
        });
    });
});

describe("publicProcedureRegisterReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it("returns every matching row regardless of page size", async () => {
            // Arrange
            const concedentName = uniqueName("PublicReg Export All Concedent");
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Export All Municipality",
                ),
                concedentName,
            });
            const first = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export All One"),
                publicationNumber: uniqueName("140-001"),
                publishedAt: januaryFirst,
            });
            const second = await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export All Two"),
                publicationNumber: uniqueName("140-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const items =
                await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                    buildQuery({ pageSize: 1, concedentName }),
                    10_000,
                );

            // Assert
            expect(items.map((item) => item.id)).toEqual(
                expect.arrayContaining([first.procedureId, second.procedureId]),
            );
        });

        it("caps the returned rows at the given limit", async () => {
            // Arrange
            const concedentName = uniqueName(
                "PublicReg Export Limit Concedent",
            );
            await createConcedentOfficer({
                organizationName: uniqueName(
                    "PublicReg Export Limit Municipality",
                ),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export Limit One"),
                publicationNumber: uniqueName("141-001"),
                publishedAt: januaryFirst,
            });
            await createPublishedProcedureForOfficer({
                concessionName: uniqueName("PublicReg Export Limit Two"),
                publicationNumber: uniqueName("141-002"),
                publishedAt: februaryFirst,
            });

            // Act
            const items =
                await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                    buildQuery({ concedentName }),
                    1,
                );

            // Assert
            expect(items).toHaveLength(1);
        });
    });
});
