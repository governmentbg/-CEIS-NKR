import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    Concedent,
    ConcedentNameMaxLength,
    type CreateConcedentInput,
} from "../../domain/concedent";
import {
    ConcedentCreatedEvent,
    ConcedentUpdatedEvent,
} from "../../domain/domain-events";

function buildCreateConcedentInput(
    overrides: Partial<CreateConcedentInput> = {},
): CreateConcedentInput {
    return {
        organizationId: "11111111-1111-7111-8111-111111111111",
        concedentType: ConcedentType.State,
        organizationName: "Acme Organization",
        concedentName: "Acme Concedent",
        invitationEmail: "owner@example.test",
        ...overrides,
    };
}

function buildConcedent(overrides: Partial<Concedent> = {}): Concedent {
    return new Concedent({
        id: "22222222-2222-7222-8222-222222222222",
        organizationId: "11111111-1111-7111-8111-111111111111",
        concedentType: ConcedentType.State,
        organizationName: "Initial Organization",
        concedentName: "Initial Concedent",
        nameHistory: [],
        ...overrides,
    });
}

describe("Concedent.create", () => {
    describe("success", () => {
        it("trims both names and emits ConcedentCreatedEvent", () => {
            // Arrange
            const organizationName = "Acme Organization";
            const concedentName = "Acme Concedent";
            const input = buildCreateConcedentInput({
                organizationName: `  ${organizationName}  `,
                concedentName: `  ${concedentName}  `,
            });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concedent.organizationName).toBe(
                organizationName,
            );
            expect(result.value.concedent.concedentName).toBe(concedentName);
            expect(result.value.concedent.organizationId).toBe(
                input.organizationId,
            );
            expect(result.value.concedent.concedentType).toBe(
                input.concedentType,
            );
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                ConcedentCreatedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                concedentId: result.value.concedent.id,
                organizationId: input.organizationId,
            });
        });

        it("accepts names longer than 50 characters", () => {
            // Arrange
            const organizationName =
                "Министерство на регионалното развитие и благоустройството";
            const concedentName =
                "Министър на регионалното развитие и благоустройството";
            const input = buildCreateConcedentInput({
                organizationName,
                concedentName,
            });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concedent.organizationName).toBe(
                organizationName,
            );
            expect(result.value.concedent.concedentName).toBe(concedentName);
        });
    });

    describe("failure", () => {
        it("rejects an empty organization name", () => {
            // Arrange
            const input = buildCreateConcedentInput({
                organizationName: "   ",
            });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectFailureResult(result, {
                issuePaths: [["organizationName"]],
            });
        });

        it("rejects an empty concedent name", () => {
            // Arrange
            const input = buildCreateConcedentInput({ concedentName: "   " });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["concedentName"]] });
        });

        it("rejects an organization name that exceeds the max length", () => {
            // Arrange
            const input = buildCreateConcedentInput({
                organizationName: "x".repeat(ConcedentNameMaxLength + 1),
            });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectFailureResult(result, {
                issuePaths: [["organizationName"]],
            });
        });

        it("rejects a concedent name that exceeds the max length", () => {
            // Arrange
            const input = buildCreateConcedentInput({
                concedentName: "x".repeat(ConcedentNameMaxLength + 1),
            });

            // Act
            const result = Concedent.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["concedentName"]] });
        });
    });
});

describe("Concedent.update", () => {
    describe("success", () => {
        it("trims both names and emits ConcedentUpdatedEvent", () => {
            // Arrange
            const organizationName = "New Organization";
            const concedentName = "New Concedent";
            const concedent = buildConcedent({
                organizationName: "Old Organization",
                concedentName: "Old Concedent",
            });
            const concedentId = concedent.id;
            const organizationId = concedent.organizationId;
            const originalConcedentType = concedent.concedentType;

            // Act
            const result = concedent.update(
                `  ${organizationName}  `,
                `  ${concedentName}  `,
            );

            // Assert
            expectSuccessResult(result);
            expect(concedent.organizationName).toBe(organizationName);
            expect(concedent.concedentName).toBe(concedentName);
            expect(concedent.id).toBe(concedentId);
            expect(concedent.concedentType).toBe(originalConcedentType);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.type).toBe(
                ConcedentUpdatedEvent.type,
            );
            expect(result.value.domainEvents[0]?.payload).toEqual({
                concedentId,
                organizationId,
            });
        });

        it("records the outgoing concedent name in nameHistory, using createdAt as fromDate for the first rename", () => {
            // Arrange
            const createdAt = new Date("2020-01-01T00:00:00.000Z");
            const oldConcedentName = "Old Concedent";
            const newConcedentName = "New Concedent";
            const concedent = buildConcedent({
                createdAt,
                concedentName: oldConcedentName,
            });
            const beforeUpdate = new Date();

            // Act
            const result = concedent.update(
                "Valid Organization",
                newConcedentName,
            );

            // Assert
            expectSuccessResult(result);
            expect(concedent.nameHistory).toHaveLength(1);
            const [entry] = concedent.nameHistory;
            expect(entry?.oldName).toBe(oldConcedentName);
            expect(entry?.fromDate).toEqual(createdAt);
            expect(entry?.toDate.getTime()).toBeGreaterThanOrEqual(
                beforeUpdate.getTime(),
            );
        });

        it("chains fromDate from the previous entry's toDate on a second rename", () => {
            // Arrange
            const concedent = buildConcedent({
                concedentName: "First Concedent",
            });
            const firstUpdate = concedent.update(
                "Valid Organization",
                "Second Concedent",
            );
            expectSuccessResult(firstUpdate);
            const firstEntryToDate = concedent.nameHistory[0]?.toDate;

            // Act
            const result = concedent.update(
                "Valid Organization",
                "Third Concedent",
            );

            // Assert
            expectSuccessResult(result);
            expect(concedent.nameHistory).toHaveLength(2);
            expect(concedent.nameHistory[0]?.oldName).toBe("Second Concedent");
            expect(concedent.nameHistory[0]?.fromDate).toEqual(
                firstEntryToDate,
            );
            expect(concedent.nameHistory[1]?.oldName).toBe("First Concedent");
        });

        it("does not record a history entry when the concedent name is unchanged after trimming", () => {
            // Arrange
            const concedentName = "Stable Concedent";
            const concedent = buildConcedent({ concedentName });

            // Act
            const result = concedent.update(
                "Valid Organization",
                `  ${concedentName}  `,
            );

            // Assert
            expectSuccessResult(result);
            expect(concedent.nameHistory).toHaveLength(0);
        });

        it("does not record a history entry when only the organization name changes", () => {
            // Arrange
            const concedentName = "Stable Concedent";
            const concedent = buildConcedent({
                organizationName: "Old Organization",
                concedentName,
            });

            // Act
            const result = concedent.update("New Organization", concedentName);

            // Assert
            expectSuccessResult(result);
            expect(concedent.nameHistory).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects an empty organization name", () => {
            // Arrange
            const concedent = buildConcedent();

            // Act
            const result = concedent.update("   ", "Valid Concedent");

            // Assert
            expectFailureResult(result, {
                issuePaths: [["organizationName"]],
            });
        });

        it("rejects an empty concedent name", () => {
            // Arrange
            const concedent = buildConcedent();

            // Act
            const result = concedent.update("Valid Organization", "   ");

            // Assert
            expectFailureResult(result, { issuePaths: [["concedentName"]] });
        });

        it("rejects an organization name that exceeds the max length", () => {
            // Arrange
            const concedent = buildConcedent();

            // Act
            const result = concedent.update(
                "x".repeat(ConcedentNameMaxLength + 1),
                "Valid Concedent",
            );

            // Assert
            expectFailureResult(result, {
                issuePaths: [["organizationName"]],
            });
        });

        it("rejects a concedent name that exceeds the max length", () => {
            // Arrange
            const concedent = buildConcedent();

            // Act
            const result = concedent.update(
                "Valid Organization",
                "x".repeat(ConcedentNameMaxLength + 1),
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["concedentName"]] });
        });
    });
});

describe("Concedent.registerContactDetailsUpdated", () => {
    describe("success", () => {
        it("emits ConcedentUpdatedEvent without changing the names", () => {
            // Arrange
            const organizationName = "Initial Organization";
            const concedentName = "Initial Concedent";
            const concedent = buildConcedent({
                organizationName,
                concedentName,
            });
            const concedentId = concedent.id;
            const organizationId = concedent.organizationId;

            // Act
            const result = concedent.registerContactDetailsUpdated();

            // Assert
            expect(concedent.organizationName).toBe(organizationName);
            expect(concedent.concedentName).toBe(concedentName);
            expect(result.domainEvents).toHaveLength(1);
            expect(result.domainEvents[0]?.type).toBe(
                ConcedentUpdatedEvent.type,
            );
            expect(result.domainEvents[0]?.payload).toEqual({
                concedentId,
                organizationId,
            });
        });
    });
});
