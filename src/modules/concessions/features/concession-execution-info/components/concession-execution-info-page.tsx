import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDate } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { Badge } from "@/components/ui/badge";
import { ConcessionPageShell } from "../../concession";
import { concessionExecutionInfoStatusKeyword } from "../application/concession-execution-info-status-keyword";
import { getConcessionExecutionInfoList } from "../application/get-concession-execution-info-list/get-concession-execution-info-list";
import { ConcessionExecutionInfoActionsMenu } from "./concession-execution-info-actions-menu";
import { CreateConcessionExecutionInfoDialog } from "./create-concession-execution-info-dialog";

const executionInfo = str.concessions.executionInfo;

// The hub of a concession's yearly reports: newest year first, one row per
// report, and the affordance to file the next one. There is no per-year
// submenu; every report is reached from here.
export async function ConcessionExecutionInfoPage({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const [result, t] = await Promise.all([
        getConcessionExecutionInfoList(concessionId),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const { canCreate, items } = result.value;
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/execution-info`;

    return (
        <ConcessionPageShell
            action={
                canCreate && (
                    <CreateConcessionExecutionInfoDialog
                        basePath={basePath}
                        concessionId={concessionId}
                    />
                )
            }
            title={executionInfo.title}
        >
            {items.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {t(executionInfo.list.empty)}
                </p>
            ) : (
                <NkrTable
                    headers={[
                        {
                            key: "reportingYear",
                            keyword: executionInfo.list.reportingYear,
                            width: 20,
                        },
                        {
                            key: "status",
                            keyword: executionInfo.list.status,
                            width: 30,
                        },
                        {
                            key: "createdAt",
                            keyword: executionInfo.list.createdAt,
                            width: 20,
                        },
                        {
                            key: "publishedAt",
                            keyword: executionInfo.list.publishedAt,
                            width: 20,
                        },
                        {
                            align: "right",
                            key: "actions",
                            keyword: executionInfo.list.actions,
                            widthClassName: "w-16",
                        },
                    ]}
                >
                    {items.map((item) => {
                        const openHref =
                            item.firstSectionId === null
                                ? null
                                : `${basePath}/${item.executionInfoId}/${item.firstSectionId}`;

                        return (
                            <NkrTableRow key={item.executionInfoId}>
                                <NkrTableCell className="font-medium">
                                    {openHref === null ? (
                                        item.reportingYear
                                    ) : (
                                        <Link
                                            className="text-blue-900 underline underline-offset-4"
                                            href={openHref}
                                        >
                                            {item.reportingYear}
                                        </Link>
                                    )}
                                </NkrTableCell>
                                <NkrTableCell>
                                    <Badge
                                        variant={
                                            item.status ===
                                            PublicationFormStatus.PublicationFailed
                                                ? "destructive"
                                                : "secondary"
                                        }
                                    >
                                        {t(
                                            concessionExecutionInfoStatusKeyword(
                                                item.status,
                                            ),
                                        )}
                                    </Badge>
                                </NkrTableCell>
                                <NkrTableCell>
                                    {formatDate(item.createdAt)}
                                </NkrTableCell>
                                <NkrTableCell>
                                    {item.publishedAt
                                        ? formatDate(item.publishedAt)
                                        : "—"}
                                </NkrTableCell>
                                <NkrTableCell className="text-right">
                                    <ConcessionExecutionInfoActionsMenu
                                        executionInfoId={item.executionInfoId}
                                        isDeletable={item.isDeletable}
                                        openHref={openHref}
                                        publicationHref={`${basePath}/${item.executionInfoId}/publication`}
                                        reportingYear={item.reportingYear}
                                    />
                                </NkrTableCell>
                            </NkrTableRow>
                        );
                    })}
                </NkrTable>
            )}
        </ConcessionPageShell>
    );
}
