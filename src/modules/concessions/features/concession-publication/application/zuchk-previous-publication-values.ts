import {
    answerKey,
    type ConcessionIdentificationSeedData,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
} from "@/building-blocks/publication-forms-shared";
import { repeatableInstanceKey } from "@/building-blocks/publication-forms-shared/domain";
import { ConcessionPublicationFormKey } from "../domain/concession-publication-form-key";

// The latest value an earlier published notice of a ЗУЧК concession stated:
// what its amendment notice binds read-only as «било», and what the notice's
// editable identification of the concession starts from
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
export interface ZuchkPreviousPublicationValues {
    readonly contractValueEur: string;
    readonly contractDurationMonths: string;
    readonly mainCpvCode: string;
    readonly additionalCpvCodes: readonly string[];
    readonly worksVolume: string;
    readonly investmentProgramAmountEur: string;
    readonly minimumConcessionRemunerationEur: string;
    readonly concessionPaymentsEur: string;
    readonly awardDecisionNumber: string;
    readonly awardDecisionDate: string;
    readonly subjectShortDescription: string;
    readonly euFundedProject: string;
    readonly euProjectInformation: string;
}

type ScalarValueKey = Exclude<
    keyof ZuchkPreviousPublicationValues,
    "mainCpvCode" | "additionalCpvCodes"
>;

interface CpvClassification {
    readonly mainCpvCode: string;
    readonly additionalCpvCodes: readonly string[];
}

// A reader answers null when the notice does not state the value, so the walk
// moves on to the notice before it.
type ScalarReader = (answers: PublicationFormAnswers) => string | null;
type CpvReader = (answers: PublicationFormAnswers) => CpvClassification | null;

interface NoticeReaders {
    readonly scalars: Readonly<Partial<Record<ScalarValueKey, ScalarReader>>>;
    readonly cpv?: CpvReader;
}

interface PreviousPublication {
    readonly formKey: string;
    readonly answers: PublicationFormAnswers;
}

function readText(
    answers: PublicationFormAnswers,
    nodeId: string,
    instancePath?: string,
): string {
    const value = answers.values[answerKey(nodeId, instancePath)];

    return typeof value === "string" ? value.trim() : "";
}

function stated(nodeId: string): ScalarReader {
    return (answers) => {
        const text = readText(answers, nodeId);

        return text === "" ? null : text;
    };
}

function statedWhenChanged(toggleNodeId: string, nodeId: string): ScalarReader {
    const read = stated(nodeId);

    return (answers) =>
        readText(answers, toggleNodeId) === "yes" ? read(answers) : null;
}

function readCodes(
    answers: PublicationFormAnswers,
    sectionId: string,
    nodeId: string,
): readonly string[] {
    const count =
        answers.repeatableInstances[repeatableInstanceKey(sectionId, "0")] ?? 0;

    return Array.from({ length: count }, (_, index) =>
        readText(answers, nodeId, `0.${index}`),
    ).filter((code) => code !== "");
}

// The notice's own works change when it changed the classification, else the
// classification it identified the concession by; the additional codes are
// stated together with the main one, an empty list included.
function readAmendmentNoticeCpv(
    answers: PublicationFormAnswers,
): CpvClassification | null {
    const isClassificationChanged =
        readText(answers, "changes.works") === "yes" &&
        readText(answers, "change.works.typeChanged") === "true";
    const newMainCpvCode = readText(answers, "change.works.mainCpvCode.new");

    if (isClassificationChanged && newMainCpvCode !== "") {
        return {
            mainCpvCode: newMainCpvCode,
            additionalCpvCodes: readCodes(
                answers,
                "change.works.additionalCpvCodes.new",
                "change.works.additionalCpvCodes.new.code",
            ),
        };
    }

    const identifiedMainCpvCode = readText(
        answers,
        "concessionSubject.mainCpvCode",
    );

    return identifiedMainCpvCode === ""
        ? null
        : {
              mainCpvCode: identifiedMainCpvCode,
              additionalCpvCodes: readCodes(
                  answers,
                  "concessionSubject.additionalCpvCodes",
                  "concessionSubject.additionalCpvCodes.code",
              ),
          };
}

function readWorksVolume(answers: PublicationFormAnswers): string | null {
    const isVolumeChanged =
        readText(answers, "changes.works") === "yes" &&
        readText(answers, "change.works.volumeChanged") === "true";

    return isVolumeChanged ? stated("change.works.volume.new")(answers) : null;
}

// The project information is stated by whichever notice answered the EU
// funding question, blank when that answer was «не».
function readEuProjectInformation(
    answers: PublicationFormAnswers,
): string | null {
    const euFundedProject = readText(answers, "euFundedProject");

    if (euFundedProject === "") {
        return null;
    }

    return euFundedProject === "yes"
        ? readText(answers, "euFundedProject.info")
        : "";
}

const readersByFormKey: Readonly<Record<string, NoticeReaders>> = {
    [ConcessionPublicationFormKey.BgZuchkAwardNotice]: {
        scalars: {
            contractValueEur: stated(
                "concessionValueInfo.awardedValueEurExclVat",
            ),
            contractDurationMonths: stated(
                "concessionDuration.baseDurationMonths",
            ),
            minimumConcessionRemunerationEur: stated(
                "concessionRemuneration.minimumAnnualAmountEurExclVat",
            ),
            awardDecisionNumber: stated("awardDecision.number"),
            awardDecisionDate: stated("awardDecision.date"),
            subjectShortDescription: stated(
                "concessionSubject.shortDescription",
            ),
        },
    },
    [ConcessionPublicationFormKey.BgConcessionAmendmentNotice]: {
        scalars: {
            contractValueEur: statedWhenChanged(
                "changes.concessionValue",
                "change.concessionValue.new",
            ),
            contractDurationMonths: statedWhenChanged(
                "changes.concessionDuration",
                "change.concessionDuration.new",
            ),
            worksVolume: readWorksVolume,
            investmentProgramAmountEur: statedWhenChanged(
                "changes.investmentProgram",
                "change.investmentProgram.new",
            ),
            minimumConcessionRemunerationEur: statedWhenChanged(
                "changes.minimumRemuneration",
                "change.minimumRemuneration.new",
            ),
            concessionPaymentsEur: statedWhenChanged(
                "changes.concessionPayments",
                "change.concessionPayments.new",
            ),
            awardDecisionNumber: stated("awardDecision.number"),
            awardDecisionDate: stated("awardDecision.date"),
            subjectShortDescription: stated(
                "concessionSubject.shortDescription",
            ),
            euFundedProject: stated("euFundedProject"),
            euProjectInformation: readEuProjectInformation,
        },
        cpv: readAmendmentNoticeCpv,
    },
};

export const zuchkPreviousPublicationFormKeys = [
    ConcessionPublicationFormKey.BgZuchkAwardNotice,
    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
] as const;

const scalarValueKeys = [
    "contractValueEur",
    "contractDurationMonths",
    "worksVolume",
    "investmentProgramAmountEur",
    "minimumConcessionRemunerationEur",
    "concessionPaymentsEur",
    "awardDecisionNumber",
    "awardDecisionDate",
    "subjectShortDescription",
    "euFundedProject",
    "euProjectInformation",
] as const satisfies readonly ScalarValueKey[];

// Walks the publications newest first; for each value the first one that
// states it wins, and a value none states stays blank for the author.
export function resolveZuchkPreviousPublicationValues(
    publications: readonly PreviousPublication[],
): ZuchkPreviousPublicationValues {
    const firstStated = <TValue>(
        read: (
            readers: NoticeReaders,
            answers: PublicationFormAnswers,
        ) => TValue | null,
    ): TValue | null => {
        for (const publication of publications) {
            const readers = readersByFormKey[publication.formKey];
            const value = readers ? read(readers, publication.answers) : null;
            if (value !== null) {
                return value;
            }
        }

        return null;
    };

    const scalars = Object.fromEntries(
        scalarValueKeys.map((key) => [
            key,
            firstStated(
                (readers, answers) => readers.scalars[key]?.(answers) ?? null,
            ) ?? "",
        ]),
    ) as Record<ScalarValueKey, string>;
    const cpv = firstStated(
        (readers, answers) => readers.cpv?.(answers) ?? null,
    );

    return {
        ...scalars,
        mainCpvCode: cpv?.mainCpvCode ?? "",
        additionalCpvCodes: cpv?.additionalCpvCodes ?? [],
    };
}

export function toZuchkPreviousPublicationSourceValues(
    values: ZuchkPreviousPublicationValues,
): Record<string, PublicationFormAnswerValue> {
    return {
        "original.contractValueEur": values.contractValueEur,
        "original.contractDurationMonths": values.contractDurationMonths,
        "original.mainCpvCode": values.mainCpvCode,
        "original.additionalCpvCodes": [...values.additionalCpvCodes],
        "original.worksVolume": values.worksVolume,
        "original.investmentProgramAmountEur":
            values.investmentProgramAmountEur,
        "original.minimumConcessionRemunerationEur":
            values.minimumConcessionRemunerationEur,
        "original.concessionPaymentsEur": values.concessionPaymentsEur,
    };
}

export function toZuchkConcessionIdentificationSeedData(
    values: ZuchkPreviousPublicationValues,
): ConcessionIdentificationSeedData {
    return {
        awardDecisionNumber: values.awardDecisionNumber,
        awardDecisionDate: values.awardDecisionDate,
        subjectShortDescription: values.subjectShortDescription,
        mainCpvCode: values.mainCpvCode,
        additionalCpvCodes: values.additionalCpvCodes,
        euFundedProject: values.euFundedProject,
        euProjectInformation: values.euProjectInformation,
    };
}

export const zuchkPreviousPublicationSourceIds: ReadonlySet<string> = new Set(
    Object.keys(
        toZuchkPreviousPublicationSourceValues(
            resolveZuchkPreviousPublicationValues([]),
        ),
    ),
);
