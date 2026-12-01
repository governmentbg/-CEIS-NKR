import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const missingFolderId = "00000000-0000-7000-8000-000000000000";
const zipSignature = Buffer.from([0x50, 0x4b]);

async function createFolder({ name }: { readonly name: string }) {
    const now = new Date();
    const createdByUserId = createUuid();
    return prisma.folder.create({
        data: {
            id: createUuid(),
            name,
            parentFolderId: null,
            type: "dynamic",
            isPublic: false,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

async function grantFolderAccess(
    folderId: string,
    organizationId: string,
): Promise<void> {
    await prisma.folderAccess.create({
        data: {
            id: createUuid(),
            folderId,
            organizationId,
            accessGivenBy: createUuid(),
            accessGivenAt: new Date(),
        },
    });
}

function get(folderId: string, concedentOrganizationId: string | null) {
    const url = new URL(
        `http://localhost/file-management/folders/${folderId}/download`,
    );
    if (concedentOrganizationId) {
        url.searchParams.set(
            "concedentOrganizationId",
            concedentOrganizationId,
        );
    }
    return GET(new Request(url), {
        params: Promise.resolve({ folderId }),
    });
}

describe("GET /file-management/folders/[folderId]/download", () => {
    describe("success", () => {
        it("streams a zip for a system administrator downloading any folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Admin folder"),
            });
            await signInAsSeededSystemModerator();

            // Act
            const response = await get(folder.id, null);
            const bytes = Buffer.from(await response.arrayBuffer());

            // Assert
            expect(response.status).toBe(200);
            expect(response.headers.get("content-type")).toBe(
                "application/zip",
            );
            expect(response.headers.get("content-disposition")).toContain(
                folder.name,
            );
            expect(bytes.subarray(0, 2)).toEqual(zipSignature);
        });

        it("streams a zip for a concedent downloading their own accessible folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Concedent folder"),
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Download Municipality"),
                concedentName: uniqueName("Download Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess(folder.id, organizationId);

            // Act
            const response = await get(folder.id, organizationId);
            const bytes = Buffer.from(await response.arrayBuffer());

            // Assert
            expect(response.status).toBe(200);
            expect(bytes.subarray(0, 2)).toEqual(zipSignature);
        });
    });

    describe("failure", () => {
        it("forbids a concedent from downloading a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Inaccessible folder"),
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("No Access Municipality"),
                concedentName: uniqueName("No Access Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(get(folder.id, organizationId)).rejects.toThrow();
        });

        it("does not find a folder that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(get(missingFolderId, null)).rejects.toMatchObject({
                digest: "NEXT_HTTP_ERROR_FALLBACK;404",
            });
        });
    });
});
