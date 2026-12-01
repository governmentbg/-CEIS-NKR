import "server-only";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    authorizationService,
    roleNamesByOrganizationType,
} from "@/building-blocks/infrastructure/authorization";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import { Invitation, Organization } from "../../../organization";
import { organizationReadOnlyRepository } from "../../../organization/infrastructure/organization-read-only-repository";
import { organizationRepository } from "../../../organization/infrastructure/organization-repository";
import { Concedent } from "../../domain/concedent";
import { ConcedentContactDetails } from "../../domain/concedent-contact-details";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import { concedentRepository } from "../../infrastructure/concedent-repository";
import type { CreateConcedentInput } from "./create-concedent.validation";

export type CreateConcedentResult = {
    readonly concedentId: string;
    readonly organizationId: string;
};

export async function createConcedentUseCase({
    concedentName,
    concedentType,
    invitationEmail,
    organizationName,
}: CreateConcedentInput): Promise<Result<CreateConcedentResult>> {
    if (!featureFlags.canParticipateInMultipleOrganizations) {
        const alreadyEmployee =
            await organizationReadOnlyRepository.isEmailAlreadyEmployee(
                invitationEmail,
            );
        if (alreadyEmployee) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: ["invitationEmail"],
                        messageKeyword:
                            str.core.concedents.create
                                .emailAlreadyInOrganization,
                    },
                ],
            });
        }
    }

    const organizationType = OrganizationType.Concedent;

    const organizationResult = Organization.create({
        name: organizationName,
        contactPersonEmail: invitationEmail,
        organizationType: organizationType,
    });

    if (!organizationResult.isSuccess) {
        return organizationResult;
    }

    const organization = organizationResult.value;
    const concedentResult = Concedent.create({
        organizationId: organization.id,
        concedentType,
        organizationName,
        concedentName,
        invitationEmail,
    });

    if (!concedentResult.isSuccess) {
        return concedentResult;
    }

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();
    const invitationResult = Invitation.create({
        email: invitationEmail,
        inviterId: currentUser.id,
        organizationId: organization.id,
        role: Object.values(roleNamesByOrganizationType[organizationType]).join(
            ",",
        ),
    });

    if (!invitationResult.isSuccess) {
        return invitationResult;
    }

    const { concedent, domainEvents: concedentDomainEvents } =
        concedentResult.value;
    const { invitation, domainEvents: invitationDomainEvents } =
        invitationResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concedent,
        operationType: applicationLogOperationType.createConcedent,
    });

    await executeInTransaction(async () => {
        await organizationRepository.create(organization);
        await concedentRepository.create(concedent);
        await concedentRepository.createContactDetails(
            ConcedentContactDetails.create(
                concedent.id,
                ConcedentContactDetailsType.Concedent,
            ),
        );
        await concedentRepository.createContactDetails(
            ConcedentContactDetails.create(
                concedent.id,
                ConcedentContactDetailsType.Service,
            ),
        );
        await organizationRepository.createInvitation(invitation);
        await queuedDomainEventDispatcher.dispatchMany([
            ...concedentDomainEvents,
            ...invitationDomainEvents,
        ]);

        await writeLog({
            concedentId: concedent.id,
            organizationId: organization.id,
        });
    });

    return success({
        concedentId: concedent.id,
        organizationId: organization.id,
    });
}
