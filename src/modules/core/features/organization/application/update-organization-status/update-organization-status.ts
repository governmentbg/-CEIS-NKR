import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { organizationRepository } from "../../infrastructure/organization-repository";
import type { UpdateOrganizationStatusInput } from "./update-organization-status.validation";

export async function updateOrganizationStatusUseCase({
    organizationId,
    status,
}: UpdateOrganizationStatusInput): Promise<Result> {
    const organization = await organizationRepository.findById(organizationId);

    if (!organization) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.concedents.errors.organizationNotFound,
            resource: organizationId,
        });
    }

    const statusResult = organization.updateStatus(status);
    if (!statusResult.isSuccess) {
        return statusResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.organization,
        operationType: applicationLogOperationType.updateOrganizationStatus,
    });

    await executeInTransaction(async () => {
        await organizationRepository.update(organization);

        await writeLog({ organizationId, status });
    });

    return success();
}
