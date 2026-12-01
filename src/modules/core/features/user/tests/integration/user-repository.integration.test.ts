import { describe, expect, it } from "vitest";

import { findSeededSystemAdministrator } from "@/tests/integration/test-repository";

import { userRepository } from "../../infrastructure/user-repository";

describe("userRepository.findByIdForUpdate", () => {
    describe("failure", () => {
        it("refuses to lock a user outside a transaction", async () => {
            // Arrange
            const administrator = await findSeededSystemAdministrator();

            // Act / Assert
            await expect(
                userRepository.findByIdForUpdate(administrator.id),
            ).rejects.toThrow();
        });
    });
});
