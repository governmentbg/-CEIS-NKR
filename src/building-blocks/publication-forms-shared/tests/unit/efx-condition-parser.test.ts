import { describe, expect, it } from "vitest";

import {
    negatePredicate,
    parseEfxCondition,
} from "../../application/providers/eforms/sdk/efx-condition-parser";

describe("parseEfxCondition", () => {
    describe("success", () => {
        it("strips the SDK context-and-placeholder wrapper before parsing", () => {
            // Arrange
            const bare = "not(BT-761-Lot == 'true')";
            // eForms stores conditions as `{ND-Context} ${expression}`; the
            // literal `${` is escaped so it is data, not interpolation.
            const wrapped = `{ND-TendererLegalForm} \${${bare}}`;

            // Act
            const fromWrapped = parseEfxCondition(wrapped);
            const fromBare = parseEfxCondition(bare);

            // Assert
            expect(fromWrapped).toEqual(fromBare);
        });

        it("parses an indicator equality wrapped in a boolean not", () => {
            // Arrange
            const condition = "not(BT-761-Lot == 'true')";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "not",
                operand: {
                    op: "eq",
                    field: { id: "BT-761-Lot", absolute: false },
                    value: "true",
                },
            });
        });

        it("normalizes a bareword TRUE literal to the codelist 'true' value", () => {
            // Arrange
            const condition = "not(BT-767-Lot == TRUE)";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "not",
                operand: {
                    op: "eq",
                    field: { id: "BT-767-Lot", absolute: false },
                    value: "true",
                },
            });
        });

        it("parses a not-in list combined with an is-not-present check", () => {
            // Arrange
            const condition =
                "BT-771-Lot not in ('late-all','late-some') or BT-771-Lot is not present";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "or",
                operands: [
                    {
                        op: "notIn",
                        field: { id: "BT-771-Lot", absolute: false },
                        values: ["late-all", "late-some"],
                    },
                    {
                        op: "absent",
                        field: { id: "BT-771-Lot", absolute: false },
                    },
                ],
            });
        });

        it("parses an unquoted codelist code in a membership list", () => {
            // Arrange
            const condition =
                "BT-514-Organization-Company not in (nuts-country)";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "notIn",
                field: { id: "BT-514-Organization-Company", absolute: false },
                values: ["nuts-country"],
            });
        });

        it("parses a count over an absolute path compared to an integer", () => {
            // Arrange
            const condition = "count(/BT-137-Lot) < 2";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "compare",
                term: {
                    fn: "count",
                    field: { id: "BT-137-Lot", absolute: true },
                },
                cmp: "<",
                value: 2,
            });
        });

        it("parses a parenthesised group as one operand of a conjunction", () => {
            // Arrange
            const condition =
                "(BT-1-Lot is present) and BT-2-Lot is not present";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "and",
                operands: [
                    {
                        op: "present",
                        field: { id: "BT-1-Lot", absolute: false },
                    },
                    {
                        op: "absent",
                        field: { id: "BT-2-Lot", absolute: false },
                    },
                ],
            });
        });

        it("parses a membership list of quoted values", () => {
            // Arrange
            const condition = "BT-1-Lot in ('alpha', 'beta')";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "in",
                field: { id: "BT-1-Lot", absolute: false },
                values: ["alpha", "beta"],
            });
        });

        it("parses a not-in check against another field", () => {
            // Arrange
            const condition = "BT-1-Lot not in OPT-2-Lot";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "notInField",
                field: { id: "BT-1-Lot", absolute: false },
                other: { id: "OPT-2-Lot", absolute: false },
            });
        });

        it("parses a not-equal comparison against a quoted value", () => {
            // Arrange
            const condition = "BT-1-Lot != 'alpha'";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "ne",
                field: { id: "BT-1-Lot", absolute: false },
                value: "alpha",
            });
        });

        it("normalizes a FALSE literal to the codelist 'false' value", () => {
            // Arrange
            const condition = "BT-1-Lot == FALSE";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "eq",
                field: { id: "BT-1-Lot", absolute: false },
                value: "false",
            });
        });

        it("parses a numeric comparison against a field value", () => {
            // Arrange
            const condition = "not(BT-58-Lot > 0)";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "not",
                operand: {
                    op: "compare",
                    term: {
                        fn: "value",
                        field: { id: "BT-58-Lot", absolute: false },
                    },
                    cmp: ">",
                    value: 0,
                },
            });
        });

        it("parses field-to-field membership", () => {
            // Arrange
            const condition =
                "OPT-200-Organization-Company in OPT-300-Procedure-Buyer";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "inField",
                field: { id: "OPT-200-Organization-Company", absolute: false },
                other: { id: "OPT-300-Procedure-Buyer", absolute: false },
            });
        });

        it("keeps parentheses inside a field id as part of the identifier", () => {
            // Arrange
            const condition = "BT-141(a)-notice is not present";

            // Act
            const predicate = parseEfxCondition(condition);

            // Assert
            expect(predicate).toEqual({
                op: "absent",
                field: { id: "BT-141(a)-notice", absolute: false },
            });
        });

        it("collapses the not around a negated condition into the positive predicate", () => {
            // Arrange
            const forbidden = parseEfxCondition("not(BT-761-Lot == 'true')");

            // Act
            const visibleWhen = negatePredicate(forbidden);

            // Assert
            expect(visibleWhen).toEqual({
                op: "eq",
                field: { id: "BT-761-Lot", absolute: false },
                value: "true",
            });
        });

        it("wraps a positive condition in a not to build its visible-when predicate", () => {
            // Arrange
            const forbidden = parseEfxCondition(
                "BT-513-Organization-Company is not present",
            );

            // Act
            const visibleWhen = negatePredicate(forbidden);

            // Assert
            expect(visibleWhen).toEqual({
                op: "not",
                operand: {
                    op: "absent",
                    field: {
                        id: "BT-513-Organization-Company",
                        absolute: false,
                    },
                },
            });
        });
    });

    describe("failure", () => {
        it("throws for a bare field with no operator", () => {
            // Arrange
            const condition = "BT-1-Lot";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(/after field/);
        });

        it("throws for an unterminated string literal", () => {
            // Arrange
            const condition = "BT-1-Lot == 'oops";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Unterminated string/,
            );
        });

        it("throws for trailing tokens after a complete expression", () => {
            // Arrange
            const condition = "BT-1-Lot is present bogus";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(/trailing/);
        });

        it("throws for a character outside the supported subset", () => {
            // Arrange
            const condition = "BT-1-Lot @ 'x'";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Unexpected character/,
            );
        });

        it("throws for an empty condition", () => {
            // Arrange
            const condition = "";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Unexpected end of condition/,
            );
        });

        it("throws when an operator stands where an operand is expected", () => {
            // Arrange
            const condition = "== 5";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Unexpected token "=="/,
            );
        });

        it("throws when a count term is not closed by a parenthesis", () => {
            // Arrange
            const condition = "count(BT-1-Lot == 'x')";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Expected "\)" but found "=="/,
            );
        });

        it("throws for an equality against a count, which has no field operand", () => {
            // Arrange
            const condition = "count(BT-1-Lot) == 'x'";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /requires a field operand/,
            );
        });

        it("throws for a non-numeric operand after a count comparison", () => {
            // Arrange
            const condition = "count(BT-1-Lot) < 'x'";

            // Act + Assert
            expect(() => parseEfxCondition(condition)).toThrow(
                /Expected a number after "<"/,
            );
        });
    });
});
