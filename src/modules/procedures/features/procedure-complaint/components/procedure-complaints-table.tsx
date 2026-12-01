"use client";

import { IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import type { ProcedureComplaintListItem } from "../application/get-procedure-complaints/get-procedure-complaints";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";
import {
    complaintDecisionTypeKeywords,
    complaintReviewBodyKeywords,
} from "./complaint-labels";
import { ProcedureComplaintStatusBadge } from "./procedure-complaint-status-badge";
import { useComplaintActions } from "./use-complaint-actions";

const headers = [
    {
        key: "regNumber",
        keyword: str.procedures.complaints.list.regNumber,
        width: 18,
    },
    {
        key: "submitDate",
        keyword: str.procedures.complaints.list.submitDate,
        width: 13,
    },
    {
        key: "receiptDate",
        keyword: str.procedures.complaints.list.receiptDate,
        width: 13,
    },
    {
        key: "reviewBody",
        keyword: str.procedures.complaints.list.reviewBody,
        width: 14,
    },
    {
        key: "status",
        keyword: str.procedures.complaints.list.status,
        width: 11,
    },
    {
        key: "latestDecision",
        keyword: str.procedures.complaints.list.latestDecision,
        width: 21,
    },
    {
        key: "actions",
        keyword: str.procedures.complaints.list.actions,
        align: "right",
        width: 10,
    },
] as const;

const noDecisionPlaceholder = "—";

export function ProcedureComplaintsTable({
    basePath,
    procedureId,
    complaints,
}: {
    readonly basePath: string;
    readonly procedureId: string;
    readonly complaints: readonly ProcedureComplaintListItem[];
}) {
    const t = useTranslator();
    const [complaintToDeleteId, setComplaintToDeleteId] = useState<
        string | null
    >(null);
    const { isDeleting, deleteComplaint } = useComplaintActions({
        basePath,
        procedureId,
    });

    function reviewBodyLabel(complaint: ProcedureComplaintListItem): string {
        if (complaint.reviewBody === null) {
            return t(str.procedures.complaints.list.notFilledYet);
        }

        return t(complaintReviewBodyKeywords[complaint.reviewBody]);
    }

    function latestDecisionLabel(
        complaint: ProcedureComplaintListItem,
    ): string {
        const { latestDecision } = complaint;
        if (latestDecision === null) {
            return noDecisionPlaceholder;
        }

        return t(str.procedures.complaints.list.latestDecisionSummary, {
            type: t(complaintDecisionTypeKeywords[latestDecision.type].type),
            body: t(complaintReviewBodyKeywords[latestDecision.reviewBody]),
            date: formatDate(latestDecision.decisionDate),
        });
    }

    return (
        <>
            <NkrTable headers={headers}>
                {complaints.length === 0 ? (
                    <NkrTableEmpty
                        colSpan={headers.length}
                        keyword={str.procedures.complaints.list.empty}
                    />
                ) : (
                    complaints.map((complaint) => (
                        <NkrTableRow key={complaint.id}>
                            <NkrTableCell>
                                <Link
                                    className="font-bold text-blue-900 underline underline-offset-4"
                                    href={`${basePath}/complaints/${complaint.id}`}
                                >
                                    {complaint.complaintRegNumber ??
                                        t(
                                            str.procedures.complaints.list
                                                .notFilledYet,
                                        )}
                                </Link>
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(complaint.complaintSubmitDate)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(complaint.complaintReceiptDate)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {reviewBodyLabel(complaint)}
                            </NkrTableCell>
                            <NkrTableCell>
                                <ProcedureComplaintStatusBadge
                                    status={complaint.status}
                                />
                            </NkrTableCell>
                            <NkrTableCell>
                                {latestDecisionLabel(complaint)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                {complaint.status ===
                                    ProcedureComplaintStatus.Draft && (
                                    <Button
                                        aria-label={t(
                                            str.procedures.complaints.delete
                                                .trigger,
                                        )}
                                        color="red"
                                        disabled={isDeleting}
                                        emphasis="tertiary"
                                        onClick={() =>
                                            setComplaintToDeleteId(complaint.id)
                                        }
                                        size="icon-sm"
                                        type="button"
                                    >
                                        <IconTrash aria-hidden="true" />
                                    </Button>
                                )}
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                )}
            </NkrTable>
            <NkrConfirmationDialog
                cancel={{ disabled: isDeleting }}
                confirm={{
                    color: "red",
                    disabled: isDeleting,
                    labelKeyword: isDeleting
                        ? str.procedures.complaints.delete.deleting
                        : str.procedures.complaints.delete.confirm,
                    onClick: () => {
                        if (complaintToDeleteId !== null) {
                            deleteComplaint(complaintToDeleteId);
                            setComplaintToDeleteId(null);
                        }
                    },
                }}
                description={str.procedures.complaints.delete.description}
                keywords={[]}
                onOpenChangeAction={(next) => {
                    if (!next) {
                        setComplaintToDeleteId(null);
                    }
                }}
                open={complaintToDeleteId !== null}
                title={str.procedures.complaints.delete.title}
            />
        </>
    );
}
