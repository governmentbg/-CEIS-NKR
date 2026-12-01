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
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import {
    commitOrganizationRename,
    prepareOrganizationRename,
} from "../../../organization";
import { concedentRepository } from "../../infrastructure/concedent-repository";
import { applyContactDetailsUpdates } from "../concedent-contact-details/apply-contact-details-updates";
import type { UpdateConcedentAsAdminInput } from "./update-concedent-as-admin.validation";

export async function updateConcedentAsAdminUseCase({
    concedentId,
    organizationName,
    concedentName,
    contactDetails,
}: UpdateConcedentAsAdminInput): Promise<Result<{ organizationId: string }>> {
    const [concedent, existingContactDetails] = await Promise.all([
        concedentRepository.findById(concedentId),
        concedentRepository.findContactDetails(concedentId),
    ]);

    if (!concedent) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.concedents.errors.notFound,
            resource: concedentId,
        });
    }

    const previousOrganizationName = concedent.organizationName;
    const concedentResult = concedent.update(organizationName, concedentName);

    if (!concedentResult.isSuccess) {
        return concedentResult;
    }

    const contactDetailsResult = applyContactDetailsUpdates(
        existingContactDetails,
        contactDetails,
    );

    if (!contactDetailsResult.isSuccess) {
        return contactDetailsResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concedent,
        operationType: applicationLogOperationType.updateConcedentAsAdmin,
    });

    // `organizationName` on the concedent is a display mirror of the real
    // `Organization.name` (see concedent.ts); only push a rename when the
    // admin actually changed it here, so an unrelated save (e.g. a contact
    // details edit) can never overwrite the organization with a stale mirror
    // value.
    const organizationNameChanged =
        concedent.organizationName !== previousOrganizationName;

    const organizationRename = organizationNameChanged
        ? await prepareOrganizationRename({
              name: concedent.organizationName,
              organizationId: concedent.organizationId,
          })
        : null;

    if (organizationRename && !organizationRename.isSuccess) {
        return organizationRename;
    }

    await executeInTransaction(async () => {
        if (organizationRename) {
            await commitOrganizationRename(organizationRename.value);
        }

        await concedentRepository.update(concedent);
        for (const updated of contactDetailsResult.value) {
            await concedentRepository.updateContactDetails(updated);
        }
        await queuedDomainEventDispatcher.dispatchMany(
            concedentResult.value.domainEvents,
        );

        await writeLog({ concedentId });
    });

    return success({ organizationId: concedent.organizationId });
}
