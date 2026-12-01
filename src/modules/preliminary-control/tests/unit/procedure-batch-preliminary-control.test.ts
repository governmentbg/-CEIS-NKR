import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    ProcedureBatchPreliminaryControl,
    ProcedureBatchPreliminaryControlNameMaxLength,
} from "../../domain/procedure-batch-preliminary-control";

describe("ProcedureBatchPreliminaryControl.create", () => {
    describe("success", () => {
        it("trims the name and assigns an id", () => {
            // Arrange
            const name = "Морски плаж „Север“";

            // Act
            const result = ProcedureBatchPreliminaryControl.create({
                name: `  ${name}  `,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.control.name).toBe(name);
            expect(result.value.control.id).toEqual(expect.any(String));
        });
    });

    describe("failure", () => {
        it("rejects a whitespace-only name", () => {
            // Arrange
            const name = "   ";

            // Act
            const result = ProcedureBatchPreliminaryControl.create({ name });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name longer than the maximum length", () => {
            // Arrange
            const name = "а".repeat(
                ProcedureBatchPreliminaryControlNameMaxLength + 1,
            );

            // Act
            const result = ProcedureBatchPreliminaryControl.create({ name });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });
    });
});

describe("ProcedureBatchPreliminaryControl.rename", () => {
    describe("success", () => {
        it("replaces the name with the trimmed new one", () => {
            // Arrange
            const control = new ProcedureBatchPreliminaryControl({
                id: "0199a5c1-0000-7000-8000-000000000001",
                name: "Стар",
            });
            const newName = "Нов";

            // Act
            const result = control.rename(` ${newName} `);

            // Assert
            expectSuccessResult(result);
            expect(control.name).toBe(newName);
        });
    });

    describe("failure", () => {
        it("rejects an empty name and keeps the current one", () => {
            // Arrange
            const currentName = "Текущо";
            const control = new ProcedureBatchPreliminaryControl({
                id: "0199a5c1-0000-7000-8000-000000000001",
                name: currentName,
            });

            // Act
            const result = control.rename("");

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
            expect(control.name).toBe(currentName);
        });
    });
});
