import { afterEach, describe, expect, it, vi } from "vitest";

import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    getCurrentRequestHeaders,
    setCurrentRequestHeaders,
} from "@/tests/integration/context";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import {
    signInAsSeededSystemAdministrator,
    signOut,
} from "@/tests/integration/test-auth";
import { findSeededSystemAdministrator } from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { updateOrganizationStatusUseCase } from "../../application/update-organization-status/update-organization-status";
import { updateOrganizationStatusAction } from "../../application/update-organization-status/update-organization-status.action";
import { organizationTestingRepository } from "./organization-testing-repository";

async function createConcedentOrganization(label: string): Promise<string> {
    const { organizationId } = await createConcedent({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });

    return organizationId;
}

function findStatusLogEntry(organizationId: string) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType: applicationLogOperationType.updateOrganizationStatus,
        contextKey: "organizationId",
        contextValue: organizationId,
    });
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("updateOrganizationStatusAction", () => {
    describe("success", () => {
        it("records an Organization/UpdateOrganizationStatus entry for the acting administrator", async () => {
            // Arrange
            const organizationId =
                await createConcedentOrganization("AppLogStatus");
            const newStatus = organizationStatus.blocked;
            const { userId: administratorUserId } =
                await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateOrganizationStatusAction(
                organizationId,
                newStatus,
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await findStatusLogEntry(organizationId);
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.organization,
            );
            expect(persisted?.operationType).toBe(
                applicationLogOperationType.updateOrganizationStatus,
            );
            expect(persisted?.createdByUserId).toBe(administratorUserId);
            expect(persisted?.context).toEqual({
                organizationId,
                status: newStatus,
            });
        });

        it("records the IP address carried by the current request's trusted header", async () => {
            // Arrange
            const organizationId =
                await createConcedentOrganization("AppLogStatusIp");
            const trustedHeaderName = "x-nkr-client-ip";
            const currentRequestIpAddress = "203.0.113.31";
            const untrustedIpAddress = "198.51.100.14";
            vi.stubEnv("AUTH_IP_ADDRESS_HEADERS", trustedHeaderName);
            await signInAsSeededSystemAdministrator();
            const requestHeaders = new Headers(getCurrentRequestHeaders());
            requestHeaders.set(trustedHeaderName, currentRequestIpAddress);
            requestHeaders.set("x-forwarded-for", untrustedIpAddress);
            setCurrentRequestHeaders(requestHeaders);

            // Act
            const result = await updateOrganizationStatusAction(
                organizationId,
                organizationStatus.blocked,
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await findStatusLogEntry(organizationId);
            expect(persisted?.ipAddress).toBe(currentRequestIpAddress);
        });

        it("records the client address resolved from a proxy-appended x-forwarded-for chain instead of the raw chain", async () => {
            // Arrange
            const organizationId =
                await createConcedentOrganization("AppLogStatusProxy");
            const clientIpAddress = "203.0.113.31";
            const spoofedIpAddress = "198.51.100.14";
            const proxyIpAddress = "10.0.5.12";
            vi.stubEnv("AUTH_TRUSTED_PROXIES", proxyIpAddress);
            await signInAsSeededSystemAdministrator();
            const requestHeaders = new Headers(getCurrentRequestHeaders());
            requestHeaders.set(
                "x-forwarded-for",
                `${spoofedIpAddress}, ${clientIpAddress}, ${proxyIpAddress}`,
            );
            setCurrentRequestHeaders(requestHeaders);

            // Act
            const result = await updateOrganizationStatusAction(
                organizationId,
                organizationStatus.blocked,
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await findStatusLogEntry(organizationId);
            expect(persisted?.ipAddress).toBe(clientIpAddress);
        });
    });
});

describe("updateOrganizationStatusUseCase", () => {
    describe("success", () => {
        it("attributes the entry to the ambient actor when no user is signed in", async () => {
            // Arrange
            const organizationId =
                await createConcedentOrganization("AppLogAmbient");
            const administrator = await findSeededSystemAdministrator();
            const actor = {
                userId: administrator.id,
                ipAddress: "203.0.113.44",
            };
            const newStatus = organizationStatus.blocked;
            signOut();

            // Act
            const result = await applicationLogActorContext.runWithActor(
                actor,
                () =>
                    updateOrganizationStatusUseCase({
                        organizationId,
                        status: newStatus,
                    }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await findStatusLogEntry(organizationId);
            expect(persisted?.createdByUserId).toBe(actor.userId);
            expect(persisted?.ipAddress).toBe(actor.ipAddress);
            const organization =
                await organizationTestingRepository.findById(organizationId);
            expect(organization?.status).toBe(newStatus);
        });
    });

    describe("failure", () => {
        it("rejects the update when neither an ambient actor nor a session user resolves", async () => {
            // Arrange
            const organizationId =
                await createConcedentOrganization("AppLogNoActor");
            signOut();

            // Act / Assert
            await expect(
                updateOrganizationStatusUseCase({
                    organizationId,
                    status: organizationStatus.blocked,
                }),
            ).rejects.toThrow(
                applicationLogOperationType.updateOrganizationStatus,
            );
            const organization =
                await organizationTestingRepository.findById(organizationId);
            expect(organization?.status).toBe(organizationStatus.active);
            expect(await findStatusLogEntry(organizationId)).toBeNull();
        });
    });
});
