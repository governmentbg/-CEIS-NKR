import { describe, expect, it } from "vitest";

import type { CultureType } from "@/building-blocks/domain/culture-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { changeLanguageUseCase } from "../../application/change-language/change-language";
import { setBanStatusAction } from "../../application/set-ban-status/set-ban-status.action";
import { userTestingRepository } from "./user-testing-repository";

const missingUserId = "00000000-0000-7000-8000-000000000000";

async function waitForSavesBlockedBy(holderPid: number, saves: number) {
    for (let attempt = 0; attempt < 250; attempt++) {
        const blockedQueries =
            await userTestingRepository.countQueriesBlockedBy(holderPid);

        if (blockedQueries >= saves) {
            return;
        }

        await new Promise((resolve) => setTimeout(resolve, 20));
    }

    throw new Error("The saves never blocked on the locked user row.");
}

describe("setBanStatusAction", () => {
    describe("success", () => {
        it("bans another user as a system administrator", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Larkspur Municipality",
                concedentName: "Larkspur Roads Concedent",
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await setBanStatusAction(
                concedent.employeeUserId,
                true,
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await userTestingRepository.findById(
                concedent.employeeUserId,
            );
            expect(persisted?.banned).toBe(true);
            expect(persisted?.bannedAt).not.toBeNull();
        });

        it("keeps a language change the user saves at the same moment as the ban", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Foxglove Municipality"),
                concedentName: uniqueName("Foxglove Roads Concedent"),
            });
            await signInAsSeededSystemAdministrator();
            const userId = concedent.employeeUserId;
            const culture: CultureType = "en";
            const rowLock = await userTestingRepository.lockRow(userId);

            // Act
            const languageChange = changeLanguageUseCase({ culture, userId });
            const ban = setBanStatusAction(userId, true);
            await waitForSavesBlockedBy(rowLock.holderPid, 2);
            await rowLock.release();
            const [languageChangeResult, banResult] = await Promise.all([
                languageChange,
                ban,
            ]);

            // Assert
            expectSuccessResult(languageChangeResult);
            expectSuccessResult(banResult);
            const persisted = await userTestingRepository.findById(userId);
            expect(persisted?.banned).toBe(true);
            expect(persisted?.culture).toBe(culture);
        });
    });

    describe("failure", () => {
        it("forbids a caller without the ban permission and leaves the user unbanned", async () => {
            // Arrange
            const target = await createConcedent({
                organizationName: "Marigold Municipality",
                concedentName: "Marigold Roads Concedent",
            });
            await createConcedent({
                organizationName: "Primrose Municipality",
                concedentName: "Primrose Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                setBanStatusAction(target.employeeUserId, true),
            ).rejects.toThrow();
            const persisted = await userTestingRepository.findById(
                target.employeeUserId,
            );
            expect(persisted?.banned).toBe(false);
        });

        it("rejects an administrator banning itself", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();

            // Act
            const result = await setBanStatusAction(userId, true);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects a user that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await setBanStatusAction(missingUserId, true);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
