import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Organization } from "../../domain/organization";
import { organizationRepository } from "../../infrastructure/organization-repository";
import type { UpdateOrganizationProfileInput } from "./update-organization-profile.validation";

export async function prepareOrganizationRename({
    name,
    organizationId,
}: UpdateOrganizationProfileInput): Promise<Result<Organization>> {
    const organization = await organizationRepository.findById(organizationId);

    if (!organization) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.organizationProfile.notFound,
            resource: organizationId,
        });
    }

    const updateResult = organization.updateName(name);

    if (!updateResult.isSuccess) {
        return updateResult;
    }

    return success(organization);
}

export async function commitOrganizationRename(
    organization: Organization,
): Promise<void> {
    await executeInTransaction(async () => {
        await organizationRepository.update(organization);
    });
}
