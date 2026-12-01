import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";

const { findByPublicationFormIdMock, returnProcedureToDraftMock } = vi.hoisted(
    () => ({
        findByPublicationFormIdMock: vi.fn(),
        returnProcedureToDraftMock: vi.fn(),
    }),
);

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
    },
}));
vi.mock("../../../procedure", () => ({
    returnProcedureToDraft: returnProcedureToDraftMock,
}));

const { PublicationFormFailedReturnProcedureToDraft } = await import(
    "../../application/domain-event-handlers/publication-form-failed-return-procedure-to-draft"
);

const publicationFormId = createUuid();
const procedureId = createUuid();

function statusChangedEvent(
    payload: Partial<PublicationFormStatusChangedEvent["payload"]>,
): PublicationFormStatusChangedEvent {
    return {
        payload: {
            publicationFormId,
            status: PublicationFormStatus.Draft,
            ...payload,
        },
    } as unknown as PublicationFormStatusChangedEvent;
}

beforeEach(() => {
    vi.clearAllMocks();
    findByPublicationFormIdMock.mockResolvedValue({ procedureId });
    returnProcedureToDraftMock.mockResolvedValue({ isSuccess: true });
});

describe("PublicationFormFailedReturnProcedureToDraft", () => {
    describe("failure", () => {
        it("throws when the procedure cannot return to draft after a failed publication", async () => {
            // Arrange
            returnProcedureToDraftMock.mockResolvedValue({
                isSuccess: false,
                error: {
                    messageKeyword: "str_procedures_errors_not_in_draft_status",
                },
            });

            // Act
            const act = PublicationFormFailedReturnProcedureToDraft.handle(
                statusChangedEvent({
                    status: PublicationFormStatus.PublicationFailed,
                }),
            );

            // Assert
            await expect(act).rejects.toThrow(
                `Returning procedure ${procedureId} to draft after publication failure of form ${publicationFormId} failed`,
            );
        });
    });

    describe("success", () => {
        it("ignores a status change that is not a failed publication attempt", async () => {
            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                statusChangedEvent({
                    status: PublicationFormStatus.ReadyToSubmit,
                    previousStatus: undefined,
                }),
            );

            // Assert
            expect(findByPublicationFormIdMock).not.toHaveBeenCalled();
            expect(returnProcedureToDraftMock).not.toHaveBeenCalled();
        });

        it("does nothing when the publication form has no procedure link", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                statusChangedEvent({
                    status: PublicationFormStatus.PublicationFailed,
                }),
            );

            // Assert
            expect(returnProcedureToDraftMock).not.toHaveBeenCalled();
        });

        it("returns the procedure to draft after its publication failed", async () => {
            // Act
            await PublicationFormFailedReturnProcedureToDraft.handle(
                statusChangedEvent({
                    status: PublicationFormStatus.PublicationFailed,
                }),
            );

            // Assert
            expect(returnProcedureToDraftMock).toHaveBeenCalledWith(
                procedureId,
            );
        });
    });
});
