import { notFound } from "next/navigation";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";
import { ConcedentProfileFormClient } from "./concedent-profile-form-client";

type ConcedentProfileProps = (
    | { readonly concedentId: string }
    | { readonly organizationId: string }
) & {
    readonly tabs?: React.ReactNode;
};

export async function ConcedentProfile(props: ConcedentProfileProps) {
    const profile =
        "concedentId" in props
            ? await concedentReadOnlyRepository.findProfileById(
                  props.concedentId,
              )
            : await concedentReadOnlyRepository.findProfileByOrganizationId(
                  props.organizationId,
              );

    if (!profile) {
        notFound();
    }

    // `manageAll` is global; `manage` is scoped to the concedent's organization.
    // Editing names is admin-only; editing addresses is allowed for either. A
    // global admin is not a member of the concedent's organization, so the
    // org-scoped `manage` check would error there — skip it when `manageAll`
    // already grants address editing.
    const hasManageAll = await authorizationService.hasPermissions({
        permissions: {
            concedents: [authorizationPermissions.concedents.manageAll],
        },
    });

    const hasManage =
        !hasManageAll &&
        (await authorizationService.hasPermissions({
            organizationId: profile.organizationId,
            permissions: {
                concedents: [authorizationPermissions.concedents.manage],
            },
        }));

    // Remount the client form whenever the persisted profile changes (e.g. after
    // a save revalidates this server component, or an external update). The key
    // is stable while the user edits — no revalidation fires mid-edit — so it
    // never discards in-progress changes; it only flips when the stored data
    // actually differs, re-seeding the form state from the fresh props.
    const formKey = JSON.stringify({
        organizationName: profile.organizationName,
        concedentName: profile.concedentName,
        concedentContact: profile.concedentContact,
        serviceContact: profile.serviceContact,
    });

    return (
        <ConcedentProfileFormClient
            key={formKey}
            concedentId={profile.id}
            concedentType={profile.concedentType}
            organizationName={profile.organizationName}
            concedentName={profile.concedentName}
            concedentNameHistory={profile.concedentNameHistory}
            organizationNameHistory={profile.organizationNameHistory}
            concedentContact={profile.concedentContact}
            serviceContact={profile.serviceContact}
            canManageNames={hasManageAll}
            canManageAddresses={hasManageAll || hasManage}
            variant={hasManageAll ? "admin" : "concedent"}
            tabs={props.tabs}
        />
    );
}
