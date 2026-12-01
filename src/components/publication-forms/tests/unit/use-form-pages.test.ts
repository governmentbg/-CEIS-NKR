import { describe, expect, it } from "vitest";

import {
    type PublicationFormAnswers,
    type PublicationFormResolvedPage,
    type PublicationFormSchema,
    type PublicationFormSection,
    TedPublicationFormKey,
    type VisibilityPredicate,
} from "@/building-blocks/publication-forms-shared/domain";
import { selectVisiblePages } from "../../use-form-pages";

const sdkVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;

const changeVersionPresent: VisibilityPredicate = {
    op: "present",
    field: { id: "BT-758-notice", absolute: false },
};

function section(
    id: string,
    overrides: Partial<
        Pick<PublicationFormSection, "hidden" | "visibleWhen">
    > = {},
): PublicationFormSection {
    return {
        id,
        label: id,
        repeatable: false,
        ...overrides,
        children: [],
    };
}

function schemaWith(
    sections: readonly PublicationFormSection[],
): PublicationFormSchema {
    return { formKey, providerVersion: sdkVersion, sections, nodes: {} };
}

function pageFor(sectionId: string): PublicationFormResolvedPage {
    return {
        id: `page-${sectionId}`,
        sectionIds: [sectionId],
        tabSectionIds: [],
    };
}

const buyerSection = section("GR-Buyer");
const lotsGroupSection = section("GR-LotsGroup", { hidden: true });
const changeSection = section("GR-Change", {
    visibleWhen: changeVersionPresent,
});

const schema = schemaWith([buyerSection, lotsGroupSection, changeSection]);
const pages = [
    pageFor(buyerSection.id),
    pageFor(lotsGroupSection.id),
    pageFor(changeSection.id),
];

function answersWith(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: sdkVersion,
        repeatableInstances: {},
        values,
    };
}

describe("selectVisiblePages", () => {
    describe("success", () => {
        it("keeps a section without any visibility rule regardless of answers", () => {
            // Arrange
            const answers = answersWith({});

            // Act
            const visible = selectVisiblePages(schema, pages, answers);

            // Assert
            expect(visible.map((page) => page.id)).toContain("page-GR-Buyer");
        });

        it("drops the hidden group-of-lots page and the change page on an original notice", () => {
            // Arrange
            const answers = answersWith({});

            // Act
            const visible = selectVisiblePages(schema, pages, answers);

            // Assert
            const ids = visible.map((page) => page.id);
            expect(ids).not.toContain("page-GR-LotsGroup");
            expect(ids).not.toContain("page-GR-Change");
        });

        it("keeps the hidden group-of-lots page dropped even when lots are present", () => {
            // Arrange
            const answers = answersWith({
                "BT-137-Lot#0.0": "LOT-0001",
                "BT-137-Lot#0.1": "LOT-0002",
            });

            // Act
            const visible = selectVisiblePages(schema, pages, answers);

            // Assert
            expect(visible.map((page) => page.id)).not.toContain(
                "page-GR-LotsGroup",
            );
        });

        it("keeps the change page once the change-version identifier is present", () => {
            // Arrange
            const answers = answersWith({ "BT-758-notice#0": "12345678-2024" });

            // Act
            const visible = selectVisiblePages(schema, pages, answers);

            // Assert
            expect(visible.map((page) => page.id)).toContain("page-GR-Change");
        });
    });
});
