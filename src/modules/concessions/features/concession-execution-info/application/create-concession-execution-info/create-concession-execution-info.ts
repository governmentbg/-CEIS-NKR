import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import {
    BgPublicationFormKey,
    type ConcessionExecutionSeedData,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession";
import { ConcessionExecutionInfo } from "../../domain/concession-execution-info";
import { validateReportingYear } from "../../domain/concession-execution-info-rules";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import { canCreateExecutionInfo } from "../can-create-execution-info";
import { preloadConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";

export interface CreateConcessionExecutionInfoUseCaseInput {
    readonly concession: Concession;
    readonly reportingYear: number;
}

export interface CreateConcessionExecutionInfoResult {
    readonly executionInfoId: string;
    readonly publicationFormId: string;
    readonly firstSectionId: string | null;
}

// Mints a yearly report for a concession in force or one that has ended. The
// year is validated against the concession once, here, and is immutable from
// then on. The form starts from the provider's seed of the concession's own
// facts, with the standing facts of the latest published report of an earlier
// year laid underneath it, and the hidden law node, Section I and the year
// resolved through the bindings in the same transaction so the first load
// already shows them. No cap per year: a correction for the same year is a
// second report.
export async function createConcessionExecutionInfo({
    concession,
    reportingYear,
}: CreateConcessionExecutionInfoUseCaseInput): Promise<
    Result<CreateConcessionExecutionInfoResult>
> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    if (
        !canCreateExecutionInfo({
            status: concession.status,
            isAmendment: concession.isAmendment,
        })
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.executionInfo.errors.concessionNotOpen,
        });
    }

    const yearResult = validateReportingYear(
        reportingYear,
        concession.isSpecialLawConcession ? null : concession.contractSignedOn,
        new Date(),
    );

    if (!yearResult.isSuccess) {
        return yearResult;
    }

    const formKey = BgPublicationFormKey.ConcessionExecutionInfo;
    const [bindingResolver, previousReportAnswers] = await Promise.all([
        preloadConcessionExecutionInfoBindingResolver(concession, {
            reportingYear,
        }),
        concessionExecutionInfoReadOnlyRepository.findLatestPublishedAnswersBeforeYear(
            concession.id,
            reportingYear,
        ),
    ]);

    return executeInTransactionForResult(async () => {
        const created = await publicationFormService.createForm({
            formKey,
            seed: concession.isSpecialLawConcession
                ? {}
                : {
                      concessionExecution:
                          toConcessionExecutionSeed(concession),
                  },
            ...(previousReportAnswers
                ? { previousNoticeAnswers: previousReportAnswers }
                : {}),
        });

        if (!created.isSuccess) {
            return created;
        }

        const executionInfoResult = ConcessionExecutionInfo.create({
            concessionId: concession.id,
            publicationFormId: created.value.formId,
            formKey,
            reportingYear,
        });

        if (!executionInfoResult.isSuccess) {
            return executionInfoResult;
        }

        await concessionExecutionInfoRepository.create(
            executionInfoResult.value,
        );

        const synced = await publicationFormService.syncBoundValues(
            created.value.formId,
            bindingResolver,
        );

        if (!synced.isSuccess) {
            return synced;
        }

        return success({
            executionInfoId: executionInfoResult.value.id,
            publicationFormId: created.value.formId,
            firstSectionId: await publicationFormService.getFirstSectionId(
                created.value.formId,
            ),
        });
    });
}

// The concession facts the seed starts the report from, as the seed takes them:
// text throughout, and one row per service and activity without the keys the
// register pairs amendment rows by. A special-law concession seeds nothing: its
// register entry no longer holds these facts, so its report starts empty with
// the 3.3–3.5 radios unanswered
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function toConcessionExecutionSeed(
    concession: Concession,
): ConcessionExecutionSeedData {
    return {
        concessionaireName: concession.concessionaireName ?? undefined,
        concessionaireRegistrationData:
            concession.concessionaireRegistrationData ?? undefined,
        concessionaireNationality:
            concession.concessionaireNationality ?? undefined,
        worksVolume: concession.worksVolume ?? undefined,
        services: concession.services.map(({ name, cpvCode }) => ({
            name,
            cpvCode,
        })),
        economicActivities: concession.economicActivities.map(
            ({ description }) => ({ description }),
        ),
        investmentProgramAmountEur:
            concession.investmentProgramAmountEur === null
                ? undefined
                : String(concession.investmentProgramAmountEur),
    };
}
