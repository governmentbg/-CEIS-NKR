import { describe, expect, it } from "vitest";

import {
    createConcedent,
    updateConcedentOrganizationName,
} from "@/tests/integration/shared-initial-data-factory";
import { findSeededStateConcessionsRootFolder } from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { ConcedentCreatedCreateFolderStructure } from "../../application/domain-event-handlers/concedent-created-create-folder-structure";
import { ConcedentUpdatedRenameRootFolder } from "../../application/domain-event-handlers/concedent-updated-rename-root-folder";
import { fileManagementTestingRepository } from "./file-management-testing-repository";

type ConcedentCreatedDomainEvent = Parameters<
    typeof ConcedentCreatedCreateFolderStructure.handle
>[0];
type ConcedentUpdatedDomainEvent = Parameters<
    typeof ConcedentUpdatedRenameRootFolder.handle
>[0];

function buildCreatedEvent(
    payload: ConcedentCreatedDomainEvent["payload"],
): ConcedentCreatedDomainEvent {
    return {
        type: ConcedentCreatedCreateFolderStructure.eventType as ConcedentCreatedDomainEvent["type"],
        payload,
    };
}

function buildRenamedEvent(
    payload: ConcedentUpdatedDomainEvent["payload"],
): ConcedentUpdatedDomainEvent {
    return {
        type: ConcedentUpdatedRenameRootFolder.eventType as ConcedentUpdatedDomainEvent["type"],
        payload,
    };
}

describe("ConcedentUpdatedRenameRootFolder", () => {
    describe("success", () => {
        it("renames the concedent's root folder to the updated organization name", async () => {
            // Arrange
            const organizationName = uniqueName("Cedar Valley Concession");
            const concedentName = uniqueName("Cedar Valley Concedent");
            const updatedOrganizationName = uniqueName("Cedar Valley City");
            const concedentType = "state";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName,
                concedentType,
            });
            const stateRootFolder =
                await findSeededStateConcessionsRootFolder();
            await ConcedentCreatedCreateFolderStructure.handle(
                buildCreatedEvent({ concedentId, organizationId }),
            );
            const organizationFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    stateRootFolder.id,
                    organizationName,
                );
            const folderId = organizationFolder?.id ?? "";
            await updateConcedentOrganizationName({
                concedentId,
                concedentName,
                organizationName: updatedOrganizationName,
            });

            // Act
            await ConcedentUpdatedRenameRootFolder.handle(
                buildRenamedEvent({ concedentId, organizationId }),
            );

            // Assert
            const renamedFolder =
                await fileManagementTestingRepository.findById(folderId);
            expect(renamedFolder?.name).toBe(updatedOrganizationName);
        });
    });

    describe("failure", () => {
        it("throws when the concedent organization has no concedent record", async () => {
            // Arrange
            const organizationId = "00000000-0000-7000-8000-000000000000";

            // Act / Assert
            await expect(
                ConcedentUpdatedRenameRootFolder.handle(
                    buildRenamedEvent({
                        concedentId: "00000000-0000-7000-8000-000000000001",
                        organizationId,
                    }),
                ),
            ).rejects.toThrow();
        });

        it("throws when the concedent organization has no registered root folder", async () => {
            // Arrange
            const organizationName = uniqueName("No Root Folder Concession");
            const concedentName = uniqueName("No Root Folder Concedent");
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName,
            });
            // Act / Assert
            await expect(
                ConcedentUpdatedRenameRootFolder.handle(
                    buildRenamedEvent({ concedentId, organizationId }),
                ),
            ).rejects.toThrow();
        });
    });
});
