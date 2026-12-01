import { Readable } from "node:stream";
import { vi } from "vitest";

// --- Centralized module mocks, applied to every integration test file. ---
// The first setup file, so it runs again before every test file: Vitest keeps a
// separate mock registry per test file, and the integration project runs with
// `isolate: false`, which shares one module graph per worker. Test files must
// not call `vi.mock` themselves (see module-test-doubles.ts).

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    revalidateTag: vi.fn(),
}));

// Actions redirect after a successful mutation; the real `redirect` throws
// NEXT_REDIRECT, which would abort the action under test.
vi.mock("next/navigation", async (importActual) => ({
    ...(await importActual<typeof import("next/navigation")>()),
    redirect: (await import("./module-test-doubles")).redirectMock,
}));

// Inject the current test session into the Server Action's internal `await headers()`.
// cookies() is an empty store (better-auth's nextCookies plugin may touch it)
// whose writes are recorded by `cookieSetMock`.
vi.mock("next/headers", () => ({
    headers: async () => (await import("./context")).getCurrentRequestHeaders(),
    cookies: async () => ({
        get: () => undefined,
        getAll: () => [],
        set: (await import("./module-test-doubles")).cookieSetMock,
        delete: () => {},
        has: () => false,
    }),
    draftMode: async () => ({
        isEnabled: false,
        enable: () => {},
        disable: () => {},
    }),
}));

// Never reach real blob storage in tests: CI has no storage server, and the S3
// client would otherwise require endpoint/credential configuration. Bucket
// selection still flows through the real `blobBuckets` map; only the
// network-facing client is faked, returning deterministic, offline values whose
// URLs embed the object key so callers can assert against it.
vi.mock(
    "@/building-blocks/infrastructure/blob-storage",
    async (importActual) => {
        const actual =
            await importActual<
                typeof import("@/building-blocks/infrastructure/blob-storage")
            >();

        const resolveBucketName = (
            bucket: string | { readonly name: string },
        ) => (typeof bucket === "string" ? bucket : bucket.name);

        return {
            ...actual,
            getBlobClient: (): ReturnType<typeof actual.getBlobClient> => ({
                createPresignedUploadUrl: async (input) => {
                    const bucketName = resolveBucketName(input.bucket);

                    return {
                        bucketName,
                        url: `https://blob.test/${bucketName}/${input.key}`,
                    };
                },
                createPresignedDownloadUrl: async (input) =>
                    `https://blob.test/${resolveBucketName(input.bucket)}/${input.key}`,
                getObject: async (input) => ({
                    body: Readable.from(
                        Buffer.from(
                            `content:${resolveBucketName(input.bucket)}/${input.key}`,
                        ),
                    ),
                }),
                putObject: async (input) => ({
                    bucketName: resolveBucketName(input.bucket),
                    checksumSha256: "test-checksum",
                    size: input.contentLength ?? 0,
                }),
                deleteObject: async (input) => {
                    (await import("./context")).capturedBlobDeletions.push({
                        bucket: resolveBucketName(input.bucket),
                        key: input.key,
                    });
                },
                getPublicObjectUrl: (input) =>
                    `https://blob.test/public/${input.key}`,
                checkAvailability: async () => undefined,
            }),
        };
    },
);

// Capture domain events in memory instead of enqueuing to pg-boss.
vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: {
        dispatch: vi.fn(async (event) => {
            (await import("./context")).capturedDomainEvents.push(event);
        }),
        dispatchMany: vi.fn(async (events) => {
            (await import("./context")).capturedDomainEvents.push(...events);
        }),
    },
}));

// Never reach a real SMTP server or the eForms API: CI has neither, and the
// test environment configures no host for them.
vi.mock("@/building-blocks/infrastructure/emails", async (importActual) => {
    const actual =
        await importActual<
            typeof import("@/building-blocks/infrastructure/emails")
        >();
    const { sendEmailMock } = await import("./module-test-doubles");

    return {
        ...actual,
        getEmailService: () => ({ sendEmail: sendEmailMock }),
    };
});

vi.mock(
    "@/building-blocks/publication-forms-shared/infrastructure/eforms/ted-enotice-client",
    async (importActual) => {
        const actual =
            await importActual<
                typeof import("@/building-blocks/publication-forms-shared/infrastructure/eforms/ted-enotice-client")
            >();
        const { validateMock, submitMock, noticeStatusMock, renderNoticeMock } =
            await import("./ted-enotice-client-test-double");

        return {
            ...actual,
            getTedENoticeClient: () => ({
                validate: validateMock,
                submit: submitMock,
                getNoticeStatus: noticeStatusMock,
                renderNotice: renderNoticeMock,
            }),
        };
    },
);

// Background jobs are enqueued to pg-boss, whose schema the test database does
// not carry; tests assert on the enqueue call instead.
vi.mock("@/building-blocks/publication-forms-shared", async (importActual) => ({
    ...(await importActual<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    enqueuePublicationFormDocument: (await import("./module-test-doubles"))
        .enqueuePublicationFormDocumentMock,
}));

vi.mock(
    "@/modules/procedures/features/procedure-publication/application/procedure-corrigendum-notice/procedure-corrigendum-notice-document-job",
    async (importActual) => ({
        ...(await importActual<
            typeof import("@/modules/procedures/features/procedure-publication/application/procedure-corrigendum-notice/procedure-corrigendum-notice-document-job")
        >()),
        enqueueProcedureCorrigendumNoticeDocument: (
            await import("./module-test-doubles")
        ).enqueueProcedureCorrigendumNoticeDocumentMock,
    }),
);

vi.mock(
    "@/workers/procedure-batch-closing-reminder/procedure-batch-closing-reminder-email-job",
    async (importActual) => ({
        ...(await importActual<
            typeof import("@/workers/procedure-batch-closing-reminder/procedure-batch-closing-reminder-email-job")
        >()),
        enqueueProcedureBatchClosingReminderEmails: (
            await import("./module-test-doubles")
        ).enqueueProcedureBatchClosingReminderEmailsMock,
    }),
);

vi.mock(
    "@/workers/subscription-digest/subscription-digest-email-job",
    async (importActual) => ({
        ...(await importActual<
            typeof import("@/workers/subscription-digest/subscription-digest-email-job")
        >()),
        enqueueSubscriptionDigestEmails: (await import("./module-test-doubles"))
            .enqueueSubscriptionDigestEmailsMock,
    }),
);

// Seams a few tests override; each double passes through to the real
// implementation by default.
vi.mock("@/modules/procedures/contract", async (importActual) => ({
    ...(await importActual<typeof import("@/modules/procedures/contract")>()),
    isProcedurePubliclyVisible: (await import("./module-test-doubles"))
        .isProcedurePubliclyVisibleMock,
}));

vi.mock("@/modules/concessions/contract", async (importActual) => ({
    ...(await importActual<typeof import("@/modules/concessions/contract")>()),
    isConcessionPubliclyVisible: (await import("./module-test-doubles"))
        .isConcessionPubliclyVisibleMock,
}));

vi.mock("@/modules/core", async (importActual) => {
    const actual = await importActual<typeof import("@/modules/core")>();
    const {
        getSystemGlobalAdministratorEmailsMock,
        resolveConcedentOrganizationIdsForFilterMock,
    } = await import("./module-test-doubles");

    return {
        ...actual,
        getSystemGlobalAdministratorEmails:
            getSystemGlobalAdministratorEmailsMock,
        resolveConcedentOrganizationIdsForFilter:
            resolveConcedentOrganizationIdsForFilterMock,
    };
});

vi.mock("@/modules/procedures", async (importActual) => ({
    ...(await importActual<typeof import("@/modules/procedures")>()),
    findProcedureBatchesDueForClosingReminder: (
        await import("./module-test-doubles")
    ).findProcedureBatchesDueForClosingReminderMock,
}));

vi.mock(
    "@/building-blocks/application-log/infrastructure/application-log-repository",
    async (importActual) => {
        const actual =
            await importActual<
                typeof import("@/building-blocks/application-log/infrastructure/application-log-repository")
            >();
        const { applicationLogWriteFailure } = await import(
            "./module-test-doubles"
        );

        return {
            ...actual,
            applicationLogRepository: {
                ...actual.applicationLogRepository,
                create: async (
                    entry: Parameters<
                        typeof actual.applicationLogRepository.create
                    >[0],
                ) => {
                    if (applicationLogWriteFailure.isEnabled) {
                        throw new Error(applicationLogWriteFailure.message);
                    }

                    await actual.applicationLogRepository.create(entry);
                },
            },
        };
    },
);

vi.mock(
    "@/building-blocks/infrastructure/publication-numbering/publication-number-sequence-repository",
    async (importActual) => {
        const actual =
            await importActual<
                typeof import("@/building-blocks/infrastructure/publication-numbering/publication-number-sequence-repository")
            >();
        const { allocateOnSequenceCounterTurn } = await import(
            "./sequence-counter-lock"
        );

        return {
            ...actual,
            publicationNumberSequenceRepository: {
                ...actual.publicationNumberSequenceRepository,
                nextValue: (sequenceName: string) =>
                    allocateOnSequenceCounterTurn(() =>
                        actual.publicationNumberSequenceRepository.nextValue(
                            sequenceName,
                        ),
                    ),
            },
        };
    },
);
