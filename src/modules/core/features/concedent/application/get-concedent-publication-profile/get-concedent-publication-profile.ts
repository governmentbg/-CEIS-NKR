import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { settlements } from "@/building-blocks/domain/nomenclatures";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export interface ConcedentPublicationProfile {
    readonly organizationName: string;
    readonly concedentType: ConcedentType;
    readonly settlementName: string | null;
    readonly nutsCode: string | null;
    readonly postCode: string | null;
    readonly streetAddress: string | null;
    readonly email: string | null;
    readonly websiteUrl: string | null;
    readonly phoneNumber: string | null;
    readonly faxNumber: string | null;
    // The settlement is exposed as its nomenclature id, not its name: the notice
    // renders this address through settlement and NUTS pickers, which are keyed
    // by id, whereas the grantor address above is displayed read-only as text.
    readonly serviceContact: {
        readonly serviceName: string | null;
        readonly settlementId: string | null;
        readonly nutsCode: string | null;
        readonly postCode: string | null;
        readonly streetAddress: string | null;
        readonly email: string | null;
        readonly websiteUrl: string | null;
        readonly phoneNumber: string | null;
        readonly faxNumber: string | null;
    };
}

// Part of the read-only core contract (docs/modular-monolith.md, "Public APIs
// And Barrel Exports"): a pure read without an authorization check, consumed
// by already-authorized server-side callers that pass a server-loaded
// organization id, never user input.
export async function getConcedentPublicationProfile(
    organizationId: string,
): Promise<ConcedentPublicationProfile | null> {
    const profile =
        await concedentReadOnlyRepository.findProfileByOrganizationId(
            organizationId,
        );

    if (!profile) {
        return null;
    }

    const contact = profile.concedentContact;
    const serviceContact = profile.serviceContact;
    const settlementName = contact?.settlementId
        ? (settlements.getById(contact.settlementId)?.name ?? null)
        : null;

    return {
        organizationName: profile.organizationName,
        concedentType: profile.concedentType,
        settlementName,
        nutsCode: contact?.nutsCode ?? null,
        postCode: contact?.postCode ?? null,
        streetAddress: contact?.address ?? null,
        email: contact?.email ?? null,
        websiteUrl: contact?.websiteUrl ?? null,
        phoneNumber: contact?.phoneNumber ?? null,
        faxNumber: contact?.faxNumber ?? null,
        serviceContact: {
            serviceName: serviceContact?.serviceName ?? null,
            settlementId: serviceContact?.settlementId ?? null,
            nutsCode: serviceContact?.nutsCode ?? null,
            postCode: serviceContact?.postCode ?? null,
            streetAddress: serviceContact?.address ?? null,
            email: serviceContact?.email ?? null,
            websiteUrl: serviceContact?.websiteUrl ?? null,
            phoneNumber: serviceContact?.phoneNumber ?? null,
            faxNumber: serviceContact?.faxNumber ?? null,
        },
    };
}
