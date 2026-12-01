import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import {
    createOfficerWithMigratedOpenConcession,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAmendmentAction } from "../../../concession/application/create-concession-amendment/create-concession-amendment.action";
import { terminateConcessionAction } from "../../../concession/application/terminate-concession/terminate-concession.action";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { createConcessionDocumentAction } from "../../../concession-documents/application/create-concession-document/create-concession-document.action";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { openZkConcession } from "../../../concession-publication/tests/integration/zk-gazette-publication-fixture";
import { getConcessionManagementView } from "../../application/get-concession-management-view/get-concession-management-view";

// The route authorizes before it reads, and the reader relies on that; the
// same two steps in the same order stand in for the route here.
async function readAsRoute(concessionId: string) {
    await concessionAuthorizationService.canManageConcession(concessionId);

    return getConcessionManagementView(concessionId);
}

async function attachTerminationAct(concessionId: string): Promise<void> {
    const { documentId } = await createPublicImageDocument({
        scopeId: concessionId,
    });

    expectSuccessResult(
        await createConcessionDocumentAction({
            concessionId,
            documentId,
            type: ConcessionDocumentType.TerminationAct,
            description: uniqueName("Акт за прекратяване"),
        }),
    );
}

describe("getConcessionManagementView", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("keeps every card, flagged as awaiting enrichment, while a migrated concession awaits it", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();

            // Act
            const view = await readAsRoute(concessionId);

            // Assert
            expect(view).toMatchObject({
                cards: [{ kind: "amendment" }, { kind: "terminate" }],
                isAwaitingEnrichment: true,
            });
        });

        it("points at Документи while no termination document is attached, then lifts the executable terminate card once one is", async () => {
            // Arrange
            const { concessionId } = await openZkConcession("MgmtDocs");
            const beforeDocument = await readAsRoute(concessionId);
            await attachTerminationAct(concessionId);

            // Act
            const afterDocument = await readAsRoute(concessionId);

            // Assert
            expect(beforeDocument).toMatchObject({
                concessionId,
                stage: ConcessionStatus.Open,
                isFinal: false,
                terminatedOn: null,
                cards: [
                    { kind: "amendment", state: { kind: "none" } },
                    { kind: "terminate", state: { kind: "missingDocument" } },
                ],
            });
            expect(afterDocument).toMatchObject({
                cards: [
                    { kind: "terminate", state: { kind: "ready" } },
                    { kind: "amendment", state: { kind: "none" } },
                ],
            });
        });

        it("blocks termination while an amendment exists and links the draft from both cards", async () => {
            // Arrange
            const { concessionId } = await openZkConcession("MgmtAmend");
            await attachTerminationAct(concessionId);
            const createResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(createResult);
            const { amendmentId } = createResult.value;

            // Act
            const view = await readAsRoute(concessionId);

            // Assert
            expect(view).toMatchObject({
                cards: [
                    {
                        kind: "terminate",
                        state: {
                            kind: "blockedByAmendment",
                            amendmentId,
                            isPendingPublication: false,
                        },
                    },
                    {
                        kind: "amendment",
                        state: { kind: "draft", amendmentId },
                    },
                ],
            });
        });

        it("reports the final status and the termination date once the concession is terminated", async () => {
            // Arrange
            const { concessionId } = await openZkConcession("MgmtEnd");
            await attachTerminationAct(concessionId);
            expectSuccessResult(
                await terminateConcessionAction({ concessionId }),
            );

            // Act
            const view = await readAsRoute(concessionId);

            // Assert
            expect(view).toMatchObject({
                stage: ConcessionStatus.Terminated,
                isFinal: true,
                cards: [],
            });
            expect(view?.terminatedOn).toBeInstanceOf(Date);
        });

        it("returns null for a concession that does not exist", async () => {
            // Arrange
            const concessionId = createUuid();

            // Act
            const view = await getConcessionManagementView(concessionId);

            // Assert
            expect(view).toBeNull();
        });
    });

    describe("failure", () => {
        it("forbids an officer of another organization through the route's authorization", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });
            await createConcedent({
                organizationName: uniqueName("Mgmt Other Municipality"),
                concedentName: uniqueName("Mgmt Other Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(readAsRoute(concessionId)).rejects.toThrow();
        });
    });
});
