import { describe, expect, it } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

// A subtype-19 draft filled only with content fields — the notice-header
// metadata (subtype code, regulatory domain, notice type, customization id) is
// readOnly/hidden and never entered by the author, mirroring a real submission.
const contentOnlyAnswers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Concession de service public",
        "BT-24-Procedure-Language#0": "FRA",
        "BT-21-Lot#0.0": "Lot title",
        "BT-21-Lot-Language#0.0": "FRA",
    },
};

function serialize(answers: PublicationFormAnswers): Promise<string> {
    const serializeOutput = eformsProvider.serializeOutput;
    if (!serializeOutput) {
        throw new Error("Expected the eForms provider to serialize output.");
    }
    return serializeOutput(answers).then((output) => output.content);
}

describe("eformsProvider.serializeOutput", () => {
    describe("success", () => {
        it("injects the subtype-19 selection header TED reads to identify the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">19</cbc:SubTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:RegulatoryDomain>32014L0023</cbc:RegulatoryDomain>",
            );
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="competition">cn-standard</cbc:NoticeTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:CustomizationID>eforms-sdk-1.14</cbc:CustomizationID>",
            );
            expect(xml).toContain("<cbc:UBLVersionID>2.3</cbc:UBLVersionID>");
        });

        it("generates the mandatory notice identifier, contract folder, and issue date", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toMatch(
                /<cbc:ID schemeName="notice-id">[0-9a-f-]{36}<\/cbc:ID>/,
            );
            expect(xml).toMatch(
                /<cbc:ContractFolderID>[0-9a-f-]{36}<\/cbc:ContractFolderID>/,
            );
            expect(xml).toMatch(
                /<cbc:IssueDate>\d{4}-\d{2}-\d{2}[+-]\d{2}:\d{2}<\/cbc:IssueDate>/,
            );
            expect(xml).toMatch(
                /<cbc:IssueTime>\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}<\/cbc:IssueTime>/,
            );
        });

        it("emits the hidden preset identifier alongside an answered cross-border-law description", async () => {
            // Arrange
            const crossBorderDescription = "Rules coordinating the joint award";
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                values: {
                    ...contentOnlyAnswers.values,
                    "BT-09(b)-Procedure#0": crossBorderDescription,
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).toContain("<cbc:ID>CrossBorderLaw</cbc:ID>");
            expect(xml).toContain(
                `<cbc:DocumentDescription languageID="BUL">${crossBorderDescription}</cbc:DocumentDescription>`,
            );
        });

        it("emits the preset execution-requirement code alongside answered performance terms", async () => {
            // Arrange
            const performanceTerms = "Conditions for performing the contract";
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                values: {
                    ...contentOnlyAnswers.values,
                    "BT-70-Lot#0.0": performanceTerms,
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).toContain(
                '<cbc:ExecutionRequirementCode listName="conditions">performance</cbc:ExecutionRequirementCode>',
            );
            expect(xml).toContain(
                `<cbc:Description languageID="BUL">${performanceTerms}</cbc:Description>`,
            );
        });

        it("keeps untouched preset groups out of the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).not.toContain("CrossBorderLaw");
            expect(xml).not.toContain("LocalLegalBasis");
            expect(xml).not.toContain("ExecutionRequirementCode");
        });

        it("omits a stale answer left in a section this registry hides", async () => {
            // Arrange
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                values: {
                    ...contentOnlyAnswers.values,
                    "BT-330-Procedure#0.0": "GLO-0001",
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).not.toContain("cac:LotDistribution");
            expect(xml).not.toContain("LotsGroupID");
        });

        it("keeps an author-supplied header value instead of overwriting it", async () => {
            // Arrange
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                values: {
                    ...contentOnlyAnswers.values,
                    "BT-701-notice#0": "11111111-1111-1111-1111-111111111111",
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).toContain(
                '<cbc:ID schemeName="notice-id">11111111-1111-1111-1111-111111111111</cbc:ID>',
            );
        });
    });
});
