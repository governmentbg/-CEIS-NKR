import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { tw } from "@/components/lib/utils";
import type { InvitationSortColumn } from "../../infrastructure/organization-read-only-repository";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { type AvailableRole, getRoleLabel } from "../available-roles";
import { CreateInvitationDialog } from "./create-invitation-dialog";
import { InvitationRowActions } from "./invitation-row-actions";

const invitationStatusKeywords: Record<string, Keyword> = {
    pending: str.core.organizationProfile.invitationStatus.pending,
};

// Columns that can be sorted from the UI. Matches the repository whitelist and
// each value doubles as the column `key` and the URL `sort` value.
const SORTABLE_COLUMNS = [
    "email",
    "createdAt",
    "expiresAt",
] as const satisfies readonly InvitationSortColumn[];

export async function OrganizationInvitationsTable({
    availableRoles,
    organizationId,
    searchParams,
}: {
    readonly availableRoles: readonly AvailableRole[];
    readonly organizationId: string;
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: SORTABLE_COLUMNS,
    });

    const [t, result, canCreateInvitation, canCancelInvitation] =
        await Promise.all([
            getTranslator(),
            organizationReadOnlyRepository.findPendingInvitationsByOrganizationId(
                organizationId,
                query,
            ),
            organizationAuthorizationService.canCreateInvitations(
                organizationId,
            ),
            organizationAuthorizationService.canCancelInvitations(
                organizationId,
            ),
        ]);

    const invitations = result.items;
    const listProps = buildListTableProps(query, result);

    return (
        <section className="grid gap-4">
            <div className="flex justify-between gap-2 flex-wrap">
                <NkrTableSearch defaultValue={query.search} />
                {canCreateInvitation && (
                    <CreateInvitationDialog
                        availableRoles={availableRoles}
                        organizationId={organizationId}
                    />
                )}
            </div>
            <NkrTable
                headers={[
                    {
                        key: "email",
                        keyword: str.core.organizationProfile.table.email,
                        width: 24,
                        sortable: true,
                    },
                    {
                        key: "role",
                        keyword: str.core.organizationProfile.table.role,
                        width: 20,
                    },
                    {
                        key: "status",
                        keyword: str.core.organizationProfile.table.status,
                        width: 14,
                    },
                    {
                        key: "createdAt",
                        keyword: str.core.organizationProfile.table.createdAt,
                        width: 21,
                        sortable: true,
                    },
                    {
                        key: "expiresAt",
                        keyword: str.core.organizationProfile.table.expiresAt,
                        width: 21,
                        sortable: true,
                    },
                    {
                        key: "actions",
                        widthClassName: tw`w-12`,
                        align: "right",
                    },
                ]}
                {...listProps}
            >
                {invitations.length ? (
                    invitations.map((invitation) => (
                        <NkrTableRow key={invitation.id}>
                            <NkrTableCell className="font-semibold text-slate-900">
                                {invitation.email}
                            </NkrTableCell>
                            <NkrTableCell>
                                {getRoleLabel(
                                    invitation.role,
                                    availableRoles,
                                    t,
                                )}
                            </NkrTableCell>
                            <NkrTableCell>
                                {t(
                                    invitationStatusKeywords[
                                        invitation.status
                                    ] ?? (invitation.status as Keyword),
                                )}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(invitation.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(invitation.expiresAt)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <InvitationRowActions
                                    canCancelInvitation={canCancelInvitation}
                                    invitationId={invitation.id}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={6}
                        keyword={str.core.organizationProfile.invitationsEmpty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
