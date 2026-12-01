import { beforeEach, describe, expect, it, vi } from "vitest";

const { diffConcessionBasicDataMock, diffConcessionDocumentsMock } = vi.hoisted(
    () => ({
        diffConcessionBasicDataMock: vi.fn(),
        diffConcessionDocumentsMock: vi.fn(),
    }),
);

vi.mock("../../logic/basic-data-diff", () => ({
    diffConcessionBasicData: diffConcessionBasicDataMock,
}));

vi.mock("../../logic/documents-diff", () => ({
    diffConcessionDocuments: diffConcessionDocumentsMock,
}));

import { buildConcessionAmendmentComparison } from "../../logic/build-concession-amendment-comparison";
import type { ConcessionAmendmentComparisonData } from "../../logic/concession-amendment-comparison-data";

const header = {
    concessionName: "Harbour concession",
    publicationNumber: "2026-PN-100",
    concedentName: "Acme Municipality",
};
const originalBasicData = { concessionName: "original" };
const amendmentBasicData = { concessionName: "amendment" };
const originalDocuments = [{ id: "doc-original" }];
const amendmentDocuments = [{ id: "doc-amendment" }];
const data = {
    header,
    originalBasicData,
    amendmentBasicData,
    originalDocuments,
    amendmentDocuments,
} as unknown as ConcessionAmendmentComparisonData;
const locale = "en";
const generatedAt = new Date("2026-05-10T09:30:00.000Z");
const translate = (keyword: string) => `translated:${keyword}`;

const basicDataDiff = {
    hasChanges: true,
    fieldDiffs: [{ label: "name", oldValue: "a", newValue: "b" }],
    listDiffs: [{ label: "places", added: ["Sofia"], removed: [] }],
};
const documentsDiff = {
    hasChanges: true,
    typeGroups: [
        {
            typeLabel: "Contract",
            changes: [
                {
                    kind: "added",
                    name: "annex.pdf",
                    description: "Annex",
                },
            ],
        },
    ],
};

beforeEach(() => {
    vi.clearAllMocks();
    diffConcessionBasicDataMock.mockReturnValue(basicDataDiff);
    diffConcessionDocumentsMock.mockReturnValue(documentsDiff);
});

describe("buildConcessionAmendmentComparison", () => {
    describe("success", () => {
        it("diffs both snapshots and composes the header, generation time and both diffs into the view", () => {
            // Act
            const view = buildConcessionAmendmentComparison(
                data,
                locale,
                translate,
                generatedAt,
            );

            // Assert
            expect(diffConcessionBasicDataMock).toHaveBeenCalledWith({
                original: originalBasicData,
                amendment: amendmentBasicData,
                locale,
                translate,
            });
            expect(diffConcessionDocumentsMock).toHaveBeenCalledWith({
                original: originalDocuments,
                amendment: amendmentDocuments,
                translate,
            });
            expect(view).toEqual({
                header,
                generatedAt,
                basicData: {
                    hasChanges: true,
                    fieldDiffs: basicDataDiff.fieldDiffs,
                    listDiffs: basicDataDiff.listDiffs,
                },
                documents: {
                    hasChanges: true,
                    typeGroups: documentsDiff.typeGroups,
                },
            });
        });
    });
});
