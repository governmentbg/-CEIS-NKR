import { vi } from "vitest";

import type { SendTemplatedEmailInput } from "@/building-blocks/infrastructure/emails";

// Doubles behind the module mocks registered in mocks.ts. Integration files
// share one module graph per worker (`isolate: false`), so a `vi.mock` declared
// in a test file would miss modules an earlier file already loaded and leak
// into the files after it. Test files drive these doubles instead, and setup.ts
// resets them before every test. Doubles of behaviour most tests rely on pass
// through to the real implementation until a test overrides them.

type PublicationFormsShared =
    typeof import("@/building-blocks/publication-forms-shared");
type ProceduresContract = typeof import("@/modules/procedures/contract");
type ConcessionsContract = typeof import("@/modules/concessions/contract");
type CoreModule = typeof import("@/modules/core");
type ProceduresModule = typeof import("@/modules/procedures");
type ProcedureBatchClosingReminderEmailJob =
    typeof import("@/workers/procedure-batch-closing-reminder/procedure-batch-closing-reminder-email-job");
type SubscriptionDigestEmailJob =
    typeof import("@/workers/subscription-digest/subscription-digest-email-job");
type ProcedureCorrigendumNoticeDocumentJob =
    typeof import("@/modules/procedures/features/procedure-publication/application/procedure-corrigendum-notice/procedure-corrigendum-notice-document-job");

export const redirectMock = vi.fn();

export const cookieSetMock = vi.fn();

export const sendEmailMock = vi.fn(
    async (_input: SendTemplatedEmailInput): Promise<void> => {},
);

export const enqueuePublicationFormDocumentMock =
    vi.fn<PublicationFormsShared["enqueuePublicationFormDocument"]>();

export const enqueueProcedureCorrigendumNoticeDocumentMock =
    vi.fn<
        ProcedureCorrigendumNoticeDocumentJob["enqueueProcedureCorrigendumNoticeDocument"]
    >();

export const enqueueProcedureBatchClosingReminderEmailsMock =
    vi.fn<
        ProcedureBatchClosingReminderEmailJob["enqueueProcedureBatchClosingReminderEmails"]
    >();

export const enqueueSubscriptionDigestEmailsMock =
    vi.fn<SubscriptionDigestEmailJob["enqueueSubscriptionDigestEmails"]>();

export const isProcedurePubliclyVisibleMock = vi.fn<
    ProceduresContract["isProcedurePubliclyVisible"]
>(async (...args) =>
    (
        await vi.importActual<ProceduresContract>(
            "@/modules/procedures/contract",
        )
    ).isProcedurePubliclyVisible(...args),
);

export const isConcessionPubliclyVisibleMock = vi.fn<
    ConcessionsContract["isConcessionPubliclyVisible"]
>(async (...args) =>
    (
        await vi.importActual<ConcessionsContract>(
            "@/modules/concessions/contract",
        )
    ).isConcessionPubliclyVisible(...args),
);

export const getSystemGlobalAdministratorEmailsMock = vi.fn<
    CoreModule["getSystemGlobalAdministratorEmails"]
>(async (...args) =>
    (
        await vi.importActual<CoreModule>("@/modules/core")
    ).getSystemGlobalAdministratorEmails(...args),
);

export const resolveConcedentOrganizationIdsForFilterMock = vi.fn<
    CoreModule["resolveConcedentOrganizationIdsForFilter"]
>(async (...args) =>
    (
        await vi.importActual<CoreModule>("@/modules/core")
    ).resolveConcedentOrganizationIdsForFilter(...args),
);

export const findProcedureBatchesDueForClosingReminderMock = vi.fn<
    ProceduresModule["findProcedureBatchesDueForClosingReminder"]
>(async (...args) =>
    (
        await vi.importActual<ProceduresModule>("@/modules/procedures")
    ).findProcedureBatchesDueForClosingReminder(...args),
);

export const applicationLogWriteFailure = {
    isEnabled: false,
    message: "The application log entry could not be written.",
};

export function resetModuleTestDoubles(): void {
    for (const mock of [
        redirectMock,
        cookieSetMock,
        sendEmailMock,
        enqueuePublicationFormDocumentMock,
        enqueueProcedureCorrigendumNoticeDocumentMock,
        enqueueProcedureBatchClosingReminderEmailsMock,
        enqueueSubscriptionDigestEmailsMock,
        isProcedurePubliclyVisibleMock,
        isConcessionPubliclyVisibleMock,
        getSystemGlobalAdministratorEmailsMock,
        resolveConcedentOrganizationIdsForFilterMock,
        findProcedureBatchesDueForClosingReminderMock,
    ]) {
        mock.mockReset();
    }
    applicationLogWriteFailure.isEnabled = false;
}
