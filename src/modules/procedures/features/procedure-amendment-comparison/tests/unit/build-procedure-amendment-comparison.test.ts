import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { buildProcedureAmendmentComparison } from "../../logic/build-procedure-amendment-comparison";

const { diffBasicDataMock, diffDocumentsMock, diffPublicationFormAnswersMock } =
    vi.hoisted(() => ({
        diffBasicDataMock: vi.fn(),
        diffDocumentsMock: vi.fn(),
        diffPublicationFormAnswersMock: vi.fn(),
    }));

vi.mock("../../logic/basic-data-diff", () => ({
    diffProcedureBasicData: diffBasicDataMock,
}));
vi.mock("../../logic/documents-diff", () => ({
    diffProcedureDocuments: diffDocumentsMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        diffPublicationFormAnswers: diffPublicationFormAnswersMock,
    }),
);

const generatedAt = new Date("2026-10-14T12:00:00.000Z");
const translate = (keyword: string) => keyword;
const header = {
    concessionName: "Coastal parking",
    publicationNumber: "PN-1",
    concedentName: "Municipality of Burgas",
};
const answers = {
    formKey: "ted:cn-19",
    providerVersion: "1.14.0",
    values: {},
    repeatableInstances: {},
};
const schema = { formKey: "ted:cn-19" };
const publicationEntries = [{ path: "BT-21" }];

function comparisonData(
    overrides: Partial<
        Parameters<typeof buildProcedureAmendmentComparison>[0]
    > = {},
) {
    return {
        header,
        originalBasicData: { id: createUuid() },
        amendmentBasicData: { id: createUuid() },
        originalPublicationAnswers: answers,
        amendmentPublicationAnswers: answers,
        publicationFormSchema: schema,
        originalDocuments: [],
        amendmentDocuments: [],
        ...overrides,
    } as unknown as Parameters<typeof buildProcedureAmendmentComparison>[0];
}

beforeEach(() => {
    vi.clearAllMocks();
    diffBasicDataMock.mockReturnValue({
        hasChanges: false,
        fieldDiffs: [],
        listDiffs: [],
        awardCriteria: { added: [], removed: [], weightChanged: [] },
        businessActivities: { added: [], removed: [], changed: [] },
    });
    diffDocumentsMock.mockReturnValue({ hasChanges: false, typeGroups: [] });
    diffPublicationFormAnswersMock.mockReturnValue({
        entries: publicationEntries,
    });
});

describe("buildProcedureAmendmentComparison", () => {
    describe("success", () => {
        it("reports the publication form as not started when the original has no answers", () => {
            // Arrange
            const data = comparisonData({ originalPublicationAnswers: null });

            // Act
            const view = buildProcedureAmendmentComparison(
                data,
                "bg",
                translate,
                generatedAt,
            );

            // Assert
            expect(view.publicationForm).toEqual({
                notStarted: true,
                hasChanges: false,
                entries: [],
            });
            expect(diffPublicationFormAnswersMock).not.toHaveBeenCalled();
        });

        it("reports the publication form as not started when the amendment has no answers", () => {
            // Arrange
            const data = comparisonData({ amendmentPublicationAnswers: null });

            // Act
            const view = buildProcedureAmendmentComparison(
                data,
                "bg",
                translate,
                generatedAt,
            );

            // Assert
            expect(view.publicationForm.notStarted).toBe(true);
            expect(diffPublicationFormAnswersMock).not.toHaveBeenCalled();
        });

        it("reports the publication form as not started when no schema is available", () => {
            // Arrange
            const data = comparisonData({ publicationFormSchema: null });

            // Act
            const view = buildProcedureAmendmentComparison(
                data,
                "bg",
                translate,
                generatedAt,
            );

            // Assert
            expect(view.publicationForm.notStarted).toBe(true);
            expect(diffPublicationFormAnswersMock).not.toHaveBeenCalled();
        });

        it("diffs the publication form answers when both sides have started it", () => {
            // Arrange
            const data = comparisonData();

            // Act
            const view = buildProcedureAmendmentComparison(
                data,
                "bg",
                translate,
                generatedAt,
            );

            // Assert
            expect(diffPublicationFormAnswersMock).toHaveBeenCalledWith({
                schema,
                oldAnswers: answers,
                newAnswers: answers,
                locale: "bg",
                translate,
            });
            expect(view.publicationForm).toEqual({
                notStarted: false,
                hasChanges: true,
                entries: publicationEntries,
            });
        });

        it("assembles the header, generation time and the basic data and document diffs", () => {
            // Act
            const view = buildProcedureAmendmentComparison(
                comparisonData(),
                "bg",
                translate,
                generatedAt,
            );

            // Assert
            expect(view.header).toEqual(header);
            expect(view.generatedAt).toBe(generatedAt);
            expect(view.basicData).toEqual({
                hasChanges: false,
                fieldDiffs: [],
                listDiffs: [],
                awardCriteriaAdded: [],
                awardCriteriaRemoved: [],
                awardCriteriaWeightChanged: [],
                businessActivitiesAdded: [],
                businessActivitiesRemoved: [],
                businessActivitiesChanged: [],
            });
            expect(view.documents).toEqual({
                hasChanges: false,
                typeGroups: [],
            });
        });
    });
});
