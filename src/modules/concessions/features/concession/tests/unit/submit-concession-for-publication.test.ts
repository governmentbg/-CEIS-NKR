import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { writeLogMock } = vi.hoisted(() => ({ writeLogMock: vi.fn() }));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: {
        submitConcessionForPublication: "submit-concession-for-publication",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "../../application/validate-concession-for-publishing/validate-concession-for-publishing",
    () => ({
        validateConcessionForPublishing: vi.fn(),
    }),
);

vi.mock("../../../concession-publication", () => ({
    submitConcessionPublicationSet: vi.fn(),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { submitConcessionPublicationSet } from "../../../concession-publication";
import * as procedureBatchClosing from "../../application/is-concession-awaiting-procedure-batch-closing/is-concession-awaiting-procedure-batch-closing";
import { submitConcessionForPublication } from "../../application/submit-concession-for-publication/submit-concession-for-publication";
import { validateConcessionForPublishing } from "../../application/validate-concession-for-publishing/validate-concession-for-publishing";

const validateConcessionForPublishingMock = vi.mocked(
    validateConcessionForPublishing,
);
const submitConcessionPublicationSetMock = vi.mocked(
    submitConcessionPublicationSet,
);

const concessionPublicationId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const noticeAuthorEmail = "author@example.test";

function buildDraftConcession(
    overrides: { isAmendment?: boolean; beginPublication?: () => unknown } = {},
) {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb7",
        origin: "procedure",
        isAmendment: overrides.isAmendment ?? false,
        ensureInDraftStatus: vi.fn(() => success()),
        beginPublication: vi.fn(
            overrides.beginPublication ?? (() => success()),
        ),
    };
}

function validPublishingChecklist() {
    return {
        isValid: true,
        publicationForm: success({
            forms: [{ concessionPublicationId }],
        }),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(
        procedureBatchClosing,
        "isConcessionAwaitingProcedureBatchClosing",
    ).mockResolvedValue(false);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("submitConcessionForPublication", () => {
    describe("failure", () => {
        it("refuses an amendment, which publishes through its own flow", async () => {
            // Arrange
            const concession = buildDraftConcession({ isAmendment: true });

            // Act
            const result = await submitConcessionForPublication({
                concession: concession as never,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentCannotGoLive,
            );
            expect(validateConcessionForPublishingMock).not.toHaveBeenCalled();
            expect(submitConcessionPublicationSetMock).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal to begin publication without handing the forms over", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.amendmentCannotGoLive,
            });
            const concession = buildDraftConcession({
                beginPublication: () => refusal,
            });
            validateConcessionForPublishingMock.mockResolvedValue(
                validPublishingChecklist() as never,
            );

            // Act
            const result = await submitConcessionForPublication({
                concession: concession as never,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(refusal);
            expect(submitConcessionPublicationSetMock).not.toHaveBeenCalled();
        });

        it("returns the hand-over failure when the publication set cannot be submitted", async () => {
            // Arrange
            const handOverFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.amendmentCannotGoLive,
            });
            const concession = buildDraftConcession();
            validateConcessionForPublishingMock.mockResolvedValue(
                validPublishingChecklist() as never,
            );
            submitConcessionPublicationSetMock.mockResolvedValue(
                handOverFailure as never,
            );

            // Act
            const result = await submitConcessionForPublication({
                concession: concession as never,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(handOverFailure);
            expect(concession.beginPublication).toHaveBeenCalledTimes(1);
        });
    });
});
