import { describe, expect, it } from "vitest";

import { awardAmendmentLayout } from "../../application/legacy-notice-pdf/layouts/award-amendment";
import { awardNoticeLayout } from "../../application/legacy-notice-pdf/layouts/award-notice";
import { beachAwardNoticeLayout } from "../../application/legacy-notice-pdf/layouts/beach-award-notice";
import { corrigendumLayout } from "../../application/legacy-notice-pdf/layouts/corrigendum";
import { corrigendumConsolidatedLayout } from "../../application/legacy-notice-pdf/layouts/corrigendum-consolidated";
import { earlyAwardAmendmentLayout } from "../../application/legacy-notice-pdf/layouts/early-award-amendment";
import { earlyAwardNoticeLayout } from "../../application/legacy-notice-pdf/layouts/early-award-notice";
import { mineralAndWaterResourcesAmendmentLayout } from "../../application/legacy-notice-pdf/layouts/mineral-and-water-resources-amendment";
import { mineralAndWaterResourcesAwardNoticeLayout } from "../../application/legacy-notice-pdf/layouts/mineral-and-water-resources-award-notice";
import { nationalNoticeLayout } from "../../application/legacy-notice-pdf/layouts/national-notice";
import type { LegacyNoticeLayout } from "../../application/legacy-notice-pdf/legacy-notice-layout";
import type { LegacyNoticePrintModel } from "../../application/legacy-notice-pdf/legacy-notice-print-model";
import {
    type LegacyCorrigendumReference,
    type PreparedLegacyNoticeDocument,
    prepareLegacyNotice,
    renderLegacyNoticePdf,
} from "../../application/legacy-notice-pdf/render-legacy-notice-pdf";

const officerName = "Иван Петров Служителев";
const officerEmail = "officer@example.test";
const concessionName = "Концесия за язовир „Тестов“";
const creator = `<Creator><Id>5d8e7c1a-0000-4000-8000-000000000001</Id><UserName>officer</UserName><FullName>${officerName}</FullName><Position>Експерт</Position><PhoneNumber>0888000000</PhoneNumber><Email>${officerEmail}</Email></Creator>`;
const officerPaths = [
    "Creator/Id",
    "Creator/UserName",
    "Creator/FullName",
    "Creator/Position",
    "Creator/PhoneNumber",
    "Creator/Email",
];
const emptyCorrigendumReference: LegacyCorrigendumReference = {
    publicationFormId: "0196e7f3-0000-7000-8000-000000000001",
    lotId: null,
    noticeStateGazetteIssueNumber: null,
    noticeStateGazetteIssueDate: null,
    correctionNoticeFileName: "Обявление за поправка.pdf",
    consolidatedVersionFileName:
        "Консолидирана версия на обявление за поправка.pdf",
};

function procedureXml(corrections = ""): string {
    return `<?xml version="1.0" encoding="utf-16"?>
<ConcessionaireProcedure>${creator}<ConcessionName>${concessionName}</ConcessionName>${corrections}</ConcessionaireProcedure>`;
}

const correctionsXml =
    "<Corrections><Correction><Id>1</Id><Anchor><string>17.2.1</string></Anchor><OldValue>30.07.2020</OldValue><Value>30.10.2020</Value></Correction></Corrections>";

function awardXml({
    subject,
    documentType = "Обявление за възложена концесия",
    isAmendment = false,
}: {
    readonly subject: string;
    readonly documentType?: string;
    readonly isAmendment?: boolean;
}): string {
    const corrections = isAmendment ? "<Corrections/>" : "";

    return `<?xml version="1.0" encoding="utf-16"?>
<AssignedConcession>${creator}<DocumentType><Name>${documentType}</Name></DocumentType><Name>${concessionName}</Name><Concession><ConcessionSubject><Name>${subject}</Name></ConcessionSubject></Concession>${corrections}</AssignedConcession>`;
}

const cases: readonly {
    readonly layout: LegacyNoticeLayout;
    readonly xml: string;
    readonly corrigendum?: LegacyCorrigendumReference;
    readonly document?: "correctionNotice";
}[] = [
    { layout: nationalNoticeLayout, xml: procedureXml() },
    {
        layout: corrigendumLayout,
        xml: procedureXml(),
        corrigendum: emptyCorrigendumReference,
        document: "correctionNotice",
    },
    {
        layout: corrigendumConsolidatedLayout,
        xml: procedureXml(),
        corrigendum: emptyCorrigendumReference,
    },
    {
        layout: earlyAwardNoticeLayout,
        xml: awardXml({
            subject: "Концесия за услуги",
            documentType: "Възлагане на концесия",
        }),
    },
    {
        layout: awardNoticeLayout,
        xml: awardXml({ subject: "Концесия за строителство" }),
    },
    {
        layout: beachAwardNoticeLayout,
        xml: awardXml({ subject: "Концесия за морски плаж" }),
    },
    {
        layout: mineralAndWaterResourcesAwardNoticeLayout,
        xml: awardXml({ subject: "Концесия за добив на минерална вода" }),
    },
    {
        layout: awardAmendmentLayout,
        xml: awardXml({ subject: "Концесия за услуги", isAmendment: true }),
    },
    {
        layout: awardAmendmentLayout,
        xml: awardXml({
            subject: "Концесия за морски плаж",
            isAmendment: true,
        }),
    },
    {
        layout: mineralAndWaterResourcesAmendmentLayout,
        xml: awardXml({
            subject: "Концесия за добив на подземни богатства",
            isAmendment: true,
        }),
    },
    {
        layout: earlyAwardAmendmentLayout,
        xml: awardXml({
            subject: "Концесия за ползване",
            documentType: "Изменение на възложена концесия",
            isAmendment: true,
        }),
    },
];

function modelText(model: LegacyNoticePrintModel): string {
    return JSON.stringify(model);
}

function prepareBoth(xml: string, corrigendum?: LegacyCorrigendumReference) {
    const prepared = prepareLegacyNotice({
        xml,
        currency: "BGN",
        corrigendum: corrigendum ?? null,
    });

    if (!prepared.isPrintable) {
        throw new Error(
            `${prepared.reason} ${prepared.unmappedPaths.join(", ")}`,
        );
    }

    return prepared;
}

function prepare(
    xml: string,
    corrigendum?: LegacyCorrigendumReference,
    document?: "correctionNotice",
): PreparedLegacyNoticeDocument {
    const prepared = prepareBoth(xml, corrigendum);
    const chosen = document ? prepared.correctionNotice : prepared.exported;

    if (!chosen) {
        throw new Error("The notice has no correction notice.");
    }

    return chosen;
}

describe("legacy notice layouts", () => {
    describe("success", () => {
        it.each(
            cases.map((testCase) => [testCase.layout.name, testCase] as const),
        )("prints the %s layout's synthetic XML in full", (_, testCase) => {
            // Arrange
            const { xml, corrigendum, document } = testCase;

            // Act
            const prepared = prepare(xml, corrigendum, document);

            // Assert
            expect(prepared.model.title).not.toBe("");
        });

        it("names a notice's file after its title", () => {
            // Arrange
            const xml = procedureXml();

            // Act
            const prepared = prepareBoth(xml);

            // Assert
            expect(prepared.exported.fileName).toBe(
                `${prepared.exported.model.title}.pdf`,
            );
            expect(prepared.correctionNotice).toBeNull();
        });

        it("names a corrigendum's two files as the publishing module names them", () => {
            // Arrange
            const xml = procedureXml();

            // Act
            const prepared = prepareBoth(xml, emptyCorrigendumReference);

            // Assert
            expect(prepared.exported.fileName).toBe(
                emptyCorrigendumReference.consolidatedVersionFileName,
            );
            expect(prepared.correctionNotice?.fileName).toBe(
                emptyCorrigendumReference.correctionNoticeFileName,
            );
        });

        it("prints a corrigendum's corrections in its correction notice and not in its consolidated version", () => {
            // Arrange
            const xml = procedureXml(correctionsXml);

            // Act
            const prepared = prepareBoth(xml, emptyCorrigendumReference);

            // Assert
            expect(JSON.stringify(prepared.correctionNotice)).toContain(
                "30.10.2020",
            );
            expect(modelText(prepared.exported.model)).not.toContain(
                "30.10.2020",
            );
            expect(prepared.exported.model.title).toContain(
                "АКТУАЛНО СЪСТОЯНИЕ",
            );
        });

        it.each(
            cases.map((testCase) => [testCase.layout.name, testCase] as const),
        )(
            "never prints the officer of the %s layout's Creator block",
            (_, testCase) => {
                // Arrange
                const { xml, corrigendum, document } = testCase;

                // Act
                const prepared = prepare(xml, corrigendum, document);

                // Assert
                const text = modelText(prepared.model);
                expect(text).not.toContain(officerName);
                expect(text).not.toContain(officerEmail);
            },
        );

        it.each(
            cases.map((testCase) => [testCase.layout.name, testCase] as const),
        )("references no officer field in the %s layout", (_, testCase) => {
            // Arrange
            const layoutText = JSON.stringify(testCase.layout);

            // Act
            const referenced = officerPaths.filter((path) =>
                layoutText.includes(`"path":"${path}"`),
            );

            // Assert
            expect(referenced).toEqual([]);
        });

        it("prints the Lot ID and the concession notice's Gazette issue the registry holds for a corrigendum", () => {
            // Arrange
            const lotId = "122-302/30.01.2024";
            const corrigendum: LegacyCorrigendumReference = {
                ...emptyCorrigendumReference,
                lotId,
                noticeStateGazetteIssueNumber: "8",
                noticeStateGazetteIssueDate: new Date(
                    "2024-01-26T00:00:00.000Z",
                ),
            };

            // Act
            const prepared = prepare(
                procedureXml(),
                corrigendum,
                "correctionNotice",
            );

            // Assert
            const text = modelText(prepared.model);
            expect(text).toContain('"text":"8"');
            expect(text).toContain('"text":"26.01.2024"');
            expect(text).toContain(`"text":"${lotId}"`);
        });

        it("prints the beach's identifier, areas and dunes from the packed fields of its construction area", () => {
            // Arrange
            const xml = awardXml({
                subject: "Концесия за морски плаж",
            }).replace(
                "</Concession>",
                "<ConstructionArea>39459.25.400|10160|10030|0;</ConstructionArea></Concession>",
            );

            // Act
            const prepared = prepare(xml);

            // Assert
            const beachFields = prepared.model.sections
                .flatMap((section) => section.blocks)
                .flatMap((block) =>
                    block.kind === "field" && block.label?.startsWith("7.2.")
                        ? [
                              block.lines
                                  .flat()
                                  .map((segment) => segment.text)
                                  .join(""),
                          ]
                        : [],
                );
            expect(beachFields.slice(0, 4)).toEqual([
                "39459.25.400",
                "10160 кв.м.",
                "10030 кв.м.",
                "Не",
            ]);
        });

        it("renders a PDF with the notice's content", async () => {
            // Arrange
            const prepared = prepare(procedureXml());

            // Act
            const content = await renderLegacyNoticePdf(prepared.model);

            // Assert
            expect(content.subarray(0, 5).toString("latin1")).toBe("%PDF-");
            expect(modelText(prepared.model)).toContain(concessionName);
        });
    });

    describe("failure", () => {
        it("does not print an XML whose root no layout knows", () => {
            // Arrange
            const xml = "<Unknown><Value>1</Value></Unknown>";

            // Act
            const prepared = prepareLegacyNotice({
                xml,
                currency: "BGN",
                corrigendum: null,
            });

            // Assert
            expect(prepared.isPrintable).toBe(false);
        });

        it("does not print an XML holding a value its layout does not account for", () => {
            // Arrange
            const xml =
                "<ConcessionaireProcedure><Unexpected>1</Unexpected></ConcessionaireProcedure>";

            // Act
            const prepared = prepareLegacyNotice({
                xml,
                currency: "BGN",
                corrigendum: null,
            });

            // Assert
            expect(prepared).toEqual({
                isPrintable: false,
                reason: expect.stringContaining("national-notice"),
                unmappedPaths: ["Unexpected"],
            });
        });
    });
});
