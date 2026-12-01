import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { FolderAccess } from "../../domain/folder-access";

const VALID_UUID_1 = "11111111-1111-7111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-7222-8222-222222222222";
const VALID_UUID_3 = "33333333-3333-7333-8333-333333333333";

describe("FolderAccess.create", () => {
    describe("success", () => {
        it("exposes the folder and the organization the access was granted for", () => {
            // Arrange
            const input = {
                folderId: VALID_UUID_1,
                organizationId: VALID_UUID_2,
                accessGivenBy: VALID_UUID_3,
            };

            // Act
            const result = FolderAccess.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.folderId).toBe(VALID_UUID_1);
            expect(result.value.organizationId).toBe(VALID_UUID_2);
        });
    });

    describe("failure", () => {
        it("rejects an access grant whose folder id is not a valid identifier", () => {
            // Arrange
            const input = {
                folderId: "not-a-uuid",
                organizationId: VALID_UUID_2,
                accessGivenBy: null,
            };

            // Act
            const result = FolderAccess.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["folderId"]],
            });
        });
    });
});
