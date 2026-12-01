import { afterEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "../../ids";

const maxSequence = 0xfff;

function readTimestampMs(uuid: string): number {
    const [timeHigh, timeLow] = uuid.split("-");

    return Number.parseInt(`${timeHigh}${timeLow}`, 16);
}

function readSequence(uuid: string): number {
    return Number.parseInt(uuid.split("-")[2].slice(1), 16);
}

afterEach(() => {
    vi.useRealTimers();
});

describe("createUuid", () => {
    describe("success", () => {
        it("moves to the next millisecond once the sequence of a frozen millisecond is exhausted", () => {
            // Arrange
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(Date.now());
            const idCount = maxSequence + 2;

            // Act
            const ids = Array.from({ length: idCount }, () => createUuid());

            // Assert
            const rolloverIndex = ids.findIndex(
                (id, index) =>
                    index > 0 &&
                    readTimestampMs(id) === readTimestampMs(ids[index - 1]) + 1,
            );
            expect(rolloverIndex).toBeGreaterThan(0);
            expect(readSequence(ids[rolloverIndex - 1])).toBe(maxSequence);
            expect(readSequence(ids[rolloverIndex])).toBe(0);
            expect([...ids].sort()).toEqual(ids);
            expect(new Set(ids).size).toBe(idCount);
        });
    });
});
