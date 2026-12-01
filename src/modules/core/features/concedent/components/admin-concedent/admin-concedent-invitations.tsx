import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import {
    getAvailableRoles,
    OrganizationInvitationsTable,
} from "../../../organization";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";
import { AdminConcedentPageLayout } from "./admin-concedent-page-layout";

export async function AdminConcedentInvitations({
    concedentId,
    searchParams,
}: {
    readonly concedentId: string;
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const concedent = await concedentReadOnlyRepository.findById(concedentId);

    if (!concedent) {
        notFound();
    }

    const availableRoles = await getAvailableRoles(concedent.organizationId);

    return (
        <AdminConcedentPageLayout
            concedentId={concedentId}
            concedentName={concedent.concedentName}
            titleKeyword={str.core.organizationProfile.invitationsTitle}
        >
            <OrganizationInvitationsTable
                availableRoles={availableRoles}
                organizationId={concedent.organizationId}
                searchParams={searchParams}
            />
        </AdminConcedentPageLayout>
    );
}
