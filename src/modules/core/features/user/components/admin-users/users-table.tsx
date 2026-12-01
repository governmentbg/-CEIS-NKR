import {
    formatDate,
    formatPersonName,
} from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { tw } from "@/components/lib/utils";
import type { UserSortColumn } from "../../infrastructure/users-read-only-repository";
import { usersReadOnlyRepository } from "../../infrastructure/users-read-only-repository";
import { UserActionsMenu } from "./user-actions-menu";

// Columns that can be sorted from the UI. Matches the repository whitelist and
// each value doubles as the column `key` and the URL `sort` value. Organization
// is searchable but not sortable (a user has many organizations).
const SORTABLE_COLUMNS = [
    "name",
    "email",
    "createdAt",
    "status",
    "bannedAt",
] as const satisfies readonly UserSortColumn[];

export async function UsersTable({
    searchParams,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: SORTABLE_COLUMNS,
    });

    const [result, canBan, currentUser, t] = await Promise.all([
        usersReadOnlyRepository.findAll(query),
        authorizationService.hasPermissions({
            permissions: {
                user: [authorizationPermissions.user.ban],
            },
        }),
        authorizationService.getRequiredCurrentUserContext(),
        getTranslator(),
    ]);

    const users = result.items;
    const listProps = buildListTableProps(query, result);

    const headers = [
        {
            key: "name",
            keyword: str.core.systemUsers.table.name,
            width: 16,
            sortable: true,
        },
        {
            key: "email",
            keyword: str.core.systemUsers.table.email,
            width: 24,
            sortable: true,
        },
        {
            key: "organizations",
            keyword: str.core.systemUsers.table.organization,
            width: 24,
        },
        {
            key: "createdAt",
            keyword: str.core.systemUsers.table.createdAt,
            width: 12,
            sortable: true,
        },
        {
            key: "status",
            keyword: str.core.systemUsers.table.status,
            width: 12,
            sortable: true,
        },
        {
            key: "bannedAt",
            keyword: str.core.systemUsers.table.bannedAt,
            width: 12,
            sortable: true,
        },
        ...(canBan
            ? [
                  {
                      key: "actions",
                      widthClassName: tw`w-12`,
                      align: "right" as const,
                  },
              ]
            : []),
    ] as const;

    return (
        <section className="grid gap-4">
            <NkrTableSearch defaultValue={query.search} />
            <NkrTable headers={headers} {...listProps}>
                {users.length ? (
                    users.map((user) => (
                        <NkrTableRow key={user.id}>
                            <NkrTableCell className="font-medium">
                                {formatPersonName(
                                    user.firstName,
                                    user.lastName,
                                ) || "-"}
                            </NkrTableCell>
                            <NkrTableCell>{user.email}</NkrTableCell>
                            <NkrTableCell>
                                {user.organizationNames.join(", ") || "-"}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(user.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {t(
                                    user.banned
                                        ? str.core.systemUsers.userStatus
                                              .blocked
                                        : str.core.systemUsers.userStatus
                                              .active,
                                )}
                            </NkrTableCell>
                            <NkrTableCell>
                                {user.bannedAt
                                    ? formatDate(user.bannedAt)
                                    : "-"}
                            </NkrTableCell>
                            {canBan && (
                                <NkrTableCell>
                                    {user.id !== currentUser.id && (
                                        <UserActionsMenu
                                            userId={user.id}
                                            banned={user.banned}
                                        />
                                    )}
                                </NkrTableCell>
                            )}
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={canBan ? 7 : 6}
                        keyword={str.core.systemUsers.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
