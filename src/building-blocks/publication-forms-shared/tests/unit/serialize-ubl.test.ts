import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import { serializeAnswersToUbl } from "../../application/providers/eforms/serialization/serialize-ubl";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import type { VisibilityPredicate } from "../../domain/publication-form-visibility";
import { goldenAnswers, goldenSdkVersion } from "./fixtures/golden-answers";

// BT-76-Lot ("Tenderer Legal Form Description") is hidden unless BT-761-Lot is
// "true" — the same rule the compiled schema carries.
const legalFormVisibility: Record<string, VisibilityPredicate> = {
    "BT-76-Lot": {
        op: "eq",
        field: { id: "BT-761-Lot", absolute: false },
        value: "true",
    },
};

function loadModel() {
    const model = loadSerializationModel(goldenSdkVersion);
    if (!model) {
        throw new Error("Expected the vendored serialization model to load.");
    }
    return model;
}

function indexOf(xml: string, needle: string): number {
    const index = xml.indexOf(needle);
    if (index === -1) {
        throw new Error(`Expected the notice to contain "${needle}".`);
    }
    return index;
}

describe("serializeAnswersToUbl", () => {
    describe("success", () => {
        it("wraps the notice in a ContractNotice root carrying the eForms namespaces", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(
                xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'),
            ).toBe(true);
            expect(xml).toContain(
                '<ContractNotice xmlns="urn:oasis:names:specification:ubl:schema:xsd:ContractNotice-2"',
            );
            expect(xml).toContain(
                'xmlns:efac="http://data.europa.eu/p27/eforms-ubl-extension-aggregate-components/1"',
            );
        });

        it("nests the notice subtype code inside the UBLExtensions EformsExtension block", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(xml).toContain("<ext:UBLExtensions>");
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">19</cbc:SubTypeCode>',
            );
        });

        it("orders root-level children by the SDK xsdSequenceOrder", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(indexOf(xml, "<cbc:UBLVersionID>")).toBeLessThan(
                indexOf(xml, "<cbc:NoticeTypeCode"),
            );
            expect(indexOf(xml, "<cbc:NoticeTypeCode")).toBeLessThan(
                indexOf(xml, "<cac:ProcurementProject>"),
            );
            expect(indexOf(xml, "<cac:ProcurementProject>")).toBeLessThan(
                indexOf(xml, "<cac:ProcurementProjectLot>"),
            );
        });

        it("writes a code field's code list as the listName attribute", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="competition">cn-standard</cbc:NoticeTypeCode>',
            );
        });

        it("writes an amount's currency and a text's language as typed attributes", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:EstimatedOverallContractAmount currencyID="EUR">1000000</cbc:EstimatedOverallContractAmount>',
            );
            expect(xml).toContain(
                '<cbc:Description languageID="FRA">Concession de service public</cbc:Description>',
            );
        });

        it("writes the author-supplied currency on an amount", () => {
            // Arrange
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-27-Procedure-Currency#0": "BGN",
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:EstimatedOverallContractAmount currencyID="BGN">1000000</cbc:EstimatedOverallContractAmount>',
            );
        });

        it("omits a stale answer left on a hidden attribute field and keeps the visible owner's fallback", () => {
            // Arrange
            const model = loadModel();
            const staleCurrency = "BGN";
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-27-Procedure-Currency#0": staleCurrency,
                },
            };
            const hiddenNodeIds = new Set(["BT-27-Procedure-Currency"]);

            // Act
            const xml = serializeAnswersToUbl(
                answers,
                model,
                undefined,
                [],
                hiddenNodeIds,
            );

            // Assert
            expect(xml).toContain(
                '<cbc:EstimatedOverallContractAmount currencyID="EUR">1000000</cbc:EstimatedOverallContractAmount>',
            );
            expect(xml).not.toContain(`currencyID="${staleCurrency}"`);
        });

        it("falls back to a currencyID so an amount is never emitted XSD-invalid", () => {
            // Arrange
            const model = loadModel();
            const values = { ...goldenAnswers.values };
            delete values["BT-27-Procedure-Currency#0"];
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values,
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:EstimatedOverallContractAmount currencyID="EUR">1000000</cbc:EstimatedOverallContractAmount>',
            );
        });

        it("emits a separate container per field that shares an intermediate tag but not the element", () => {
            // Arrange — BT-11 and BT-740 both live at cac:ContractingPartyType/
            // cbc:PartyTypeCode; UBL allows one PartyTypeCode per wrapper, so each
            // needs its own cac:ContractingPartyType.
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-11-Procedure-Buyer#0.0": "body-pl-la",
                    "BT-740-Procedure-Buyer#0.0": "cont-ent",
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            const wrappers = xml.match(/<cac:ContractingPartyType>/g) ?? [];
            expect(wrappers).toHaveLength(2);
            expect(xml).toContain(
                '<cbc:PartyTypeCode listName="buyer-legal-type">body-pl-la</cbc:PartyTypeCode>',
            );
            expect(xml).toContain(
                '<cbc:PartyTypeCode listName="buyer-contracting-type">cont-ent</cbc:PartyTypeCode>',
            );
        });

        it("auto-assigns sequential locked identifiers to each repeatable organisation", () => {
            // Arrange
            const model = loadModel();

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:ID schemeName="organization">ORG-0001</cbc:ID>',
            );
            expect(xml).toContain(
                '<cbc:ID schemeName="organization">ORG-0002</cbc:ID>',
            );
            expect(indexOf(xml, "ORG-0001")).toBeLessThan(
                indexOf(xml, "ORG-0002"),
            );
        });

        it("synthesizes a repeatable entity identifier that the author never typed", () => {
            // Arrange
            const model = loadModel();
            const lotIdWasAnswered = Object.keys(goldenAnswers.values).some(
                (key) => key.startsWith("BT-137-Lot#"),
            );

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(lotIdWasAnswered).toBe(false);
            expect(xml).toContain('<cbc:ID schemeName="Lot">LOT-0001</cbc:ID>');
        });

        // A draft seeded before one of the app's instance paths moved keeps the
        // old answer key beside the new one, and both resolve to the same entity
        // instance. The identifier admits one element there, so the notice must
        // carry a single id rather than two an XSD parser rejects.
        it("emits one identifier when the same entity is identified at two instance depths", () => {
            // Arrange
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "OPT-200-Organization-Company#0.0": "ORG-0001",
                    "OPT-200-Organization-Company#0.0.0": "ORG-0001",
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(
                xml.match(
                    /<cbc:ID schemeName="organization">ORG-0001<\/cbc:ID>/g,
                ),
            ).toHaveLength(1);
        });

        it("derives the schemeName of a reference the SDK leaves unpreset from the referenced organisation id", () => {
            // Arrange
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "OPT-301-Lot-ReviewOrg#0.0": "ORG-0002",
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(xml).toMatch(
                /<cac:AppealReceiverParty>\s*<cac:PartyIdentification>\s*<cbc:ID schemeName="organization">ORG-0002<\/cbc:ID>/,
            );
        });

        it("derives the touchpoint schemeName when the reference points at a touchpoint id", () => {
            // Arrange
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "OPT-301-Lot-ReviewOrg#0.0": "TPO-0007",
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(xml).toContain(
                '<cbc:ID schemeName="touchpoint">TPO-0007</cbc:ID>',
            );
        });

        it("escapes XML special characters in answered values", () => {
            // Arrange
            const model = loadModel();
            const value = "R&D <services> & concessions";
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-24-Procedure#0": value,
                },
            };

            // Act
            const xml = serializeAnswersToUbl(answers, model);

            // Assert
            expect(xml).toContain("R&amp;D &lt;services&gt; &amp; concessions");
            expect(xml).not.toContain(value);
        });

        it("omits a value left in a node hidden by its visibleWhen predicate", () => {
            // Arrange
            const model = loadModel();
            const hiddenDescription = "SECRET-LEGAL-FORM";
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-761-Lot#0.0": "false",
                    "BT-76-Lot#0.0": hiddenDescription,
                },
            };

            // Act
            const gated = serializeAnswersToUbl(
                answers,
                model,
                legalFormVisibility,
            );
            const ungated = serializeAnswersToUbl(answers, model);

            // Assert
            expect(ungated).toContain(hiddenDescription);
            expect(gated).not.toContain(hiddenDescription);
        });

        it("keeps a value in a node its visibleWhen predicate shows", () => {
            // Arrange
            const model = loadModel();
            const shownDescription = "SHOWN-LEGAL-FORM";
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                values: {
                    ...goldenAnswers.values,
                    "BT-761-Lot#0.0": "true",
                    "BT-76-Lot#0.0": shownDescription,
                },
            };

            // Act
            const xml = serializeAnswersToUbl(
                answers,
                model,
                legalFormVisibility,
            );

            // Assert
            expect(xml).toContain(shownDescription);
        });

        it("matches the committed subtype-19 reference notice byte for byte", () => {
            // Arrange
            const model = loadModel();
            const expected = readFileSync(
                join(
                    dirname(fileURLToPath(import.meta.url)),
                    "fixtures",
                    "cn-19-reference.xml",
                ),
                "utf8",
            );

            // Act
            const xml = serializeAnswersToUbl(goldenAnswers, model);

            // Assert
            expect(xml).toBe(expected);
        });
    });

    describe("failure", () => {
        it("throws for a form key with no mapped UBL root element", () => {
            // Arrange
            const model = loadModel();
            const answers: PublicationFormAnswers = {
                ...goldenAnswers,
                formKey: "bg:concession-decision",
            };

            // Act + Assert
            expect(() => serializeAnswersToUbl(answers, model)).toThrow(
                /root element/,
            );
        });
    });
});
