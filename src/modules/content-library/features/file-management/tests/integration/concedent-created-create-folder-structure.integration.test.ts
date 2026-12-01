import { describe, expect, it } from "vitest";

import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import {
    findSeededMunicipalConcessionsRootFolder,
    findSeededStateConcessionsRootFolder,
} from "@/tests/integration/test-repository";
import { ConcedentCreatedCreateFolderStructure } from "../../application/domain-event-handlers/concedent-created-create-folder-structure";
import {
    AnnualReportsFolderName,
    MunicipalActionPlansFolderName,
} from "../../domain/concedent-folder-structure-names";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";

type ConcedentCreatedDomainEvent = Parameters<
    typeof ConcedentCreatedCreateFolderStructure.handle
>[0];

function buildEvent(
    payload: ConcedentCreatedDomainEvent["payload"],
): ConcedentCreatedDomainEvent {
    return {
        type: ConcedentCreatedCreateFolderStructure.eventType as ConcedentCreatedDomainEvent["type"],
        payload,
    };
}

describe("ConcedentCreatedCreateFolderStructure", () => {
    describe("success", () => {
        it("creates the folder structure under the state root folder for a state concedent", async () => {
            // Arrange
            const organizationName = "Highland Reservoir Concession";
            const concedentType = "state";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: "Highland Reservoir Concedent",
                concedentType,
            });
            const stateRootFolder =
                await findSeededStateConcessionsRootFolder();

            // Act
            await ConcedentCreatedCreateFolderStructure.handle(
                buildEvent({ concedentId, organizationId }),
            );

            // Assert
            const organizationFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    stateRootFolder.id,
                    organizationName,
                );
            expect(organizationFolder?.type).toBe(FolderType.system);
            expect(organizationFolder?.isPublic).toBe(true);

            const annualReportsFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    organizationFolder?.id ?? "",
                    AnnualReportsFolderName,
                );
            expect(annualReportsFolder?.type).toBe(FolderType.system);
            expect(annualReportsFolder?.isPublic).toBe(true);

            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    organizationFolder?.id ?? "",
                    organizationId,
                ),
            ).not.toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    annualReportsFolder?.id ?? "",
                    organizationId,
                ),
            ).not.toBeNull();

            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ),
            ).toEqual([organizationFolder?.id]);

            const actionPlansFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    organizationFolder?.id ?? "",
                    MunicipalActionPlansFolderName,
                );
            expect(actionPlansFolder).toBeNull();
        });

        it("creates the organization, annual reports, and action plans folders under the municipal root folder for a municipal concedent", async () => {
            // Arrange
            const organizationName = "Lakeside Transit Concession";
            const concedentType = "municipal";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: "Lakeside Transit Concedent",
                concedentType,
            });
            const municipalRootFolder =
                await findSeededMunicipalConcessionsRootFolder();

            // Act
            await ConcedentCreatedCreateFolderStructure.handle(
                buildEvent({ concedentId, organizationId }),
            );

            // Assert
            const organizationFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    municipalRootFolder.id,
                    organizationName,
                );
            expect(organizationFolder).not.toBeNull();

            const actionPlansFolder =
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    organizationFolder?.id ?? "",
                    MunicipalActionPlansFolderName,
                );
            expect(actionPlansFolder?.type).toBe(FolderType.system);
            expect(actionPlansFolder?.isPublic).toBe(true);

            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    actionPlansFolder?.id ?? "",
                    organizationId,
                ),
            ).not.toBeNull();

            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ),
            ).toEqual([organizationFolder?.id]);
        });
    });

    describe("failure", () => {
        it("throws when the concedent organization does not exist", async () => {
            // Arrange
            const organizationId = "00000000-0000-7000-8000-000000000000";

            // Act / Assert
            await expect(
                ConcedentCreatedCreateFolderStructure.handle(
                    buildEvent({
                        concedentId: "00000000-0000-7000-8000-000000000001",
                        organizationId,
                    }),
                ),
            ).rejects.toThrow();
        });
    });
});
