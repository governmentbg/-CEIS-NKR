import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
} from "@/building-blocks/publication-forms-shared";

const {
    findForUpdateMock,
    stampPublishedIdentityMock,
    getPublishedNoticeReferenceMock,
    openProcedureSubmissionMock,
} = vi.hoisted(() => ({
    findForUpdateMock: vi.fn(),
    stampPublishedIdentityMock: vi.fn(),
    getPublishedNoticeReferenceMock: vi.fn(),
    openProcedureSubmissionMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            getPublishedNoticeReference: getPublishedNoticeReferenceMock,
        },
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormIdForUpdate: findForUpdateMock,
        stampPublishedIdentity: stampPublishedIdentityMock,
    },
}));
vi.mock("../../../procedure", () => ({
    openProcedureSubmission: openProcedureSubmissionMock,
}));

const { PublicationFormPublishedOpenProcedureSubmission } = await import(
    "../../application/domain-event-handlers/publication-form-published-open-procedure-submission"
);

const publicationFormId = createUuid();
const procedureId = createUuid();
const publishedAt = "2026-10-10T09:00:00.000Z";
const now = new Date("2026-10-14T12:00:00.000Z");

function buildLinkRow(overrides: { isCorrigendum?: boolean } = {}) {
    return {
        procedureId,
        formKey: "ted:cn-19",
        publicationNumber: null,
        isCorrigendum: false,
        stampPublishedIdentity: vi.fn(),
        ...overrides,
    };
}

function publishedEvent(payloadOverrides: { publishedAt?: string } = {}) {
    return {
        payload: {
            publicationFormId,
            status: PublicationFormStatus.Published,
            publishedAt,
            ...payloadOverrides,
        },
    } as unknown as PublicationFormStatusChangedEvent;
}

beforeEach(() => {
    vi.clearAllMocks();
    findForUpdateMock.mockResolvedValue(buildLinkRow());
    getPublishedNoticeReferenceMock.mockResolvedValue(null);
    openProcedureSubmissionMock.mockResolvedValue({ isSuccess: true });
});

afterEach(() => {
    vi.useRealTimers();
});

describe("PublicationFormPublishedOpenProcedureSubmission", () => {
    describe("failure", () => {
        it("throws when the procedure cannot open for submissions after publication", async () => {
            // Arrange
            openProcedureSubmissionMock.mockResolvedValue({
                isSuccess: false,
                error: {
                    messageKeyword: "str_procedures_errors_not_in_draft_status",
                },
            });

            // Act
            const act = PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent(),
            );

            // Assert
            await expect(act).rejects.toThrow(
                `Opening procedure ${procedureId} for submissions after publication of form ${publicationFormId} failed`,
            );
        });
    });

    describe("success", () => {
        it("ignores a status change that is not a publication", async () => {
            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle({
                payload: {
                    publicationFormId,
                    status: PublicationFormStatus.Submitted,
                },
            } as unknown as PublicationFormStatusChangedEvent);

            // Assert
            expect(findForUpdateMock).not.toHaveBeenCalled();
            expect(openProcedureSubmissionMock).not.toHaveBeenCalled();
        });

        it("does nothing when the publication form has no procedure publication", async () => {
            // Arrange
            findForUpdateMock.mockResolvedValue(null);

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent(),
            );

            // Assert
            expect(openProcedureSubmissionMock).not.toHaveBeenCalled();
            expect(stampPublishedIdentityMock).not.toHaveBeenCalled();
        });

        it("opens the procedure at the publication date without stamping when no reference is known", async () => {
            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent(),
            );

            // Assert
            expect(stampPublishedIdentityMock).not.toHaveBeenCalled();
            expect(openProcedureSubmissionMock).toHaveBeenCalledWith(
                procedureId,
                new Date(publishedAt),
            );
        });

        it("stamps the published identity onto the link row before opening the procedure", async () => {
            // Arrange
            const linkRow = buildLinkRow();
            findForUpdateMock.mockResolvedValue(linkRow);
            getPublishedNoticeReferenceMock.mockResolvedValue({
                noticeIdentifier: "notice-1",
                publicationNumber: "PN-2026-1",
            });

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent(),
            );

            // Assert
            expect(linkRow.stampPublishedIdentity).toHaveBeenCalledWith(
                "notice-1",
                "PN-2026-1",
                null,
            );
            expect(stampPublishedIdentityMock).toHaveBeenCalledWith(linkRow);
            expect(openProcedureSubmissionMock).toHaveBeenCalledTimes(1);
        });

        it("opens the procedure at the current time when the notice carries no publication date", async () => {
            // Arrange
            vi.useFakeTimers();
            vi.setSystemTime(now);
            const event = {
                payload: {
                    publicationFormId,
                    status: PublicationFormStatus.Published,
                },
            } as unknown as PublicationFormStatusChangedEvent;

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(event);

            // Assert
            expect(openProcedureSubmissionMock).toHaveBeenCalledWith(
                procedureId,
                now,
            );
        });

        it("does not open submissions for a corrigendum after stamping its identity", async () => {
            // Arrange
            const corrigendumRow = buildLinkRow({ isCorrigendum: true });
            findForUpdateMock.mockResolvedValue(corrigendumRow);
            getPublishedNoticeReferenceMock.mockResolvedValue({
                noticeIdentifier: "notice-2",
                publicationNumber: "PN-2026-2",
            });

            // Act
            await PublicationFormPublishedOpenProcedureSubmission.handle(
                publishedEvent(),
            );

            // Assert
            expect(stampPublishedIdentityMock).toHaveBeenCalledWith(
                corrigendumRow,
            );
            expect(openProcedureSubmissionMock).not.toHaveBeenCalled();
        });
    });
});
