import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { validateReportingYear } from "../../domain/concession-execution-info-rules";

const today = new Date("2026-09-29T10:00:00.000Z");
const contractSignedOn = new Date("2024-05-01T00:00:00.000Z");
const errors = str.concessions.executionInfo.errors;

describe("validateReportingYear", () => {
    describe("success", () => {
        it("accepts the current calendar year", () => {
            // Arrange
            const year = 2026;

            // Act
            const result = validateReportingYear(year, contractSignedOn, today);

            // Assert
            expectSuccessResult(result);
        });

        it("accepts the year the contract was signed", () => {
            // Arrange
            const year = contractSignedOn.getUTCFullYear();

            // Act
            const result = validateReportingYear(year, contractSignedOn, today);

            // Assert
            expectSuccessResult(result);
        });

        it("accepts any past year when the concession records no signing date", () => {
            // Arrange
            const year = 1999;

            // Act
            const result = validateReportingYear(year, null, today);

            // Assert
            expectSuccessResult(result);
        });

        it("judges the current year in the register's time zone rather than UTC", () => {
            // Arrange
            const newYearsEveInSofia = new Date("2026-12-31T22:30:00.000Z");
            const year = 2027;

            // Act
            const result = validateReportingYear(
                year,
                null,
                newYearsEveInSofia,
            );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a year after the current one", () => {
            // Arrange
            const year = 2027;

            // Act
            const result = validateReportingYear(year, contractSignedOn, today);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(result.error.messageKeyword).toBe(errors.yearInFuture);
        });

        it("rejects a year before the contract was signed", () => {
            // Arrange
            const year = contractSignedOn.getUTCFullYear() - 1;

            // Act
            const result = validateReportingYear(year, contractSignedOn, today);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(result.error.messageKeyword).toBe(errors.yearBeforeContract);
        });

        it.each([
            { label: "a three-digit year", year: 999 },
            { label: "a five-digit year", year: 10_000 },
            { label: "a fractional year", year: 2025.5 },
            { label: "an unparseable year", year: Number.NaN },
        ])("rejects $label as invalid", ({ year }) => {
            // Act
            const result = validateReportingYear(year, null, today);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(result.error.messageKeyword).toBe(errors.yearInvalid);
        });
    });
});
