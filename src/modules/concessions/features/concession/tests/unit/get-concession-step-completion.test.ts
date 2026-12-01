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

vi.mock("../../../concession-documents", () => ({
    validateConcessionDocuments: vi.fn(),
}));

vi.mock("../../../concession-publication", () => ({
    getConcessionAwaitingGazetteConfirmation: vi.fn(),
    getConcessionPublicationNav: vi.fn(),
    getConcessionPublicationSubmitState: vi.fn(),
}));

vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));

vi.mock(
    "../../application/get-concession-amendment-view/get-concession-amendment-view",
    () => ({ getConcessionAmendmentView: vi.fn() }),
);

vi.mock(
    "../../application/get-concession-step-completion/concession-step-completion-rules",
    () => ({ resolveConcessionStepCompletion: vi.fn() }),
);

vi.mock(
    "../../application/get-amendment-term-context/get-amendment-term-context",
    () => ({ getAmendmentTermContext: vi.fn(async () => ({})) }),
);

import { success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    BgPublicationFormKey,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import { validateConcessionDocuments } from "../../../concession-documents";
import {
    getConcessionAwaitingGazetteConfirmation,
    getConcessionPublicationNav,
    getConcessionPublicationSubmitState,
} from "../../../concession-publication";
import { getConcession } from "../../application/get-concession/get-concession";
import { getConcessionAmendmentView } from "../../application/get-concession-amendment-view/get-concession-amendment-view";
import { resolveConcessionStepCompletion } from "../../application/get-concession-step-completion/concession-step-completion-rules";
import { getConcessionStepCompletion } from "../../application/get-concession-step-completion/get-concession-step-completion";
import { ConcessionStatus } from "../../domain/concession-status";

const requirePermissionsMock = vi.mocked(
    authorizationService.requirePermissions,
);
const getConcessionMock = vi.mocked(getConcession);
const getAmendmentViewMock = vi.mocked(getConcessionAmendmentView);
const validateConcessionDocumentsMock = vi.mocked(validateConcessionDocuments);
const getPublicationNavMock = vi.mocked(getConcessionPublicationNav);
const getPublicationSubmitStateMock = vi.mocked(
    getConcessionPublicationSubmitState,
);
const getAwaitingGazetteMock = vi.mocked(
    getConcessionAwaitingGazetteConfirmation,
);
const resolveStepCompletionMock = vi.mocked(resolveConcessionStepCompletion);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const internalFormKey = BgPublicationFormKey.ZpbOpenConcessionLot;
const awardFormKey = "bg:concession-award-notice";
const internalPublicationId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const awardPublicationId = "019ee082-1de6-7000-a92b-01af505a2bb8";

function buildConcession(
    overrides: Partial<{
        status: ConcessionStatus;
    }> = {},
) {
    return {
        id: concessionId,
        concedentOrganizationId,
        law: "zuchk",
        status: overrides.status ?? ConcessionStatus.Draft,
        isAmendment: false,
        validateForPublication: vi.fn(() => success()),
    };
}

function companionForms() {
    return success({
        forms: [
            {
                formKey: internalFormKey,
                concessionPublicationId: internalPublicationId,
            },
            {
                formKey: awardFormKey,
                concessionPublicationId: awardPublicationId,
            },
        ],
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined as never);
    getAmendmentViewMock.mockResolvedValue({ kind: "none" });
    validateConcessionDocumentsMock.mockResolvedValue(success() as never);
    getAwaitingGazetteMock.mockResolvedValue(null);
    getPublicationNavMock.mockResolvedValue([]);
    getPublicationSubmitStateMock.mockResolvedValue(
        success({ forms: [] }) as never,
    );
});

describe("getConcessionStepCompletion", () => {
    describe("success", () => {
        it("omits a navigation entry that has no publication form status from the completion input", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildConcession() as never);
            getPublicationNavMock.mockResolvedValue([
                { publicationId: internalPublicationId, status: null },
                {
                    publicationId: awardPublicationId,
                    status: PublicationFormStatus.Submitted,
                },
            ] as never);

            // Act
            await getConcessionStepCompletion(concessionId);

            // Assert
            expect(resolveStepCompletionMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    publicationForms: [
                        {
                            publicationId: awardPublicationId,
                            status: PublicationFormStatus.Submitted,
                        },
                    ],
                }),
            );
        });

        it("reports a companion publication as awaited when its internal-only form was submitted alongside the award notice", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(
                buildConcession({
                    status: ConcessionStatus.PendingPublication,
                }) as never,
            );
            getPublicationSubmitStateMock.mockResolvedValue(
                companionForms() as never,
            );
            getPublicationNavMock.mockResolvedValue([
                {
                    publicationId: internalPublicationId,
                    status: PublicationFormStatus.Submitted,
                },
            ] as never);

            // Act
            await getConcessionStepCompletion(concessionId);

            // Assert
            expect(resolveStepCompletionMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    isAwaitingCompanionPublication: true,
                }),
            );
        });

        it("reports no completion for a concession that does not exist, without authorizing", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await getConcessionStepCompletion(concessionId);

            // Assert
            expect(result).toBeNull();
            expect(requirePermissionsMock).not.toHaveBeenCalled();
            expect(resolveStepCompletionMock).not.toHaveBeenCalled();
        });
    });
});
