import Link from "next/link";

import { formatDateTime } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { systemPageTypes } from "../../domain/system-page-type";
import { systemPageReadOnlyRepository } from "../../infrastructure/system-page-read-only-repository";
import { systemPageTypeKeywords } from "../system-page-type-labels";

export async function SystemPageList() {
    const [t, summaries] = await Promise.all([
        getTranslator(),
        systemPageReadOnlyRepository.findAllSummaries(),
    ]);

    // The set of system pages is the enum, not the table: a page has no row
    // until it is first saved, and must still be listed and editable.
    const updatedAtByType = new Map(
        summaries.map((summary) => [summary.type, summary.updatedAt]),
    );

    return (
        <PrivatePageLayout titleKeyword={str.systemPages.list.title}>
            <NkrTable
                headers={[
                    {
                        key: "name",
                        keyword: str.systemPages.list.name,
                        width: 60,
                    },
                    {
                        key: "updatedAt",
                        keyword: str.systemPages.list.updatedAt,
                        width: 40,
                    },
                ]}
            >
                {systemPageTypes.map((systemPageType) => {
                    const updatedAt = updatedAtByType.get(systemPageType);

                    return (
                        <NkrTableRow key={systemPageType}>
                            <NkrTableCell className="font-medium">
                                <Link
                                    className="text-[#2b5279] underline-offset-2 hover:underline"
                                    href={`/admin/system-pages/${systemPageType}`}
                                >
                                    {t(systemPageTypeKeywords[systemPageType])}
                                </Link>
                            </NkrTableCell>
                            <NkrTableCell>
                                {updatedAt ? (
                                    formatDateTime(updatedAt)
                                ) : (
                                    <span className="text-slate-500">
                                        {t(str.systemPages.list.notAuthored)}
                                    </span>
                                )}
                            </NkrTableCell>
                        </NkrTableRow>
                    );
                })}
            </NkrTable>
        </PrivatePageLayout>
    );
}
