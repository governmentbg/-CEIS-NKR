import { beforeEach, describe, expect, it, vi } from "vitest";
import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationPermissions } from "@/building-blocks/infrastructure/authorization";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { buildConcession } from "./concession-publication-fixtures";

const {
    getConcessionMock,
    requirePermissionsMock,
    resolveLinksMock,
    getFormOutlineMock,
} = vi.hoisted(() => ({
    getConcessionMock: vi.fn(),
    requirePermissionsMock: vi.fn(),
    resolveLinksMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

vi.mock("@/building-blocks/infrastructure/authorization", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/authorization")
    >()),
    authorizationService: { requirePermissions: requirePermissionsMock },
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { getFormOutline: getFormOutlineMock },
}));

vi.mock("../../application/resolve-concession-publication-links", () => ({
    resolveConcessionPublicationLinks: resolveLinksMock,
}));

const { getConcessionPublicationNav } = await import(
    "../../application/get-concession-publication-nav/get-concession-publication-nav"
);

const concession = buildConcession();

function link(formKey: ConcessionPublicationFormKey) {
    return {
        id: createUuid(),
        concessionId: concession.id,
        publicationFormId: createUuid(),
        formKey,
        kind: ConcessionPublicationKind.AwardNotice,
        publicationNumber: null,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getConcessionMock.mockResolvedValue(concession);
    requirePermissionsMock.mockResolvedValue(undefined);
});

describe("getConcessionPublicationNav", () => {
    describe("success", () => {
        it("returns a navigation entry per linked form, with its outline and status", async () => {
            // Arrange
            const awardLink = link(
                ConcessionPublicationFormKey.BgZkAwardNotice,
            );
            resolveLinksMock.mockResolvedValue({ links: [awardLink] });
            const sections = [{ id: "section-1" }];
            getFormOutlineMock.mockResolvedValue(
                success({
                    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                    status: PublicationFormStatus.Draft,
                    sections,
                }),
            );

            // Act
            const nav = await getConcessionPublicationNav(concession.id);

            // Assert
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                organizationId: concession.concedentOrganizationId,
                permissions: {
                    concessions: [authorizationPermissions.concessions.manage],
                },
            });
            expect(resolveLinksMock).toHaveBeenCalledWith(concession);
            expect(getFormOutlineMock).toHaveBeenCalledWith(
                awardLink.publicationFormId,
            );
            expect(nav).toEqual([
                {
                    publicationId: awardLink.id,
                    formTitleKeyword:
                        str.concessions.publication.formNames.bgAwardNotice,
                    isAvailable: true,
                    status: PublicationFormStatus.Draft,
                    statusKeyword: str.publicationForms.statuses.draft,
                    sections,
                },
            ]);
        });

        it("marks a form whose outline cannot be read as unavailable", async () => {
            // Arrange
            const awardLink = link(
                ConcessionPublicationFormKey.BgZkAwardNotice,
            );
            resolveLinksMock.mockResolvedValue({ links: [awardLink] });
            getFormOutlineMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: "publicationForm.missing",
                }),
            );

            // Act
            const nav = await getConcessionPublicationNav(concession.id);

            // Assert
            expect(nav).toEqual([
                {
                    publicationId: awardLink.id,
                    formTitleKeyword:
                        str.concessions.publication.formNames.bgAwardNotice,
                    isAvailable: false,
                    status: null,
                    statusKeyword: null,
                    sections: [],
                },
            ]);
        });

        it("returns an empty navigation when the concession has no publication links", async () => {
            // Arrange
            resolveLinksMock.mockResolvedValue({ links: [] });

            // Act
            const nav = await getConcessionPublicationNav(concession.id);

            // Assert
            expect(nav).toEqual([]);
            expect(getFormOutlineMock).not.toHaveBeenCalled();
        });

        it("returns an empty navigation when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const nav = await getConcessionPublicationNav(concession.id);

            // Assert
            expect(nav).toEqual([]);
            expect(requirePermissionsMock).not.toHaveBeenCalled();
            expect(resolveLinksMock).not.toHaveBeenCalled();
        });
    });
});
