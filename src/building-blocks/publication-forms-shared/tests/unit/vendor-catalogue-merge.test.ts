import { describe, expect, it } from "vitest";

import { planCatalogueMerge } from "../../application/providers/eforms/vendor-catalogue-merge";

const managedPrefix = "str_publication_form_";

describe("planCatalogueMerge", () => {
    describe("success", () => {
        it("appends missing managed keys sorted with their seed values", () => {
            // Arrange
            const catalogue = { str_core_login: "Login" };
            const expectedEntries = new Map([
                ["str_publication_form_GR-Procedure", "Procedure"],
                ["str_publication_form_BT-21-Procedure", "Title"],
            ]);

            // Act
            const plan = planCatalogueMerge(
                catalogue,
                expectedEntries,
                managedPrefix,
            );

            // Assert
            expect(plan.addedKeys).toEqual([
                "str_publication_form_BT-21-Procedure",
                "str_publication_form_GR-Procedure",
            ]);
            expect(Object.keys(plan.next)).toEqual([
                "str_core_login",
                "str_publication_form_BT-21-Procedure",
                "str_publication_form_GR-Procedure",
            ]);
            expect(plan.next["str_publication_form_BT-21-Procedure"]).toBe(
                "Title",
            );
        });

        it("keeps the existing value of a managed key instead of the new seed", () => {
            // Arrange
            const manuallyUpdatedValue = "Заглавие (редактирано)";
            const catalogue = {
                "str_publication_form_BT-21-Procedure": manuallyUpdatedValue,
            };
            const expectedEntries = new Map([
                ["str_publication_form_BT-21-Procedure", "Title"],
            ]);

            // Act
            const plan = planCatalogueMerge(
                catalogue,
                expectedEntries,
                managedPrefix,
            );

            // Assert
            expect(plan.next["str_publication_form_BT-21-Procedure"]).toBe(
                manuallyUpdatedValue,
            );
            expect(plan.addedKeys).toEqual([]);
            expect(plan.prunedKeys).toEqual([]);
        });

        it("prunes a stale managed key that is no longer expected", () => {
            // Arrange
            const catalogue = {
                "str_publication_form_BT-99-Removed": "Removed field",
                "str_publication_form_BT-21-Procedure": "Title",
            };
            const expectedEntries = new Map([
                ["str_publication_form_BT-21-Procedure", "Title"],
            ]);

            // Act
            const plan = planCatalogueMerge(
                catalogue,
                expectedEntries,
                managedPrefix,
            );

            // Assert
            expect(plan.prunedKeys).toEqual([
                "str_publication_form_BT-99-Removed",
            ]);
            expect(plan.next).toEqual({
                "str_publication_form_BT-21-Procedure": "Title",
            });
        });

        it("never touches keys outside the managed prefix, including the plural chrome prefix", () => {
            // Arrange
            const catalogue = {
                str_publication_forms_repeatable_add: "Add",
                str_core_login: "Login",
            };
            const expectedEntries = new Map<string, string>();

            // Act
            const plan = planCatalogueMerge(
                catalogue,
                expectedEntries,
                managedPrefix,
            );

            // Assert
            expect(plan.next).toEqual(catalogue);
            expect(plan.prunedKeys).toEqual([]);
        });

        it("preserves the original order of existing entries and appends new keys after them", () => {
            // Arrange
            const catalogue = {
                str_zebra: "Z",
                str_alpha: "A",
            };
            const expectedEntries = new Map([
                ["str_publication_form_A", "First"],
            ]);

            // Act
            const plan = planCatalogueMerge(
                catalogue,
                expectedEntries,
                managedPrefix,
            );

            // Assert
            expect(Object.keys(plan.next)).toEqual([
                "str_zebra",
                "str_alpha",
                "str_publication_form_A",
            ]);
        });
    });
});
