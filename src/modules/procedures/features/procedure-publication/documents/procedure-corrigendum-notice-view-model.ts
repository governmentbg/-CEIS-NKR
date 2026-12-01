import type { Translator } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    answerKey,
    buildPublicationFormPrintModel,
    diffPublicationFormAnswers,
    type PublicationFormAnswers,
    type PublicationFormDiffEntry,
    type PublicationFormPrintRow,
    type PublicationFormPrintSection,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared";
import type {
    CorrigendumNoticeChangeRow,
    CorrigendumNoticeDocumentationChangeRow,
    CorrigendumNoticePublicationReference,
    ProcedureCorrigendumNoticeViewModel,
} from "./procedure-corrigendum-notice-content";

export interface CorrigendumNoticeDocumentationChanges {
    readonly hasDocumentationChanges: boolean | null;
    readonly documentationChanges: readonly CorrigendumNoticeDocumentationChangeRow[];
}

export interface BuildProcedureCorrigendumNoticeViewModelInput {
    readonly schema: PublicationFormSchema;
    readonly answers: PublicationFormAnswers;
    readonly correctedAnswers: PublicationFormAnswers | null;
    readonly translate: Translator;
    readonly locale: CultureType;
    readonly procedureTypeLabel: string | null;
    readonly openingNotice: CorrigendumNoticePublicationReference | null;
    readonly previousCorrigenda: readonly CorrigendumNoticePublicationReference[];
    readonly registryFileNumber: string | null;
    readonly documentation: CorrigendumNoticeDocumentationChanges | null;
}

const concedentPointNumbers = ["1.1", "1.2"];
const concessionNamePointNumbers = ["2.1"];
const concessionSubjectAndObjectPointNumbers = ["2.2"];
const concessionEstimatedValuePointNumbers = ["2.3"];
const grantorAddressPointNumbers = ["1.2"];
const additionalInformationOfficePointNumbers = ["1.3"];
const additionalInformationOfficeAddressPointNumbers = ["1.3.2"];
const reviewPointNumbers = ["3.8"];
const reviewBodyNodeIdPrefix = "reviewInformation.reviewBody.";
const deadlineInformationOfficeNodeId =
    "reviewInformation.deadlineInformationOffice";
const deadlineInformationOfficeOtherAddressNodeId =
    "reviewInformation.deadlineInformationOffice.otherAddress";
const additionalInformationOfficeNameNodeId =
    "additionalInformationOffice.name";
const additionalInformationOfficeAddressTypeNodeId =
    "additionalInformationOffice.addressType";
const differentAdditionalInformationOfficeAddress = "different";
const DeadlineInformationOffice = {
    GrantorAddress: "grantorAddress",
    AdditionalInformationOfficeAddress: "additionalInformationOfficeAddress",
    OtherAddress: "otherAddressSelected",
} as const;
const noticeChangesSectionNumber = 4;

export function buildProcedureCorrigendumNoticeViewModel(
    input: BuildProcedureCorrigendumNoticeViewModelInput,
): ProcedureCorrigendumNoticeViewModel {
    const printModel = buildPublicationFormPrintModel({
        title: "",
        schema: input.schema,
        answers: input.answers,
        translate: input.translate,
        locale: input.locale,
    });
    const select = (pointNumbers: readonly string[]) =>
        selectSections(printModel.sections, pointNumbers);

    return {
        concedentSections: select(concedentPointNumbers),
        concessionName: select(concessionNamePointNumbers),
        concessionSubjectAndObject: select(
            concessionSubjectAndObjectPointNumbers,
        ),
        concessionEstimatedValue: select(concessionEstimatedValuePointNumbers),
        procedureTypeLabel: input.procedureTypeLabel,
        openingNotice: input.openingNotice,
        previousCorrigenda: input.previousCorrigenda,
        registryFileNumber: input.registryFileNumber,
        noticeChanges: buildNoticeChanges(input),
        documentationChanges:
            input.documentation?.hasDocumentationChanges === true
                ? input.documentation.documentationChanges
                : null,
        reviewBodyRows: collectRows(select(reviewPointNumbers)).filter((row) =>
            row.nodeId.startsWith(reviewBodyNodeIdPrefix),
        ),
        reviewInformationOfficeRows: resolveReviewInformationOfficeRows(
            printModel.sections,
            input.answers,
        ),
    };
}

// Point 3.8 only names where the office is ("at the address in point 1.2"), so
// 6.2 prints the details that point holds rather than the reference to it.
function resolveReviewInformationOfficeRows(
    sections: readonly PublicationFormPrintSection[],
    answers: PublicationFormAnswers,
): PublicationFormPrintRow[] {
    const rowsAt = (pointNumbers: readonly string[]) =>
        collectRows(selectSections(sections, pointNumbers));

    switch (readAnswer(answers, deadlineInformationOfficeNodeId)) {
        case DeadlineInformationOffice.GrantorAddress:
            return rowsAt(grantorAddressPointNumbers);
        case DeadlineInformationOffice.AdditionalInformationOfficeAddress:
            return [
                ...rowsAt(additionalInformationOfficePointNumbers).filter(
                    (row) =>
                        row.nodeId === additionalInformationOfficeNameNodeId,
                ),
                ...rowsAt(
                    readAnswer(
                        answers,
                        additionalInformationOfficeAddressTypeNodeId,
                    ) === differentAdditionalInformationOfficeAddress
                        ? additionalInformationOfficeAddressPointNumbers
                        : grantorAddressPointNumbers,
                ),
            ];
        case DeadlineInformationOffice.OtherAddress:
            return rowsAt(reviewPointNumbers).filter(
                (row) =>
                    row.nodeId === deadlineInformationOfficeOtherAddressNodeId,
            );
        default:
            return [];
    }
}

function readAnswer(
    answers: PublicationFormAnswers,
    nodeId: string,
): string | null {
    const value = answers.values[answerKey(nodeId)];

    return typeof value === "string" ? value : null;
}

// A point is taken whole, with every subpoint under it; a section that is only
// an unnumbered grouping is looked through to the points inside it.
function selectSections(
    sections: readonly PublicationFormPrintSection[],
    pointNumbers: readonly string[],
): PublicationFormPrintSection[] {
    return sections.flatMap((section) => {
        const pointNumber = section.pointNumber;

        if (
            pointNumber !== null &&
            pointNumbers.some(
                (selected) =>
                    pointNumber === selected ||
                    pointNumber.startsWith(`${selected}.`),
            )
        ) {
            return [section];
        }

        return selectSections(section.sections, pointNumbers);
    });
}

function collectRows(
    sections: readonly PublicationFormPrintSection[],
): PublicationFormPrintRow[] {
    return sections.flatMap((section) => [
        ...section.rows,
        ...collectRows(section.sections),
    ]);
}

function buildNoticeChanges(
    input: BuildProcedureCorrigendumNoticeViewModelInput,
): CorrigendumNoticeChangeRow[] {
    if (input.correctedAnswers === null) {
        return [];
    }

    const diff = diffPublicationFormAnswers({
        schema: input.schema,
        oldAnswers: input.correctedAnswers,
        newAnswers: input.answers,
        locale: input.locale,
        translate: input.translate,
    });

    return flattenDiffEntries(diff.entries, null).map((row, index) => ({
        ...row,
        number: `${noticeChangesSectionNumber}.${index + 1}.`,
    }));
}

type UnnumberedChangeRow = Omit<CorrigendumNoticeChangeRow, "number">;

function flattenDiffEntries(
    entries: readonly PublicationFormDiffEntry[],
    enclosingHeading: string | null,
): UnnumberedChangeRow[] {
    return entries.flatMap((entry): UnnumberedChangeRow[] => {
        if (entry.kind === "field") {
            const label =
                enclosingHeading === null || enclosingHeading === entry.label
                    ? entry.label
                    : `${enclosingHeading} — ${entry.label}`;

            return [
                {
                    reference: withPointNumber(label, entry.pointNumber),
                    oldValue: entry.oldValue,
                    newValue: entry.newValue,
                    spansValueColumns: false,
                },
            ];
        }

        if (entry.entries.length === 0) {
            return [
                {
                    reference: withPointNumber(
                        entry.heading,
                        entry.pointNumber,
                    ),
                    oldValue: entry.countChangeMessage ?? "",
                    newValue: "",
                    spansValueColumns: true,
                },
            ];
        }

        return flattenDiffEntries(entry.entries, entry.heading);
    });
}

function withPointNumber(text: string, pointNumber: string | null): string {
    return pointNumber === null ? text : `${pointNumber} ${text}`;
}
