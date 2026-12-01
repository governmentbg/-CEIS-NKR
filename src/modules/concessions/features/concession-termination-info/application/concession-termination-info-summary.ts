import "server-only";

import { parseIsoCalendarDate } from "@/building-blocks/domain/calendar-date";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    districts,
    municipalities,
} from "@/building-blocks/domain/nomenclatures";
import {
    answerKey,
    type PublicationFormAnswers,
} from "@/building-blocks/publication-forms-shared";
import { repeatableInstanceKey } from "@/building-blocks/publication-forms-shared/domain";
import type { Concession } from "../../concession";
import {
    ConcessionPublicationFormKey,
    getPublishedConcessionFormAnswersHistory,
} from "../../concession-publication";
import {
    buildRegistrationLines,
    type ConcessionTerminationInfoConcessionSummary,
} from "../documents/concession-termination-info-document-content";

interface PublishedFormAnswers {
    readonly formKey: string;
    readonly answers: PublicationFormAnswers;
}

interface ConcessionaireSummary {
    readonly concessionaireName: string | null;
    readonly registrationLines: readonly string[];
}

const summaryFormKeys: Readonly<
    Partial<Record<ConcessionLaw, readonly ConcessionPublicationFormKey[]>>
> = {
    [ConcessionLaw.Zuchk]: [
        ConcessionPublicationFormKey.BgZuchkAwardNotice,
        ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
    ],
    [ConcessionLaw.Zpb]: [ConcessionPublicationFormKey.BgZpbOpenConcessionLot],
};

function readText(
    answers: PublicationFormAnswers,
    nodeId: string,
    instancePath?: string,
): string {
    const value = answers.values[answerKey(nodeId, instancePath)];

    return typeof value === "string" ? value.trim() : "";
}

function readRows(
    answers: PublicationFormAnswers,
    sectionId: string,
    nodeIds: readonly string[],
): Record<string, string>[] {
    const count =
        answers.repeatableInstances[repeatableInstanceKey(sectionId, "0")] ?? 0;

    return Array.from({ length: count }, (_, index) =>
        Object.fromEntries(
            nodeIds.map((nodeId) => [
                nodeId,
                readText(answers, nodeId, `0.${index}`),
            ]),
        ),
    );
}

function distinct(values: readonly string[]): string[] {
    return [...new Set(values.filter((value) => value !== ""))];
}

function firstStated<TValue>(
    publications: readonly PublishedFormAnswers[],
    read: (publication: PublishedFormAnswers) => TValue | null,
): TValue | null {
    for (const publication of publications) {
        const value = read(publication);
        if (value !== null) {
            return value;
        }
    }

    return null;
}

function readDate(nodeId: string) {
    return ({ answers }: PublishedFormAnswers): Date | null => {
        const text = readText(answers, nodeId);

        return text === "" ? null : parseIsoCalendarDate(text);
    };
}

// An amendment notice states the concessionaire only when it changed it; the
// award notice and the Формуляр always do, one line per member of a
// consortium.
function readConcessionaire({
    formKey,
    answers,
}: PublishedFormAnswers): ConcessionaireSummary | null {
    const summary =
        formKey === ConcessionPublicationFormKey.BgConcessionAmendmentNotice
            ? readChangedConcessionaire(answers)
            : readAwardedConcessionaire(answers);

    if (
        summary === null ||
        (summary.concessionaireName === null &&
            summary.registrationLines.length === 0)
    ) {
        return null;
    }

    return summary;
}

function readChangedConcessionaire(
    answers: PublicationFormAnswers,
): ConcessionaireSummary | null {
    if (readText(answers, "changes.concessionaire") !== "yes") {
        return null;
    }

    const registrationData = readText(
        answers,
        "change.concessionaire.newRegistrationData",
    );

    return {
        concessionaireName:
            readText(answers, "change.concessionaire.newName") || null,
        registrationLines: registrationData === "" ? [] : [registrationData],
    };
}

function readAwardedConcessionaire(
    answers: PublicationFormAnswers,
): ConcessionaireSummary {
    const nameNodeId = "concessionaireInfo.consortiumMembers.name";
    const registrationNodeId =
        "concessionaireInfo.consortiumMembers.registrationData";

    return {
        concessionaireName:
            readText(answers, "concessionaireInfo.name") || null,
        registrationLines: buildRegistrationLines({
            isGroup:
                readText(answers, "concessionaireInfo.participationForm") ===
                "consortium",
            registrationData: readText(
                answers,
                "concessionaireInfo.registrationData",
            ),
            groupMembers: readRows(
                answers,
                "concessionaireInfo.consortiumMembers",
                [nameNodeId, registrationNodeId],
            ).map((row) => ({
                name: row[nameNodeId],
                registrationData: row[registrationNodeId],
            })),
        }),
    };
}

interface DepositLocation {
    readonly municipality: string;
    readonly district: string;
}

// A Формуляр published while the location nodes were bound text holds names,
// not nomenclature ids, so a value that is no known id is printed as it is.
function toNomenclatureName(
    value: string,
    getById: (id: string) => { readonly name: string } | undefined,
): string {
    return getById(value)?.name ?? value;
}

function readDepositLocations({
    answers,
}: PublishedFormAnswers): DepositLocation[] | null {
    const municipalityNodeId = "deposit.locations.municipality";
    const districtNodeId = "deposit.locations.district";
    const rows = readRows(answers, "deposit.locations", [
        municipalityNodeId,
        districtNodeId,
    ]);

    return rows.length > 0
        ? rows.map((row) => ({
              municipality: toNomenclatureName(
                  row[municipalityNodeId],
                  municipalities.getById,
              ),
              district: toNomenclatureName(
                  row[districtNodeId],
                  districts.getById,
              ),
          }))
        : null;
}

// Sections I and II of a termination information, read off the concession's
// published notices newest first, the first that states a value winning: under
// a special law those are its record, not the register's columns
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
export function buildConcessionTerminationInfoSummary(
    concessionName: string,
    publications: readonly PublishedFormAnswers[],
): ConcessionTerminationInfoConcessionSummary {
    const concessionaire = firstStated(publications, readConcessionaire);
    const locations = firstStated(publications, readDepositLocations) ?? [];

    return {
        concessionName,
        contractSignedOn: firstStated(
            publications,
            readDate("concessionContractInfo.signingDate"),
        ),
        contractStartsOn: firstStated(
            publications,
            readDate("concessionContractInfo.entryIntoForceDate"),
        ),
        concessionaireName: concessionaire?.concessionaireName ?? null,
        registrationLines: concessionaire?.registrationLines ?? [],
        municipalities: distinct(
            locations.map((location) => location.municipality),
        ),
        districts: distinct(locations.map((location) => location.district)),
    };
}

export async function loadConcessionTerminationInfoSummary(
    concession: Concession,
): Promise<ConcessionTerminationInfoConcessionSummary> {
    const formKeys = summaryFormKeys[concession.law] ?? [];
    const publications =
        formKeys.length === 0
            ? []
            : await getPublishedConcessionFormAnswersHistory(
                  concession.id,
                  formKeys,
              );

    return buildConcessionTerminationInfoSummary(
        concession.concessionName,
        publications,
    );
}
