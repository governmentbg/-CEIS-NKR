import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    type PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { isPublicationFormEditable } from "@/building-blocks/publication-forms-shared/domain";
import { getConcession } from "../../../concession";
import {
    type ConcessionExecutionInfoListRow,
    concessionExecutionInfoReadOnlyRepository,
} from "../../infrastructure/concession-execution-info-read-only-repository";
import { canCreateExecutionInfo } from "../can-create-execution-info";

export interface ConcessionExecutionInfoListItem {
    readonly executionInfoId: string;
    readonly reportingYear: number;
    readonly status: PublicationFormStatus;
    readonly createdAt: Date;
    readonly publishedAt: Date | null;
    // Where opening the report lands: its first visible section, which the
    // definition's law gating decides per concession.
    readonly firstSectionId: string | null;
    // Whether the officer may still give the report up. A published report is
    // never deleted; a correction is a new report.
    readonly isDeletable: boolean;
}

export interface ConcessionExecutionInfoListView {
    readonly concessionId: string;
    readonly concedentOrganizationId: string;
    readonly canCreate: boolean;
    readonly items: readonly ConcessionExecutionInfoListItem[];
}

export async function getConcessionExecutionInfoList(
    concessionId: string,
): Promise<Result<ConcessionExecutionInfoListView>> {
    const concession = await getConcession(concessionId);

    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const rows =
        await concessionExecutionInfoReadOnlyRepository.findListByConcessionId(
            concessionId,
        );

    return success({
        concessionId: concession.id,
        concedentOrganizationId: concession.concedentOrganizationId,
        canCreate: canCreateExecutionInfo({
            status: concession.status,
            isAmendment: concession.isAmendment,
        }),
        items: await Promise.all(rows.map(toListItem)),
    });
}

async function toListItem(
    row: ConcessionExecutionInfoListRow,
): Promise<ConcessionExecutionInfoListItem> {
    return {
        executionInfoId: row.id,
        reportingYear: row.reportingYear,
        status: row.status,
        createdAt: row.createdAt,
        publishedAt: row.publishedAt,
        firstSectionId: await publicationFormService.getFirstSectionId(
            row.publicationFormId,
        ),
        isDeletable: isPublicationFormEditable(row.status),
    };
}
