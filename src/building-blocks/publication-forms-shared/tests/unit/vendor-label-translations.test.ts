import { describe, expect, it } from "vitest";

import {
    buildLabelTranslations,
    type LabelContentNode,
    parseLabelNameEntries,
} from "../../application/providers/eforms/vendor-label-translations";

const propertiesXml = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE properties SYSTEM "http://java.sun.com/dtd/properties.dtd">
<properties>
<comment>eForms SDK translations</comment>
<entry key="field|name|BT-21-Procedure">Title &amp; Subtitle</entry>
<entry key="field|description|BT-21-Procedure">A longer description that must be ignored.</entry>
<entry key="group|name|GR-Procedure">Procedure</entry>
</properties>`;

function emptyEntries() {
    return {
        en: new Map<string, string>(),
        bg: new Map<string, string>(),
    };
}

describe("parseLabelNameEntries", () => {
    describe("success", () => {
        it("parses field and group name entries with decoded entities", () => {
            // Arrange
            const xml = propertiesXml;

            // Act
            const entries = parseLabelNameEntries(xml);

            // Assert
            expect(entries.get("field|name|BT-21-Procedure")).toBe(
                "Title & Subtitle",
            );
            expect(entries.get("group|name|GR-Procedure")).toBe("Procedure");
        });

        it("ignores description entries", () => {
            // Arrange
            const xml = propertiesXml;

            // Act
            const entries = parseLabelNameEntries(xml);

            // Assert
            expect(entries.size).toBe(2);
            expect(entries.has("field|description|BT-21-Procedure")).toBe(
                false,
            );
        });
    });
});

describe("buildLabelTranslations", () => {
    describe("success", () => {
        it("resolves each node by its _label key in both languages", () => {
            // Arrange
            const content: readonly LabelContentNode[] = [
                {
                    id: "GR-Procedure",
                    contentType: "group",
                    _label: "group|name|GR-Procedure",
                    content: [
                        {
                            id: "BT-21-Procedure",
                            contentType: "field",
                            _label: "field|name|BT-21-Procedure",
                        },
                    ],
                },
            ];
            const entries = {
                en: new Map([
                    ["group|name|GR-Procedure", "Procedure"],
                    ["field|name|BT-21-Procedure", "Title"],
                ]),
                bg: new Map([
                    ["group|name|GR-Procedure", "Процедура"],
                    ["field|name|BT-21-Procedure", "Заглавие"],
                ]),
            };

            // Act
            const { labels, missingEn, missingBg } = buildLabelTranslations(
                content,
                entries,
            );

            // Assert
            expect(labels).toEqual({
                "BT-21-Procedure": { en: "Title", bg: "Заглавие" },
                "GR-Procedure": { en: "Procedure", bg: "Процедура" },
            });
            expect(missingEn).toEqual([]);
            expect(missingBg).toEqual([]);
        });

        it("falls back to the description and then the id for a missing English entry", () => {
            // Arrange
            const content: readonly LabelContentNode[] = [
                {
                    id: "BT-21-Procedure",
                    contentType: "field",
                    _label: "field|name|BT-21-Procedure",
                    description: "Title",
                },
                {
                    id: "BT-24-Procedure",
                    contentType: "field",
                    _label: "field|name|BT-24-Procedure",
                },
            ];

            // Act
            const { labels, missingEn } = buildLabelTranslations(
                content,
                emptyEntries(),
            );

            // Assert
            expect(labels["BT-21-Procedure"]?.en).toBe("Title");
            expect(labels["BT-24-Procedure"]?.en).toBe("BT-24-Procedure");
            expect(missingEn).toEqual(["BT-21-Procedure", "BT-24-Procedure"]);
        });

        it("falls back to the English value for a missing Bulgarian entry and reports it", () => {
            // Arrange
            const content: readonly LabelContentNode[] = [
                {
                    id: "BT-21-Procedure",
                    contentType: "field",
                    _label: "field|name|BT-21-Procedure",
                },
            ];
            const entries = {
                en: new Map([["field|name|BT-21-Procedure", "Title"]]),
                bg: new Map<string, string>(),
            };

            // Act
            const { labels, missingEn, missingBg } = buildLabelTranslations(
                content,
                entries,
            );

            // Assert
            expect(labels["BT-21-Procedure"]).toEqual({
                en: "Title",
                bg: "Title",
            });
            expect(missingEn).toEqual([]);
            expect(missingBg).toEqual(["BT-21-Procedure"]);
        });

        it("derives the lookup key from the content type and id when _label is absent", () => {
            // Arrange
            const content: readonly LabelContentNode[] = [
                {
                    id: "GR-Procedure",
                    contentType: "group",
                },
            ];
            const entries = {
                en: new Map([["group|name|GR-Procedure", "Procedure"]]),
                bg: new Map([["group|name|GR-Procedure", "Процедура"]]),
            };

            // Act
            const { labels } = buildLabelTranslations(content, entries);

            // Assert
            expect(labels["GR-Procedure"]).toEqual({
                en: "Procedure",
                bg: "Процедура",
            });
        });

        it("keeps the first node's label when the same id appears again later in the content tree", () => {
            // Arrange
            const repeatedId = "GR-Procedure";
            const content: readonly LabelContentNode[] = [
                {
                    id: repeatedId,
                    contentType: "group",
                    _label: "group|name|GR-Procedure",
                    content: [
                        {
                            id: repeatedId,
                            contentType: "group",
                            _label: "group|name|GR-Other",
                        },
                    ],
                },
            ];
            const entries = {
                en: new Map([
                    ["group|name|GR-Procedure", "Procedure"],
                    ["group|name|GR-Other", "Other"],
                ]),
                bg: new Map([["group|name|GR-Procedure", "Процедура"]]),
            };

            // Act
            const { labels, missingBg } = buildLabelTranslations(
                content,
                entries,
            );

            // Assert
            expect(labels).toEqual({
                [repeatedId]: { en: "Procedure", bg: "Процедура" },
            });
            expect(missingBg).toEqual([]);
        });
    });
});
