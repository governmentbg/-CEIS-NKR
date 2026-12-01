import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { requirePermissions: vi.fn() },
    }),
);

vi.mock(
    "../../../concession-publication/application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation",
    () => ({ getConcessionAwaitingGazetteConfirmation: vi.fn() }),
);

vi.mock("../../infrastructure/concession-read-only-repository", () => ({
    concessionReadOnlyRepository: { findAmendmentContext: vi.fn() },
}));

vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getConcessionAwaitingGazetteConfirmation } from "../../../concession-publication/application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation";
import { getConcession } from "../../application/get-concession/get-concession";
import { getConcessionAmendmentView } from "../../application/get-concession-amendment-view/get-concession-amendment-view";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";

const findAmendmentContextMock = vi.mocked(
    concessionReadOnlyRepository.findAmendmentContext,
);
const requirePermissionsMock = vi.mocked(
    authorizationService.requirePermissions,
);
const getConcessionMock = vi.mocked(getConcession);
const getAwaitingGazetteMock = vi.mocked(
    getConcessionAwaitingGazetteConfirmation,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";

function buildOriginalContext(
    overrides: Partial<{
        amendmentId: string | null;
        amendmentStatus: ConcessionStatus | null;
    }> = {},
) {
    return {
        id: concessionId,
        concedentOrganizationId,
        status: ConcessionStatus.Open,
        amendmentOfConcessionId: null,
        amendmentId: null,
        amendmentStatus: null,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined as never);
});

describe("getConcessionAmendmentView", () => {
    describe("success", () => {
        it("reports none for a concession that does not exist, without authorizing", async () => {
            // Arrange
            findAmendmentContextMock.mockResolvedValue(null);

            // Act
            const view = await getConcessionAmendmentView(concessionId);

            // Assert
            expect(view).toEqual({ kind: "none" });
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("treats a pending amendment without an id as not waiting on the Gazette", async () => {
            // Arrange
            findAmendmentContextMock.mockResolvedValue(
                buildOriginalContext({
                    amendmentId: null,
                    amendmentStatus: ConcessionStatus.PendingPublication,
                }) as never,
            );

            // Act
            const view = await getConcessionAmendmentView(concessionId);

            // Assert
            expect(view).toEqual(
                expect.objectContaining({
                    kind: "original",
                    existingAmendmentIsPendingPublication: true,
                }),
            );
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                organizationId: concedentOrganizationId,
                permissions: {
                    concessions: [authorizationPermissions.concessions.manage],
                },
            });
            expect(getAwaitingGazetteMock).not.toHaveBeenCalled();
        });

        it("reports a pending amendment as pending when its record has vanished", async () => {
            // Arrange
            findAmendmentContextMock.mockResolvedValue(
                buildOriginalContext({
                    amendmentId,
                    amendmentStatus: ConcessionStatus.PendingPublication,
                }) as never,
            );
            getConcessionMock.mockResolvedValue(null);

            // Act
            const view = await getConcessionAmendmentView(concessionId);

            // Assert
            expect(view).toEqual(
                expect.objectContaining({
                    kind: "original",
                    existingAmendmentId: amendmentId,
                    existingAmendmentIsPendingPublication: true,
                }),
            );
            expect(getAwaitingGazetteMock).not.toHaveBeenCalled();
        });
    });
});
