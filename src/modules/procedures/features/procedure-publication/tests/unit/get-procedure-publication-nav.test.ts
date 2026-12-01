import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import type { Procedure } from "../../../procedure";

const {
    getProcedureMock,
    requirePermissionsMock,
    resolveLinksMock,
    getFormOutlineMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    requirePermissionsMock: vi.fn(),
    resolveLinksMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
}));

vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { requirePermissions: requirePermissionsMock },
    }),
);
vi.mock("../../application/resolve-procedure-publication-links", () => ({
    resolveProcedurePublicationLinks: resolveLinksMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { getFormOutline: getFormOutlineMock },
    }),
);

const { getProcedurePublicationNav } = await import(
    "../../application/get-procedure-publication-nav/get-procedure-publication-nav"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const publicationId = createUuid();
const publicationFormId = createUuid();
const procedure = {
    id: procedureId,
    concedentOrganizationId,
} as unknown as Procedure;

function link() {
    return { id: publicationId, publicationFormId, kind: "concession_notice" };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(procedure);
    resolveLinksMock.mockResolvedValue({ links: [link()] });
    getFormOutlineMock.mockResolvedValue(
        success({
            formKey: "ted:cn-19",
            status: PublicationFormStatus.Draft,
            sections: [],
        }),
    );
});

describe("getProcedurePublicationNav", () => {
    describe("success", () => {
        it("returns no navigation when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const nav = await getProcedurePublicationNav(procedureId);

            // Assert
            expect(nav).toEqual([]);
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("lists a publication whose form cannot be outlined as unavailable", async () => {
            // Arrange
            getFormOutlineMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: str.procedures.errors.notFound,
                }),
            );

            // Act
            const nav = await getProcedurePublicationNav(procedureId);

            // Assert
            expect(nav).toEqual([
                {
                    publicationId,
                    formTitleKeyword: str.procedures.detail.nav.publicationForm,
                    isAvailable: false,
                    status: null,
                    statusKeyword: null,
                    sections: [],
                },
            ]);
        });

        it("lists an available publication with its form outline", async () => {
            // Act
            const nav = await getProcedurePublicationNav(procedureId);

            // Assert
            expect(requirePermissionsMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    organizationId: concedentOrganizationId,
                }),
            );
            expect(nav).toHaveLength(1);
            expect(nav[0]).toMatchObject({
                publicationId,
                formTitleKeyword: str.procedures.publication.formNames.tedCn19,
                isAvailable: true,
                status: PublicationFormStatus.Draft,
                sections: [],
            });
        });

        it("returns no navigation when the procedure has no publications", async () => {
            // Arrange
            resolveLinksMock.mockResolvedValue({ links: [] });

            // Act
            const nav = await getProcedurePublicationNav(procedureId);

            // Assert
            expect(nav).toEqual([]);
            expect(getFormOutlineMock).not.toHaveBeenCalled();
        });
    });
});
