import { describe, expect, it } from "vitest";

import type { Translator } from "@/building-blocks/application/localization";
import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared";
import {
    type PublicationFormNode,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    type BuildProcedureCorrigendumNoticeViewModelInput,
    buildProcedureCorrigendumNoticeViewModel,
} from "../../documents/procedure-corrigendum-notice-view-model";

const translate: Translator = (key, values) =>
    values ? `${key}(${JSON.stringify(values)})` : key;

function textNode(id: string): PublicationFormNode {
    return {
        id,
        fieldType: "text",
        label: `${id}-label`,
        repeatable: false,
        readOnly: false,
    };
}

const schema: PublicationFormSchema = {
    formKey: "bg:bgp001",
    providerVersion: "1",
    sections: [
        {
            id: "1",
            label: "grantor-section",
            pointNumber: "1",
            repeatable: false,
            children: [
                {
                    kind: "section",
                    section: {
                        id: "1.1",
                        label: "grantor",
                        pointNumber: "1.1",
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "grantorType" }],
                    },
                },
                {
                    kind: "section",
                    section: {
                        id: "1.2",
                        label: "address",
                        pointNumber: "1.2",
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "settlement" }],
                    },
                },
                {
                    kind: "section",
                    section: {
                        id: "1.3",
                        label: "office",
                        pointNumber: "1.3",
                        repeatable: false,
                        children: [
                            {
                                kind: "node",
                                nodeId: "additionalInformationOffice.name",
                            },
                            {
                                kind: "node",
                                nodeId: "additionalInformationOffice.addressType",
                            },
                            {
                                kind: "section",
                                section: {
                                    id: "additionalInformationOffice.address",
                                    label: "office-address",
                                    pointNumber: "1.3.2",
                                    repeatable: false,
                                    children: [
                                        {
                                            kind: "node",
                                            nodeId: "additionalInformationOffice.address.settlement",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
        {
            id: "2",
            label: "concession-section",
            pointNumber: "2",
            repeatable: false,
            children: [
                {
                    kind: "section",
                    section: {
                        id: "2-a",
                        label: "subject-tab",
                        repeatable: false,
                        children: [
                            {
                                kind: "section",
                                section: {
                                    id: "2.1",
                                    label: "name",
                                    pointNumber: "2.1",
                                    repeatable: false,
                                    children: [
                                        {
                                            kind: "node",
                                            nodeId: "concessionName",
                                        },
                                    ],
                                },
                            },
                            {
                                kind: "section",
                                section: {
                                    id: "2.2.1",
                                    label: "subject",
                                    pointNumber: "2.2.1",
                                    repeatable: false,
                                    children: [
                                        { kind: "node", nodeId: "subjectType" },
                                    ],
                                },
                            },
                            {
                                kind: "section",
                                section: {
                                    id: "2.3",
                                    label: "value",
                                    pointNumber: "2.3",
                                    repeatable: false,
                                    children: [
                                        {
                                            kind: "node",
                                            nodeId: "estimatedValue",
                                        },
                                    ],
                                },
                            },
                            {
                                kind: "section",
                                section: {
                                    id: "2.10",
                                    label: "guarantees",
                                    pointNumber: "2.10",
                                    repeatable: false,
                                    children: [
                                        { kind: "node", nodeId: "guarantees" },
                                    ],
                                },
                            },
                            {
                                kind: "section",
                                section: {
                                    id: "locations",
                                    label: "locations",
                                    pointNumber: "2.2.5.1",
                                    repeatable: true,
                                    children: [
                                        { kind: "node", nodeId: "location" },
                                    ],
                                },
                            },
                        ],
                    },
                },
            ],
        },
        {
            id: "3",
            label: "procedure-section",
            pointNumber: "3",
            repeatable: false,
            children: [
                {
                    kind: "section",
                    section: {
                        id: "3.8",
                        label: "review",
                        pointNumber: "3.8",
                        repeatable: false,
                        children: [
                            {
                                kind: "section",
                                section: {
                                    id: "reviewInformation.reviewBody",
                                    label: "review-body",
                                    repeatable: false,
                                    children: [
                                        {
                                            kind: "node",
                                            nodeId: "reviewInformation.reviewBody.name",
                                        },
                                    ],
                                },
                            },
                            {
                                kind: "node",
                                nodeId: "reviewInformation.deadlineInformationOffice",
                            },
                            {
                                kind: "node",
                                nodeId: "reviewInformation.deadlineInformationOffice.otherAddress",
                            },
                            {
                                kind: "node",
                                nodeId: "reviewInformation.appealDeadline",
                            },
                        ],
                    },
                },
            ],
        },
    ],
    nodes: {
        grantorType: textNode("grantorType"),
        settlement: textNode("settlement"),
        "additionalInformationOffice.name": textNode(
            "additionalInformationOffice.name",
        ),
        "additionalInformationOffice.addressType": textNode(
            "additionalInformationOffice.addressType",
        ),
        "additionalInformationOffice.address.settlement": textNode(
            "additionalInformationOffice.address.settlement",
        ),
        concessionName: textNode("concessionName"),
        subjectType: textNode("subjectType"),
        estimatedValue: textNode("estimatedValue"),
        guarantees: textNode("guarantees"),
        location: textNode("location"),
        "reviewInformation.reviewBody.name": textNode(
            "reviewInformation.reviewBody.name",
        ),
        "reviewInformation.deadlineInformationOffice": textNode(
            "reviewInformation.deadlineInformationOffice",
        ),
        "reviewInformation.deadlineInformationOffice.otherAddress": textNode(
            "reviewInformation.deadlineInformationOffice.otherAddress",
        ),
        "reviewInformation.appealDeadline": textNode(
            "reviewInformation.appealDeadline",
        ),
    },
};

const baseValues: Record<string, string> = {
    [answerKey("grantorType", "0")]: "Министър",
    [answerKey("settlement", "0")]: "София",
    [answerKey("additionalInformationOffice.name", "0")]: "Деловодство",
    [answerKey("additionalInformationOffice.addressType", "0")]: "different",
    [answerKey("additionalInformationOffice.address.settlement", "0")]:
        "Пловдив",
    [answerKey("concessionName", "0")]: "Концесия за пристанище",
    [answerKey("subjectType", "0")]: "Строителство",
    [answerKey("estimatedValue", "0")]: "1000",
    [answerKey("guarantees", "0")]: "Банкова гаранция",
    [answerKey("location", "0.0")]: "Варна",
    [answerKey("reviewInformation.reviewBody.name", "0")]: "КЗК",
    [answerKey("reviewInformation.deadlineInformationOffice", "0")]:
        "grantorAddress",
    [answerKey("reviewInformation.appealDeadline", "0")]: "10 дни",
};

function buildAnswers(
    overrides: Record<string, string> = {},
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return {
        formKey: "bg:bgp001",
        providerVersion: "1",
        values: { ...baseValues, ...overrides },
        repeatableInstances,
    };
}

function buildInput(
    overrides: Partial<BuildProcedureCorrigendumNoticeViewModelInput> = {},
): BuildProcedureCorrigendumNoticeViewModelInput {
    return {
        schema,
        answers: buildAnswers(),
        correctedAnswers: buildAnswers(),
        translate,
        locale: "bg",
        procedureTypeLabel: "Открита процедура",
        openingNotice: null,
        previousCorrigenda: [],
        registryFileNumber: "П-123",
        documentation: null,
        ...overrides,
    };
}

describe("buildProcedureCorrigendumNoticeViewModel", () => {
    describe("success", () => {
        it("takes Раздел I from points 1.1 and 1.2 only", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput(),
            );

            // Assert
            expect(
                viewModel.concedentSections.map(
                    (section) => section.pointNumber,
                ),
            ).toEqual(["1.1", "1.2"]);
        });

        it("takes Раздел II from points 2.1, 2.2 with its subpoints and 2.3, looking through unnumbered groupings", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput(),
            );

            // Assert
            expect(
                viewModel.concessionName.map((section) => section.pointNumber),
            ).toEqual(["2.1"]);
            expect(
                viewModel.concessionSubjectAndObject.map(
                    (section) => section.pointNumber,
                ),
            ).toEqual(["2.2.1", "2.2.5.1"]);
            expect(
                viewModel.concessionEstimatedValue.map(
                    (section) => section.pointNumber,
                ),
            ).toEqual(["2.3"]);
        });

        it("takes 6.1 from the review body of point 3.8.1", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput(),
            );

            // Assert
            expect(viewModel.reviewBodyRows).toEqual([
                {
                    nodeId: "reviewInformation.reviewBody.name",
                    label: "reviewInformation.reviewBody.name-label",
                    value: "КЗК",
                },
            ]);
        });

        it("prints the concedent address of point 1.2 in 6.2 when point 3.8 names it", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput(),
            );

            // Assert
            expect(viewModel.reviewInformationOfficeRows).toEqual([
                {
                    nodeId: "settlement",
                    label: "settlement-label",
                    value: "София",
                },
            ]);
        });

        it("prints the office of point 1.3 with its own address of point 1.3.2 in 6.2 when point 3.8 names it", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey("reviewInformation.deadlineInformationOffice", "0")]:
                    "additionalInformationOfficeAddress",
            });

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(
                viewModel.reviewInformationOfficeRows.map((row) => row.value),
            ).toEqual(["Деловодство", "Пловдив"]);
        });

        it("prints the office of point 1.3 at the concedent address in 6.2 when the office has no address of its own", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey("reviewInformation.deadlineInformationOffice", "0")]:
                    "additionalInformationOfficeAddress",
                [answerKey("additionalInformationOffice.addressType", "0")]:
                    "sameAsGrantor",
            });

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(
                viewModel.reviewInformationOfficeRows.map((row) => row.value),
            ).toEqual(["Деловодство", "София"]);
        });

        it("prints the other address entered in point 3.8 in 6.2", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey("reviewInformation.deadlineInformationOffice", "0")]:
                    "otherAddressSelected",
                [answerKey(
                    "reviewInformation.deadlineInformationOffice.otherAddress",
                    "0",
                )]: "Бургас, ул. Морска 1",
            });

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(viewModel.reviewInformationOfficeRows).toEqual([
                {
                    nodeId: "reviewInformation.deadlineInformationOffice.otherAddress",
                    label: "reviewInformation.deadlineInformationOffice.otherAddress-label",
                    value: "Бургас, ул. Морска 1",
                },
            ]);
        });

        it("leaves 6.2 empty while point 3.8 names no office", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey("reviewInformation.deadlineInformationOffice", "0")]:
                    "",
            });

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(viewModel.reviewInformationOfficeRows).toEqual([]);
        });

        it("carries the procedure facts of Раздел III as given", () => {
            // Arrange
            const openingNotice = {
                publishedAt: new Date("2026-05-04T08:00:00.000Z"),
                stateGazetteIssueNumber: "40",
                stateGazetteIssueDate: new Date("2026-05-08T00:00:00.000Z"),
            };
            const previousCorrigendum = {
                publishedAt: new Date("2026-06-01T08:00:00.000Z"),
                stateGazetteIssueNumber: null,
                stateGazetteIssueDate: null,
            };

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({
                    openingNotice,
                    previousCorrigenda: [previousCorrigendum],
                }),
            );

            // Assert
            expect(viewModel.procedureTypeLabel).toBe("Открита процедура");
            expect(viewModel.openingNotice).toEqual(openingNotice);
            expect(viewModel.previousCorrigenda).toEqual([previousCorrigendum]);
            expect(viewModel.registryFileNumber).toBe("П-123");
        });

        it("lists no notice changes when the correction changes nothing in the notice", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput(),
            );

            // Assert
            expect(viewModel.noticeChanges).toEqual([]);
        });

        it("lists no notice changes when there is no corrected publication to compare", () => {
            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({
                    answers: buildAnswers({
                        [answerKey("concessionName", "0")]: "Ново име",
                    }),
                    correctedAnswers: null,
                }),
            );

            // Assert
            expect(viewModel.noticeChanges).toEqual([]);
        });

        it("numbers each changed field from 4.1 with its point number, group heading and both values", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey("concessionName", "0")]:
                    "Концесия за яхтено пристанище",
                [answerKey("guarantees", "0")]: "Застраховка",
            });

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(viewModel.noticeChanges).toEqual([
                {
                    number: "4.1.",
                    reference: "2.1 name — concessionName-label",
                    oldValue: "Концесия за пристанище",
                    newValue: "Концесия за яхтено пристанище",
                    spansValueColumns: false,
                },
                {
                    number: "4.2.",
                    reference: "2.10 guarantees — guarantees-label",
                    oldValue: "Банкова гаранция",
                    newValue: "Застраховка",
                    spansValueColumns: false,
                },
            ]);
        });

        it("states a count change of unmatched rows once across both value columns", () => {
            // Arrange
            const answers = buildAnswers(
                { [answerKey("location", "0.1")]: "Бургас" },
                { [repeatableInstanceKey("locations", "0")]: 2 },
            );

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({ answers }),
            );

            // Assert
            expect(viewModel.noticeChanges).toHaveLength(1);
            expect(viewModel.noticeChanges[0]).toMatchObject({
                number: "4.1.",
                reference: "2.2.5.1 locations",
                newValue: "",
                spansValueColumns: true,
            });
            expect(viewModel.noticeChanges[0]?.oldValue).toContain(
                "instance_count_changed",
            );
        });

        it("includes Раздел V when the decision approved documentation changes", () => {
            // Arrange
            const documentationChanges = [
                {
                    documentSectionReference: "Раздел II, т. 3, стр. 5",
                    oldText: "30 дни",
                    newText: "45 дни",
                },
            ];

            // Act
            const viewModel = buildProcedureCorrigendumNoticeViewModel(
                buildInput({
                    documentation: {
                        hasDocumentationChanges: true,
                        documentationChanges,
                    },
                }),
            );

            // Assert
            expect(viewModel.documentationChanges).toEqual(
                documentationChanges,
            );
        });

        it.each([
            ["the decision approved none", false],
            ["the decision left the question unanswered", null],
        ])(
            "leaves Раздел V out when %s",
            (_scenario, hasDocumentationChanges) => {
                // Act
                const viewModel = buildProcedureCorrigendumNoticeViewModel(
                    buildInput({
                        documentation: {
                            hasDocumentationChanges,
                            documentationChanges: [
                                {
                                    documentSectionReference: "т. 1",
                                    oldText: "a",
                                    newText: "b",
                                },
                            ],
                        },
                    }),
                );

                // Assert
                expect(viewModel.documentationChanges).toBeNull();
            },
        );
    });
});
