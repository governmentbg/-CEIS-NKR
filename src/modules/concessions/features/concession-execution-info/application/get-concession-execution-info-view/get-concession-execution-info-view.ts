import "server-only";

import { cache } from "react";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    type PublicationFormStatus,
    type PublicationFormVisualModel,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getConcession } from "../../../concession";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import { createConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";

export interface ConcessionExecutionInfoView {
    readonly concessionId: string;
    readonly concedentOrganizationId: string;
    readonly executionInfo: {
        readonly executionInfoId: string;
        readonly reportingYear: number;
        readonly status: PublicationFormStatus;
        readonly publishedAt: Date | null;
        readonly model: PublicationFormVisualModel;
    } | null;
}

// A report is reachable only from the concession it belongs to; anything else
// is reported as absent rather than rendered, so one concession's report can
// never appear inside another concession's shell. Memoized per request because
// the report's layout and the page inside it both ask for the same view.
export const getConcessionExecutionInfoView = cache(
    async (
        concessionId: string,
        executionInfoId: string,
    ): Promise<Result<ConcessionExecutionInfoView>> => {
        const [concession, executionInfo] = await Promise.all([
            getConcession(concessionId),
            concessionExecutionInfoReadOnlyRepository.findById(executionInfoId),
        ]);

        if (!concession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const concessionView = {
            concessionId: concession.id,
            concedentOrganizationId: concession.concedentOrganizationId,
        };

        if (executionInfo?.concessionId !== concession.id) {
            return success({ ...concessionView, executionInfo: null });
        }

        const editing = await publicationFormService.getFormForEditing(
            executionInfo.publicationFormId,
            createConcessionExecutionInfoBindingResolver(
                concession,
                executionInfo,
            ),
        );

        if (!editing.isSuccess) {
            return editing;
        }

        return success({
            ...concessionView,
            executionInfo: {
                executionInfoId: executionInfo.id,
                reportingYear: executionInfo.reportingYear,
                status: editing.value.status,
                publishedAt: executionInfo.publishedAt,
                model: editing.value.model,
            },
        });
    },
);
