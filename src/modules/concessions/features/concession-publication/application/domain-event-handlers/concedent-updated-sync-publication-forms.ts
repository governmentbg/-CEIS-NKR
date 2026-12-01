import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import {
    type ConcedentUpdatedEvent,
    ConcedentUpdatedEvent as ConcedentUpdatedEventDefinition,
    getConcedentPublicationProfile,
} from "@/modules/core/contract";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { toConcedentOrganizationSeedData } from "../publication-form-seed";

export const ConcedentUpdatedSyncPublicationForms = {
    eventType: ConcedentUpdatedEventDefinition.type,
    name: "concessions.concession-publication.concedent-updated-sync-publication-forms",
    async handle(event: ConcedentUpdatedEvent): Promise<void> {
        const { organizationId } = event.payload;
        const [profile, publicationFormIds] = await Promise.all([
            getConcedentPublicationProfile(organizationId),
            concessionPublicationReadOnlyRepository.findPublicationFormIdsByConcedentOrganizationId(
                organizationId,
            ),
        ]);

        if (!profile || publicationFormIds.length === 0) {
            return;
        }

        const organization = toConcedentOrganizationSeedData(profile);
        for (const publicationFormId of publicationFormIds) {
            const result =
                await publicationFormService.syncConcedentOrganization(
                    publicationFormId,
                    organization,
                );

            if (!result.isSuccess) {
                throw new Error(result.error.messageKeyword);
            }
        }
    },
} satisfies DomainEventHandler<ConcedentUpdatedEvent>;
