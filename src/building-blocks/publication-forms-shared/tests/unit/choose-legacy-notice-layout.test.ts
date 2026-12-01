import { describe, expect, it } from "vitest";

import { chooseLegacyNoticeLayouts } from "../../application/legacy-notice-pdf/choose-legacy-notice-layout";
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
import { parseLegacyNoticeXml } from "../../application/legacy-notice-pdf/legacy-notice-xml";

const awardNoticeDocument = "Обявление за възложена концесия";

function awardXml({
    documentType = awardNoticeDocument,
    subject,
    regNumber = "223-9/03.12.2018",
    isAmendment = false,
}: {
    readonly documentType?: string;
    readonly subject: string;
    readonly regNumber?: string;
    readonly isAmendment?: boolean;
}): string {
    const corrections = isAmendment
        ? "<Corrections><IsFirstCorrection>true</IsFirstCorrection></Corrections>"
        : "";

    return `<AssignedConcession><DocumentType><Name>${documentType}</Name></DocumentType><Lot><RegNumber>${regNumber}</RegNumber></Lot><Concession><ConcessionSubject><Name>${subject}</Name></ConcessionSubject></Concession>${corrections}</AssignedConcession>`;
}

describe("chooseLegacyNoticeLayouts", () => {
    describe("success", () => {
        it.each([
            [
                "a national notice",
                false,
                { exported: nationalNoticeLayout, correctionNotice: null },
            ],
            [
                "a corrigendum",
                true,
                {
                    exported: corrigendumConsolidatedLayout,
                    correctionNotice: corrigendumLayout,
                },
            ],
        ])(
            "gives %s its layouts by what the caller says it is",
            (_, isCorrigendum, expected) => {
                // Arrange
                const root = parseLegacyNoticeXml(
                    "<ConcessionaireProcedure><Corrections/><FileCorrections/></ConcessionaireProcedure>",
                );

                // Act
                const layouts = chooseLegacyNoticeLayouts(root, isCorrigendum);

                // Assert
                expect(layouts).toEqual(expected);
            },
        );

        it.each([
            [
                "a pre-2018 lot's mining award notice",
                awardXml({
                    subject: "Концесия за добив на подземни богатства",
                    regNumber: "D-000455",
                }),
                mineralAndWaterResourcesAwardNoticeLayout,
            ],
            [
                "a current lot's mineral water award notice",
                awardXml({ subject: "Концесия за добив на минерална вода" }),
                mineralAndWaterResourcesAwardNoticeLayout,
            ],
            [
                "a mining amendment",
                awardXml({
                    subject: "Концесия за добив на подземни богатства",
                    isAmendment: true,
                }),
                mineralAndWaterResourcesAmendmentLayout,
            ],
            [
                "a beach award notice",
                awardXml({
                    subject: "Концесия за морски плаж",
                    regNumber: "O-000012",
                }),
                beachAwardNoticeLayout,
            ],
            [
                "a beach amendment",
                awardXml({
                    subject: "Концесия за морски плаж",
                    isAmendment: true,
                }),
                awardAmendmentLayout,
            ],
            [
                "a services amendment of a pre-2018 lot",
                awardXml({
                    subject: "Концесия за услуги",
                    regNumber: "D-000100",
                    isAmendment: true,
                }),
                awardAmendmentLayout,
            ],
            [
                "an amendment of the first form",
                awardXml({
                    documentType: "Изменение на възложена концесия",
                    subject: "Концесия за ползване",
                    isAmendment: true,
                }),
                earlyAwardAmendmentLayout,
            ],
            [
                "an award notice of the first form",
                awardXml({
                    documentType: "Възлагане на концесия",
                    subject: "Концесия за услуги",
                }),
                earlyAwardNoticeLayout,
            ],
            [
                "a construction award notice of a pre-2018 lot",
                awardXml({
                    subject: "Концесия за строителство",
                    regNumber: "D-000200",
                }),
                awardNoticeLayout,
            ],
        ])("gives %s its layout from the XML", (_, xml, expected) => {
            // Arrange
            const root = parseLegacyNoticeXml(xml);

            // Act
            const layouts = chooseLegacyNoticeLayouts(root, false);

            // Assert
            expect(layouts).toEqual({
                exported: expected,
                correctionNotice: null,
            });
        });

        it("returns null for an XML whose root no layout knows", () => {
            // Arrange
            const root = parseLegacyNoticeXml("<Unknown/>");

            // Act
            const layouts = chooseLegacyNoticeLayouts(root, false);

            // Assert
            expect(layouts).toBeNull();
        });
    });
});
