import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";

const { findByPublicationFormIdMock, applyProcedureAmendmentMock } = vi.hoisted(
    () => ({
        findByPublicationFormIdMock: vi.fn(),
        applyProcedureAmendmentMock: vi.fn(),
    }),
);

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));
vi.mock("../../../procedure", () => ({
    applyProcedureAmendment: applyProcedureAmendmentMock,
}));

const { PublicationFormPublishedApplyProcedureAmendment } = await import(
    "../../application/domain-event-handlers/publication-form-published-apply-procedure-amendment"
);

const publicationFormId = createUuid();
const procedureId = createUuid();

function statusChangedEvent(status: PublicationFormStatus) {
    return {
        payload: { publicationFormId, status },
    } as unknown as PublicationFormStatusChangedEvent;
}

beforeEach(() => {
    vi.clearAllMocks();
    findByPublicationFormIdMock.mockResolvedValue({
        procedureId,
        isCorrigendum: true,
    });
    applyProcedureAmendmentMock.mockResolvedValue({ isSuccess: true });
});

describe("PublicationFormPublishedApplyProcedureAmendment", () => {
    describe("failure", () => {
        it("throws when the published corrigendum cannot be applied back to the original", async () => {
            // Arrange
            applyProcedureAmendmentMock.mockResolvedValue({
                isSuccess: false,
                error: {
                    messageKeyword: "str_procedures_errors_not_in_draft_status",
                },
            });

            // Act
            const act = PublicationFormPublishedApplyProcedureAmendment.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            await expect(act).rejects.toThrow(
                `Applying amendment for procedure ${procedureId} after corrigendum ${publicationFormId} published failed`,
            );
        });
    });

    describe("success", () => {
        it("ignores a status change that is not a publication", async () => {
            // Act
            await PublicationFormPublishedApplyProcedureAmendment.handle(
                statusChangedEvent(PublicationFormStatus.Submitted),
            );

            // Assert
            expect(findByPublicationFormIdMock).not.toHaveBeenCalled();
            expect(applyProcedureAmendmentMock).not.toHaveBeenCalled();
        });

        it("ignores a published notice that is not a corrigendum", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue({
                procedureId,
                isCorrigendum: false,
            });

            // Act
            await PublicationFormPublishedApplyProcedureAmendment.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(applyProcedureAmendmentMock).not.toHaveBeenCalled();
        });

        it("applies the published corrigendum back to the original procedure", async () => {
            // Act
            await PublicationFormPublishedApplyProcedureAmendment.handle(
                statusChangedEvent(PublicationFormStatus.Published),
            );

            // Assert
            expect(applyProcedureAmendmentMock).toHaveBeenCalledWith(
                procedureId,
            );
        });
    });
});
