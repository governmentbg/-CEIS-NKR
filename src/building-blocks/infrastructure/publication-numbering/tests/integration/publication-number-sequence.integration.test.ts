import { describe, expect, it } from "vitest";

import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { executeInTransaction } from "../../../database";
import { publicationNumberSequenceRepository } from "../../publication-number-sequence-repository";

describe("publicationNumberSequenceRepository.nextValue", () => {
    describe("success", () => {
        it("allocates contiguous, gapless values for a counter under concurrency", async () => {
            // Arrange
            const sequenceName = uniqueName("seq");
            const allocationCount = 20;

            // Act — every allocation races in its own transaction.
            const values = await Promise.all(
                Array.from({ length: allocationCount }, () =>
                    executeInTransaction(() =>
                        publicationNumberSequenceRepository.nextValue(
                            sequenceName,
                        ),
                    ),
                ),
            );

            // Assert — exactly 1..N, no duplicates, no gaps.
            const sorted = [...values].sort((first, second) => first - second);
            expect(sorted).toEqual(
                Array.from(
                    { length: allocationCount },
                    (_, index) => index + 1,
                ),
            );
        });

        it("keeps each named counter independent", async () => {
            // Arrange
            const firstName = uniqueName("seq-a");
            const secondName = uniqueName("seq-b");

            // Act
            const firstA = await executeInTransaction(() =>
                publicationNumberSequenceRepository.nextValue(firstName),
            );
            const secondA = await executeInTransaction(() =>
                publicationNumberSequenceRepository.nextValue(firstName),
            );
            const firstB = await executeInTransaction(() =>
                publicationNumberSequenceRepository.nextValue(secondName),
            );

            // Assert
            expect(firstA).toBe(1);
            expect(secondA).toBe(2);
            expect(firstB).toBe(1);
        });

        it("releases the allocation on rollback, leaving no gap", async () => {
            // Arrange
            const sequenceName = uniqueName("seq-rollback");
            const first = await executeInTransaction(() =>
                publicationNumberSequenceRepository.nextValue(sequenceName),
            );

            // Act — allocate, then abort the transaction.
            await expect(
                executeInTransaction(async () => {
                    await publicationNumberSequenceRepository.nextValue(
                        sequenceName,
                    );
                    throw new Error("forced rollback");
                }),
            ).rejects.toThrow("forced rollback");
            const afterRollback = await executeInTransaction(() =>
                publicationNumberSequenceRepository.nextValue(sequenceName),
            );

            // Assert — the rolled-back value is reused, so the sequence stays gapless.
            expect(first).toBe(1);
            expect(afterRollback).toBe(2);
        });
    });
});
