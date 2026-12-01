import Link from "next/link";
import { formatDateTime } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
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
import { getPreliminaryControls } from "../application/get-preliminary-controls/get-preliminary-controls";
import { preliminaryControlPath } from "../application/preliminary-control-paths";
import type { PreliminaryControlSortColumn } from "../infrastructure/models";
import { PreliminaryControlActionsMenu } from "./preliminary-control-actions-menu";

const sortableColumns = [
    "name",
    "createdAt",
] as const satisfies readonly PreliminaryControlSortColumn[];

export async function PreliminaryControlsTable({
    searchParams,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({ searchParams, sortableColumns });

    const [t, result] = await Promise.all([
        getTranslator(),
        getPreliminaryControls(query),
    ]);
    const { sorting, pagination } = buildListTableProps(query, result);

    return (
        <section className="grid gap-4">
            <NkrTableSearch defaultValue={query.search} />
            <NkrTable
                headers={[
                    {
                        key: "name",
                        keyword: str.preliminaryControl.list.name,
                        width: 52,
                        sortable: true,
                    },
                    {
                        key: "createdAt",
                        keyword: str.preliminaryControl.list.createdAt,
                        width: 20,
                        sortable: true,
                    },
                    {
                        key: "lastGeneratedAt",
                        keyword: str.preliminaryControl.list.lastGeneratedAt,
                        width: 22,
                    },
                    {
                        key: "actions",
                        widthClassName: tw`w-12`,
                        align: "right" as const,
                    },
                ]}
                pagination={pagination}
                sorting={sorting}
            >
                {result.items.length ? (
                    result.items.map((control) => (
                        <NkrTableRow key={control.id}>
                            <NkrTableCell className="font-medium">
                                <Link
                                    className="text-[#2b5279] underline-offset-2 hover:underline"
                                    href={preliminaryControlPath(control.id)}
                                >
                                    {control.name}
                                </Link>
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDateTime(control.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {control.lastGeneratedAt
                                    ? formatDateTime(control.lastGeneratedAt)
                                    : t(
                                          str.preliminaryControl.list
                                              .notGenerated,
                                      )}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <PreliminaryControlActionsMenu
                                    canDelete={control.canDelete}
                                    controlId={control.id}
                                    name={control.name}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={4}
                        keyword={str.preliminaryControl.list.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
