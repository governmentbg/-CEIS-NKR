import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../concession", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../concession")>()),
    getConcession: vi.fn(),
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { getFirstSectionId: vi.fn() },
    }),
);
vi.mock(
    "../../infrastructure/concession-execution-info-read-only-repository",
    () => ({
        concessionExecutionInfoReadOnlyRepository: {
            findListByConcessionId: vi.fn(),
        },
    }),
);

import { failureKind } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { getConcession } from "../../../concession";
import { getConcessionExecutionInfoList } from "../../application/get-concession-execution-info-list/get-concession-execution-info-list";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import {
    buildConcession,
    fixtureConcedentOrganizationId,
    fixtureConcessionId,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const getConcessionMock = vi.mocked(getConcession);
const findListMock = vi.mocked(
    concessionExecutionInfoReadOnlyRepository.findListByConcessionId,
);
const getFirstSectionIdMock = vi.mocked(
    publicationFormService.getFirstSectionId,
);

const createdAt = new Date("2026-10-01T08:00:00.000Z");
const publishedAt = new Date("2026-10-10T08:00:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
    getFirstSectionIdMock.mockResolvedValue("section-1");
});

describe("getConcessionExecutionInfoList", () => {
    describe("success", () => {
        it("lists the reports of the concession with their first section and whether each can still be deleted", async () => {
            // Arrange
            const concession = buildConcession();
            getConcessionMock.mockResolvedValue(concession);
            findListMock.mockResolvedValue([
                {
                    id: fixtureExecutionInfoId,
                    publicationFormId: fixturePublicationFormId,
                    reportingYear: fixtureReportingYear,
                    status: PublicationFormStatus.Draft,
                    createdAt,
                    publishedAt: null,
                },
                {
                    id: "019ee082-1de6-7000-a92b-01af505a2bc2",
                    publicationFormId: "019ee082-1de6-7000-a92b-01af505a2bd2",
                    reportingYear: fixtureReportingYear - 1,
                    status: PublicationFormStatus.Published,
                    createdAt,
                    publishedAt,
                },
            ]);

            // Act
            const result =
                await getConcessionExecutionInfoList(fixtureConcessionId);

            // Assert
            expect(findListMock).toHaveBeenCalledWith(fixtureConcessionId);
            expect(getFirstSectionIdMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
            );
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    concessionId: fixtureConcessionId,
                    concedentOrganizationId: fixtureConcedentOrganizationId,
                    canCreate: true,
                    items: [
                        {
                            executionInfoId: fixtureExecutionInfoId,
                            reportingYear: fixtureReportingYear,
                            status: PublicationFormStatus.Draft,
                            createdAt,
                            publishedAt: null,
                            firstSectionId: "section-1",
                            isDeletable: true,
                        },
                        {
                            executionInfoId:
                                "019ee082-1de6-7000-a92b-01af505a2bc2",
                            reportingYear: fixtureReportingYear - 1,
                            status: PublicationFormStatus.Published,
                            createdAt,
                            publishedAt,
                            firstSectionId: "section-1",
                            isDeletable: false,
                        },
                    ],
                },
            });
        });
    });

    describe("failure", () => {
        it("returns not found without listing the reports when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result =
                await getConcessionExecutionInfoList(fixtureConcessionId);

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.notFound },
            });
            expect(findListMock).not.toHaveBeenCalled();
        });
    });
});
