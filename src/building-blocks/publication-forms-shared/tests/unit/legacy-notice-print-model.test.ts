import { describe, expect, it } from "vitest";

import type { LegacyNoticeLayout } from "../../application/legacy-notice-pdf/legacy-notice-layout";
import {
    buildLegacyNoticePrintModel,
    type LegacyNoticePrintBlock,
    type LegacyNoticePrintModel,
} from "../../application/legacy-notice-pdf/legacy-notice-print-model";
import { parseLegacyNoticeXml } from "../../application/legacy-notice-pdf/legacy-notice-xml";

const emptyText = "Няма въведени данни";
const emptyNomenclatureId = "00000000-0000-0000-0000-000000000000";

function layoutWith(
    blocks: LegacyNoticeLayout["sections"][number]["blocks"],
    notPrinted: readonly string[] = [],
): LegacyNoticeLayout {
    return {
        name: "test",
        emptyText,
        title: [["ОБЯВЛЕНИЕ"]],
        sections: [{ heading: "Раздел I.", blocks }],
        notPrinted,
    };
}

function build(
    layout: LegacyNoticeLayout,
    xml: string,
    currency: "BGN" | "EUR" = "BGN",
) {
    return buildLegacyNoticePrintModel(
        layout,
        parseLegacyNoticeXml(xml),
        currency,
    );
}

function blocksOf(model: LegacyNoticePrintModel): LegacyNoticePrintBlock[] {
    return model.sections.flatMap((section) => [...section.blocks]);
}

function fieldText(block: LegacyNoticePrintBlock | undefined): string {
    if (block?.kind !== "field") {
        throw new Error("Expected a field block.");
    }

    return block.lines
        .map((line) => line.map((segment) => segment.text).join(""))
        .join("\n");
}

describe("buildLegacyNoticePrintModel", () => {
    describe("success", () => {
        it("prints a field's empty text when its element is missing or empty", () => {
            // Arrange
            const layout = layoutWith([
                { kind: "field", label: "1.1.", parts: [{ path: "Missing" }] },
                {
                    kind: "field",
                    label: "1.2.",
                    parts: [{ path: "Blank" }, " месеца"],
                },
            ]);

            // Act
            const { model } = build(layout, "<Root><Blank></Blank></Root>");

            // Assert
            const [missing, blank] = blocksOf(model);
            expect(fieldText(missing)).toBe(emptyText);
            expect(fieldText(blank)).toBe(emptyText);
        });

        it("prints «Не е приложимо» where the block names it as its empty text", () => {
            // Arrange
            const notApplicable = "Не е приложимо";
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "9.6.",
                    parts: [{ path: "Value" }],
                    empty: notApplicable,
                },
            ]);

            // Act
            const { model } = build(layout, "<Root/>");

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(notApplicable);
        });

        it("prints a nomenclature's name, never its id, and covers both", () => {
            // Arrange
            const name = "Концесия за услуги";
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "4.1.",
                    parts: [{ path: "Subject", format: "name" }],
                },
            ]);

            // Act
            const { model, unmappedPaths } = build(
                layout,
                `<Root><Subject><Id>9f1c4b0e-0000-4000-8000-000000000001</Id><Name>${name}</Name></Subject></Root>`,
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(name);
            expect(unmappedPaths).toEqual([]);
        });

        it("prints an empty nomenclature as its field's empty text", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "2.3.",
                    parts: [{ path: "ClassifiedInfo", format: "name" }],
                },
            ]);

            // Act
            const { model, unmappedPaths } = build(
                layout,
                `<Root><ClassifiedInfo><Id>${emptyNomenclatureId}</Id></ClassifiedInfo></Root>`,
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(emptyText);
            expect(unmappedPaths).toEqual([]);
        });

        it("prints a code and name pair as the preview does", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "код по NUTS:",
                    parts: [{ path: "Nuts", format: "codeName" }],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Nuts><Id>a</Id><Name>Шумен</Name><Code>BG333</Code></Nuts></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe("BG333 | Шумен");
        });

        it("names the notice's currency in a label and after the amount under it", () => {
            // Arrange
            const currency = "EUR";
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "5.1. Прогнозна стойност({currency}):",
                    parts: [{ path: "EstimatedPrice", format: "amount" }],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><EstimatedPrice>4947771.53</EstimatedPrice></Root>",
                currency,
            );

            // Assert
            const [block] = blocksOf(model);
            expect(block?.kind === "field" && block.label).toBe(
                "5.1. Прогнозна стойност(евро):",
            );
            expect(fieldText(block)).toBe("4 947 771,53 евро");
        });

        it("prints dates, date-times and yes/no values in the preview's form", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    parts: [
                        { path: "Date", format: "date" },
                        " / ",
                        { path: "DeadLine", format: "dateTime" },
                        " / ",
                        { path: "Flag", format: "yesNo" },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Date>2025-11-06T00:00:00</Date><DeadLine>2025-12-12T17:00:00</DeadLine><Flag>false</Flag></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(
                "06.11.2025 / 12.12.2025, 17:00 / Не",
            );
        });

        it("treats the pre-2018 import's 1970-01-01 date as empty", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "Дата:",
                    parts: [{ path: "ResolutionDate", format: "date" }],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><ResolutionDate>1970-01-01T00:00:00</ResolutionDate></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(emptyText);
        });

        it("numbers list items and drops the empty ones", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "list",
                    label: "10.1.",
                    path: "Obligations/string",
                    parts: [{ path: "." }],
                    number: "10.1.#.",
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Obligations><string>Първо</string><string></string><string>Второ</string></Obligations></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(
                "10.1.1. Първо\n10.1.2. Второ",
            );
        });

        it("prints a corrigendum's changes as a numbered table", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "table",
                    path: "Corrections/Correction",
                    number: "#",
                    numberHeader: "№ по ред",
                    columns: [
                        { header: "Вместо", parts: [{ path: "OldValue" }] },
                        { header: "Да се чете", parts: [{ path: "Value" }] },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Corrections><Correction><OldValue>30.07.2020</OldValue><Value>30.10.2020</Value></Correction></Corrections></Root>",
            );

            // Assert
            expect(blocksOf(model)[0]).toEqual({
                kind: "table",
                label: null,
                headers: ["№ по ред", "Вместо", "Да се чете"],
                rows: [
                    [
                        [{ text: "1 ", kind: "label" }],
                        [{ text: "30.07.2020", kind: "value" }],
                        [{ text: "30.10.2020", kind: "value" }],
                    ],
                ],
                emptyText: null,
            });
        });

        it("prints only the branch whose condition holds", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "when",
                    condition: {
                        path: "Subject",
                        equals: ["Концесия за строителство"],
                    },
                    blocks: [
                        {
                            kind: "field",
                            label: "9.8.",
                            parts: [{ path: "Area" }],
                        },
                    ],
                    otherwise: [
                        {
                            kind: "field",
                            label: "9.8.",
                            parts: ["Не е приложимо"],
                        },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Subject><Id>a</Id><Name>Концесия за ползване</Name></Subject></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe("Не е приложимо");
        });

        it("reports a value its layout neither prints nor lists as not printed", () => {
            // Arrange
            const layout = layoutWith(
                [{ kind: "field", label: "Име:", parts: [{ path: "Name" }] }],
                ["Creator"],
            );

            // Act
            const { unmappedPaths } = build(
                layout,
                "<Root><Name>Обект</Name><Creator><FullName>Служител</FullName></Creator><Extra><Value>1</Value></Extra></Root>",
            );

            // Assert
            expect(unmappedPaths).toEqual(["Extra/Value"]);
        });

        it("reports a value whose condition branch is not taken", () => {
            // Arrange
            const layout = layoutWith(
                [
                    {
                        kind: "when",
                        condition: { path: "Flag", equals: ["true"] },
                        blocks: [
                            { kind: "field", parts: [{ path: "Detail" }] },
                        ],
                    },
                ],
                ["Flag"],
            );

            // Act
            const { unmappedPaths } = build(
                layout,
                "<Root><Flag>false</Flag><Detail>Текст</Detail></Root>",
            );

            // Assert
            expect(unmappedPaths).toEqual(["Detail"]);
        });

        it("maps a nomenclature to the title the preview derives from it", () => {
            // Arrange
            const title =
                "ФОРМУЛЯР ЗА ОТКРИВАНЕ НА ПАРТИДА НА КОНЦЕСИЯ ЗА ДОБИВ НА МИНЕРАЛНА ВОДА";
            const layout: LegacyNoticeLayout = {
                ...layoutWith([]),
                title: [
                    [
                        {
                            path: "Subject/Name",
                            map: {
                                "Концесия за добив на минерална вода": title,
                            },
                        },
                    ],
                ],
                notPrinted: ["Subject/Id"],
            };

            // Act
            const { model, unmappedPaths } = build(
                layout,
                "<Root><Subject><Id>a</Id><Name>Концесия за добив на минерална вода</Name></Subject></Root>",
            );

            // Assert
            expect(model.title).toBe(title);
            expect(unmappedPaths).toEqual([]);
        });

        it("prints an amount with the two decimals the preview shows", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    parts: [
                        { path: "Whole", format: "amount" },
                        " / ",
                        { path: "Tenths", format: "amount" },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Whole>0</Whole><Tenths>387811.2</Tenths></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(
                "0,00 лв. / 387 811,20 лв.",
            );
        });

        it("prints a time the legacy application stored on 0001-01-01", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    parts: [{ path: "TermTime", format: "time" }, " ч."],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><TermTime>0001-01-01T17:00:00</TermTime></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe("17:00:00 ч.");
        });

        it("prints one field of a packed record", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    label: "Площ:",
                    parts: [{ path: "ConstructionArea", field: 1 }],
                },
            ]);

            // Act
            const { model, unmappedPaths } = build(
                layout,
                "<Root><ConstructionArea>67800.54.156|17147|8179|0;</ConstructionArea></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe("17147");
            expect(unmappedPaths).toEqual([]);
        });

        it("drops a list item whose values are all empty, whatever its literals", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "list",
                    path: "Changes/Change",
                    parts: [
                        "Номер на публикуване ",
                        { path: "Number" },
                        "; Дата: ",
                        { path: "Date", format: "date" },
                    ],
                    number: "#)",
                    empty: "Не са извършвани промени",
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Changes><Change><Number></Number><Date></Date></Change></Changes></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(
                "Не са извършвани промени",
            );
        });

        it("keeps a table without rows to its header when its empty text is blank", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "table",
                    path: "Corrections/Correction",
                    columns: [
                        { header: "Вместо", parts: [{ path: "OldValue" }] },
                    ],
                    empty: "",
                },
            ]);

            // Act
            const { model } = build(layout, "<Root><Corrections/></Root>");

            // Assert
            const [block] = blocksOf(model);
            expect(block?.kind === "table" && block.emptyText).toBeNull();
            expect(block?.kind === "table" && block.rows).toEqual([]);
        });

        it("leaves a cell blank where its column says so", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "table",
                    path: "Corrections/Correction",
                    columns: [
                        {
                            header: "№ на раздел",
                            parts: [{ path: "Anchor" }],
                            empty: "",
                        },
                        { header: "Да се чете", parts: [{ path: "Value" }] },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><Corrections><Correction><Value>30.10.2020</Value></Correction></Corrections></Root>",
            );

            // Assert
            const [block] = blocksOf(model);
            expect(block?.kind === "table" && block.rows).toEqual([
                [
                    [{ text: "", kind: "empty" }],
                    [{ text: "30.10.2020", kind: "value" }],
                ],
            ]);
        });

        it("prints a field without parts as its empty text alone", () => {
            // Arrange
            const layout = layoutWith([
                { kind: "field", label: "9.12.1.", parts: [] },
            ]);

            // Act
            const { model } = build(layout, "<Root/>");

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(emptyText);
        });

        it("repeats its blocks for every element, numbering each group anew", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "repeat",
                    path: "FileCorrections/FileCorrection",
                    blocks: [
                        {
                            kind: "list",
                            path: "Corrections/Correction",
                            parts: [{ path: "Value" }],
                            number: "#)",
                        },
                    ],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><FileCorrections><FileCorrection><Corrections><Correction><Value>А</Value></Correction></Corrections></FileCorrection><FileCorrection><Corrections><Correction><Value>Б</Value></Correction></Corrections></FileCorrection></FileCorrections></Root>",
            );

            // Assert
            expect(blocksOf(model).map(fieldText)).toEqual(["1) А", "1) Б"]);
        });

        it.each([
            [
                "a changed term",
                "<OldValue>240</OldValue><Value>320</Value>",
                "Да",
            ],
            [
                "an unchanged term",
                "<OldValue>240</OldValue><Value>240</Value>",
                "Не",
            ],
            [
                "a term whose new value is missing",
                "<OldValue>240</OldValue>",
                "Да",
            ],
        ])("tells %s from the old and new values", (_, values, expected) => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "when",
                    condition: {
                        path: "ExactTerm/OldValue",
                        differsFrom: "ExactTerm/Value",
                    },
                    blocks: [{ kind: "field", parts: ["Да"] }],
                    otherwise: [{ kind: "field", parts: ["Не"] }],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                `<Root><ExactTerm>${values}</ExactTerm></Root>`,
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe(expected);
        });

        it("holds an exists condition for an element present but empty", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "when",
                    condition: {
                        any: [
                            { path: "Missing", exists: true },
                            { path: "OtherCorrections/string", exists: true },
                        ],
                    },
                    blocks: [{ kind: "field", parts: ["Да"] }],
                    otherwise: [{ kind: "field", parts: ["Не"] }],
                },
            ]);

            // Act
            const { model } = build(
                layout,
                "<Root><OtherCorrections><string/></OtherCorrections></Root>",
            );

            // Assert
            expect(fieldText(blocksOf(model)[0])).toBe("Да");
        });

        it("prints a conditional section only when its condition holds", () => {
            // Arrange
            const heading =
                "Раздел XII. Информация за изменение на концесионния договор:";
            const condition = { path: "Corrections/OtherCorrections/string" };
            const layout: LegacyNoticeLayout = {
                ...layoutWith([]),
                sections: [{ heading, when: condition, blocks: [] }],
            };

            // Act
            const { model } = build(layout, "<Root><Corrections/></Root>");

            // Assert
            expect(model.sections).toEqual([]);
        });
    });

    describe("failure", () => {
        it("throws on a value the title map does not transcribe", () => {
            // Arrange
            const layout: LegacyNoticeLayout = {
                ...layoutWith([]),
                title: [[{ path: "Subject", map: { Известен: "ЗАГЛАВИЕ" } }]],
            };

            // Act
            const act = () =>
                build(layout, "<Root><Subject>Непознат</Subject></Root>");

            // Assert
            expect(act).toThrow(/Непознат/);
        });

        it("throws on an amount that is not a number", () => {
            // Arrange
            const layout = layoutWith([
                {
                    kind: "field",
                    parts: [{ path: "Amount", format: "amount" }],
                },
            ]);

            // Act
            const act = () =>
                build(layout, "<Root><Amount>1 000 лв.</Amount></Root>");

            // Assert
            expect(act).toThrow(/not an amount/);
        });
    });
});
