import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { getProcedureDecisionsNav } from "../../application/get-procedure-decisions-nav/get-procedure-decisions-nav";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";

let requirePermissionsMock: MockInstance<
    typeof authorizationService.requirePermissions
>;
let findDecisionsNavMock: MockInstance<
    typeof procedureReadOnlyRepository.findDecisionsNav
>;

beforeEach(() => {
    requirePermissionsMock = vi
        .spyOn(authorizationService, "requirePermissions")
        .mockResolvedValue(undefined);
    findDecisionsNavMock = vi.spyOn(
        procedureReadOnlyRepository,
        "findDecisionsNav",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureDecisionsNav", () => {
    describe("success", () => {
        it("lists the applied amendment decisions followed by the one being prepared", async () => {
            // Arrange
            const appliedDecisionDate = new Date("2026-03-01T00:00:00.000Z");
            findDecisionsNavMock.mockResolvedValue({
                concedentOrganizationId,
                hasOpeningDecision: true,
                isRepeat: false,
                isMigrated: false,
                appliedAmendmentDecisions: [
                    {
                        id: "decision-1",
                        decisionNumber: "12-2026",
                        decisionDate: appliedDecisionDate,
                    },
                ],
                currentAmendmentDecision: {
                    id: "decision-2",
                    decisionNumber: null,
                    decisionDate: null,
                },
            });

            // Act
            const nav = await getProcedureDecisionsNav(procedureId);

            // Assert
            expect(requirePermissionsMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    organizationId: concedentOrganizationId,
                }),
            );
            expect(nav).toEqual({
                hasOpeningDecision: true,
                isRepeat: false,
                isMigrated: false,
                amendmentDecisions: [
                    {
                        amendmentDecisionId: "decision-1",
                        decisionNumber: "12-2026",
                        decisionDate: appliedDecisionDate,
                        isBeingPrepared: false,
                    },
                    {
                        amendmentDecisionId: "decision-2",
                        decisionNumber: null,
                        decisionDate: null,
                        isBeingPrepared: true,
                    },
                ],
            });
        });

        it("returns null when the procedure has no decisions navigation", async () => {
            // Arrange
            findDecisionsNavMock.mockResolvedValue(null);

            // Act
            const nav = await getProcedureDecisionsNav(procedureId);

            // Assert
            expect(nav).toBeNull();
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });
    });
});
