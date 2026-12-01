import { formatAmount, formatDate } from "@/building-blocks/application/format";
import { countries } from "@/building-blocks/domain/nomenclatures";
import { ContractSigningSubject } from "../../concessionaire-selection-decision";
import { ConcessionSubjectType } from "../../procedure";
import { TerminationDecisionType } from "../../termination-decision";
import type { ClosingReportSource } from "../application/closing-report-source";
import {
    AppealActType,
    AppealSubject,
    type ClosingReportAppeal,
    CpcAppealResult,
    CpcAppealStatus,
    SacAppealResult,
} from "../domain/closing-report-appeal";
import {
    ClosingReportParticipationForm,
    ClosingReportPreliminaryExecution,
    ClosingReportProcedureType,
    hasCommissionDecisionAppeal,
    ProcedureOutcome,
    resolveReportProcedureType,
} from "../domain/closing-report-options";
import type {
    ClosingReportRankedParticipant,
    ProcedureBatchClosingReportAnswers,
} from "../domain/procedure-batch-closing-report";

type ClosingReportChoiceOption = {
    readonly label: string;
    readonly checked: boolean;
};

export type ClosingReportBlock = {
    readonly number: string | null;
    readonly label: string;
    readonly value: string | null;
    readonly level: number;
};

export type ClosingReportDocumentSection = {
    readonly title: string;
    readonly blocks: readonly ClosingReportBlock[];
};

export type ClosingReportDocumentModel = {
    readonly titleLines: readonly string[];
    readonly sections: readonly ClosingReportDocumentSection[];
};

export const closingReportDocumentFileName =
    "Отчет за проведена процедура за определяне на концесионер.pdf";

const notAvailable = "—";
const yes = "Да";
const no = "Не";

const subjectTypeText: Record<ConcessionSubjectType, string> = {
    [ConcessionSubjectType.Construction]: "Концесия за строителство",
    [ConcessionSubjectType.Services]: "Концесия за услуги",
    [ConcessionSubjectType.LegacyUseZk2018]: "Концесия за ползване по ЗК 2018",
    [ConcessionSubjectType.LegacyConstructionZk2006]:
        "Строителство по ЗК 2006 (отм.)",
    [ConcessionSubjectType.LegacyServicesZk2006]: "Услуга по ЗК 2006 (отм.)",
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
        "Особено право на ползване върху публична държавна собственост по ЗК 1995 (отм.)",
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
        "Особено право на ползване върху публична общинска собственост по стария режим на ЗОС",
};

const procedureTypeText: Record<ClosingReportProcedureType, string> = {
    [ClosingReportProcedureType.Open]: "Открита процедура",
    [ClosingReportProcedureType.CompetitiveNegotiation]:
        "Състезателна процедура с договаряне",
    [ClosingReportProcedureType.CompetitiveDialogue]: "Състезателен диалог",
    [ClosingReportProcedureType.SocialSpecific]:
        "Процедура по чл. 52, ал. 3 от Закона за концесиите",
};

const terminationDecisionTypeText: Record<TerminationDecisionType, string> = {
    [TerminationDecisionType.TerminateOnly]: "прекратяване на процедурата",
    [TerminationDecisionType.TerminateAndRepeatProcedure]:
        "прекратяване на процедурата и провеждане на повторна процедура",
    [TerminationDecisionType.TerminateAndNewProcedure]:
        "прекратяване на процедурата и провеждане на нова процедура",
};

const participationFormText: Record<ClosingReportParticipationForm, string> = {
    [ClosingReportParticipationForm.Independent]: "самостоятелно",
    [ClosingReportParticipationForm.Association]: "обединение",
};

const actTypeText: Record<AppealActType, string> = {
    [AppealActType.Decision]: "Решение",
    [AppealActType.Ruling]: "Определение",
    [AppealActType.Order]: "Разпореждане",
};

const preliminaryExecutionOptions: readonly {
    readonly value: ClosingReportPreliminaryExecution;
    readonly label: string;
}[] = [
    { value: ClosingReportPreliminaryExecution.Allowed, label: yes },
    { value: ClosingReportPreliminaryExecution.NotAllowed, label: no },
    {
        value: ClosingReportPreliminaryExecution.NotRequested,
        label: "Не е направено искане за допускане на предварително изпълнение",
    },
];

const decisionCancelledWithInstructions =
    "решението е отменено като незаконосъобразно и със задължителни указания преписката е върната за продължаване на процедурата за определяне на концесионер от последното законосъобразно решение или действие, а когато е приложимо – за прекратяване на процедурата";

interface AppealSubjectText {
    readonly title: string;
    readonly cpcQuestion: string;
    readonly withoutProceedings: string;
    readonly cpcResults: Readonly<Partial<Record<CpcAppealResult, string>>>;
}

const appealSubjectText: Record<AppealSubject, AppealSubjectText> = {
    [AppealSubject.OpeningDecision]: {
        title: "Обжалване на решението за откриване на процедурата",
        cpcQuestion:
            "Решението за откриване на процедурата е обжалвано пред КЗК:",
        withoutProceedings:
            "Решението за откриване на процедурата е обжалвано, но не е образувано производство пред КЗК",
        cpcResults: {
            [CpcAppealResult.ComplaintRejected]:
                "жалбата е оставена без уважение",
            [CpcAppealResult.DecisionCancelled]:
                "решението за откриване на процедурата е отменено като незаконосъобразно",
            [CpcAppealResult.DecisionVoid]:
                "обявена е нищожността на решението",
            [CpcAppealResult.ProceedingsTerminated]:
                "производството е прекратено",
        },
    },
    [AppealSubject.AwardDecision]: {
        title: "Обжалване на решението за определяне на концесионер",
        cpcQuestion:
            "Решението за определяне на концесионер е обжалвано пред КЗК:",
        withoutProceedings:
            "Решението за определяне на концесионер е обжалвано, но не е образувано производство пред КЗК",
        cpcResults: {
            [CpcAppealResult.ComplaintRejected]:
                "жалбата е оставена без уважение",
            [CpcAppealResult.DecisionCancelled]:
                decisionCancelledWithInstructions,
            [CpcAppealResult.UnlawfulWithoutCancellation]:
                "установена е незаконосъобразност на решението, но същото не е отменено и на концедента е наложена санкция в случаите на чл. 175, ал. 2 от ЗК",
            [CpcAppealResult.DecisionVoid]: "обявена е нищожност на решението",
            [CpcAppealResult.ProceedingsTerminated]:
                "производството е прекратено",
        },
    },
    [AppealSubject.OtherAction]: {
        title: "Обжалване на друго решение/действие/бездействие на концедента",
        cpcQuestion: "Обжалване пред КЗК:",
        withoutProceedings:
            "Решението/действието е обжалвано, но не е образувано производство пред КЗК",
        cpcResults: {
            [CpcAppealResult.ComplaintRejected]:
                "жалбата е оставена без уважение",
            [CpcAppealResult.DecisionCancelled]:
                "решението/действието е отменено като незаконосъобразно или е установено незаконосъобразно бездействие и със задължителни указания преписката е върната за продължаване на процедурата за определяне на концесионер от последното законосъобразно решение или действие, а когато е приложимо – за прекратяване на процедурата",
            [CpcAppealResult.DecisionVoid]: "обявена е нищожност на решението",
            [CpcAppealResult.ProceedingsTerminated]:
                "производството е прекратено",
        },
    },
    [AppealSubject.CommissionDecision]: {
        title: "Обжалване на решение на комисията за отстраняване на кандидати от участие",
        cpcQuestion: "Обжалване пред КЗК:",
        withoutProceedings:
            "Решението на комисията е обжалвано, но не е образувано производство пред КЗК",
        cpcResults: {
            [CpcAppealResult.ComplaintRejected]:
                "жалбата е оставена без уважение",
            [CpcAppealResult.DecisionCancelled]:
                decisionCancelledWithInstructions,
            [CpcAppealResult.DecisionVoid]: "обявена е нищожност на решението",
            [CpcAppealResult.ProceedingsTerminated]:
                "производството е прекратено",
        },
    },
};

const sacResultText: Record<SacAppealResult, string> = {
    [SacAppealResult.ActCancelled]: "Актът е отменен",
    [SacAppealResult.ActUpheld]: "Актът е оставен в сила",
    [SacAppealResult.ComplaintNotExamined]:
        "Жалбата е оставена без разглеждане",
};

const rankOrdinals = [
    "Първо",
    "Второ",
    "Трето",
    "Четвърто",
    "Пето",
    "Шесто",
    "Седмо",
    "Осмо",
    "Девето",
    "Десето",
];

// The content of the report as the template lays it out: numbered points in
// four sections plus "other information", each showing only the variant that
// applies to the file's latest procedure. Pure, so the PDF and its tests read
// the same structure.
export function buildClosingReportDocument(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportDocumentModel {
    const isCompleted = source.context.outcome === ProcedureOutcome.Completed;

    return {
        titleLines: [
            "ОТЧЕТ",
            "ЗА ПРОВЕДЕНА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
            `С ИДЕНТИФИКАТОР НА ПАРТИДАТА В НКР ${source.publicationNumber}`,
            "по чл. 192, ал. 2, т. 11 от ЗК",
        ],
        sections: [
            {
                title: "I. ДАННИ ЗА КОНЦЕДЕНТА И ЗА КОНЦЕСИЯТА",
                blocks: buildConcedentAndConcessionBlocks(source),
            },
            {
                title: "II. ОСНОВНИ ДАННИ ЗА ПРОВЕДЕНАТА ПРОЦЕДУРА ЗА ОПРЕДЕЛЯНЕ НА КОНЦЕСИОНЕР",
                blocks: buildProcedureBlocks(source, answers),
            },
            {
                title: "III. ОБЖАЛВАНЕ",
                blocks: buildAppealBlocks(source, answers),
            },
            ...(isCompleted
                ? [
                      {
                          title: "IV. РЕЗУЛТАТИ ОТ ПРОЦЕДУРАТА",
                          blocks: buildResultBlocks(source, answers),
                      },
                  ]
                : []),
            {
                title: "V. ДРУГА ИНФОРМАЦИЯ",
                blocks: [
                    line(
                        null,
                        "",
                        answers.additionalInformation ?? notAvailable,
                    ),
                ],
            },
        ],
    };
}

function buildConcedentAndConcessionBlocks(
    source: ClosingReportSource,
): ClosingReportBlock[] {
    const { concedent } = source;
    const contactLines: [string, string | null][] = [
        ["Наименование", concedent.organizationName],
        ["Населено място", concedent.settlementName],
        ["Код по NUTS", concedent.nutsCode],
        ["Пощенски код", concedent.postCode],
        ["Адрес", concedent.streetAddress],
        ["Електронна поща", concedent.email],
        ["Интернет адрес", concedent.websiteUrl],
        ["Телефон", concedent.phoneNumber],
        ["Факс", concedent.faxNumber],
    ];

    return [
        line("1.1.", "Административна информация за концедента", null),
        line(
            null,
            concedent.isJoint
                ? "Съвместна концесия, възлагана от"
                : "Концедент",
            concedent.authorities
                .map((authority) => `${authority.typeName} – ${authority.name}`)
                .join("; ") || notAvailable,
            1,
        ),
        ...contactLines
            .filter(([, value]) => value !== null && value.trim() !== "")
            .map(([label, value]) => line(null, label, value, 1)),
        line("1.2.", "Данни за концесията:", null),
        line("1.2.1.", "Наименование на концесията", source.concessionName, 1),
        line("1.2.2.", "Вид на концесията:", null, 1),
        line(
            "1.2.2.1.",
            "Според предмета (предмет на концесията)",
            source.concessionSubjectType === null
                ? notAvailable
                : subjectTypeText[source.concessionSubjectType],
            2,
        ),
        yesNo(
            "1.2.2.2.",
            "Концесията е над европейския праг:",
            source.isAboveEuropeanThreshold,
            2,
        ),
        yesNo(
            "1.2.2.3.",
            "Концесията е запазена:",
            source.isReservedConcession,
            2,
        ),
        yesNo(
            "1.2.2.4.",
            "Включените в предмета на концесията строителство и/или услуги са предназначени за извършване на една или повече дейности по приложение № 2 от Закона за концесиите (секторни дейности):",
            source.isSectorActivity,
            2,
        ),
    ];
}

function buildProcedureBlocks(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    const procedureType = resolveReportProcedureType(source.context);

    return [
        line("2.1.", "Откриване:", null),
        line(
            "2.1.1.",
            source.openingDecision?.kind === "repeatTerminationDecision"
                ? "Решение за прекратяване и откриване на повторна процедура"
                : "Решение за откриване на процедурата",
            formatDecisionReference(source.openingDecision),
            1,
        ),
        line(
            "2.1.2.",
            "Вид на процедурата",
            source.context.procedureType === null
                ? notAvailable
                : procedureTypeText[source.context.procedureType],
            1,
        ),
        ...buildFinalizationBlocks(source),
        ...buildDeadlineBlocks(procedureType, answers),
        line("2.4.", "Критерии за възлагане:", null),
        yesNo(
            "2.4.1.",
            "Размер на концесионното възнаграждение",
            answers.concessionPaymentCriterion,
            1,
        ),
        yesNo(
            "2.4.2.",
            "Конкретен срок на концесията",
            answers.concessionDurationCriterion,
            1,
        ),
        ...answers.otherAwardCriteria.map((criterion, index) =>
            line(`2.4.${index + 3}.`, criterion, null, 1),
        ),
        ...buildParticipantCountBlocks(procedureType, answers),
        ...buildRankedParticipantBlocks(source, answers.rankedParticipants),
    ];
}

function buildFinalizationBlocks(
    source: ClosingReportSource,
): ClosingReportBlock[] {
    if (source.context.outcome === ProcedureOutcome.Completed) {
        return [
            line(
                "2.2.",
                "Процедурата е приключила с решение за определяне на концесионер",
                formatDecisionReference(source.awardDecision),
            ),
            yesNo(
                "2.2.1.",
                "Концедентът е издал решение по чл. 121, ал. 2 от Закона за концесиите, с което е определил за концесионер класирания на второ място участник:",
                source.awardDecision?.isSecondRankedSelected ?? false,
                1,
            ),
        ];
    }

    const decision = source.terminationDecision;
    const legalBasis = [
        decision?.legalBasisText,
        decision?.additionalLegalBasis,
    ]
        .filter((text) => text != null && text.trim() !== "")
        .join("; ");

    return [
        line(
            "2.2.",
            "Процедурата е прекратена с решение",
            formatDecisionReference(decision),
        ),
        line(
            null,
            "Съдържание на решението",
            decision?.decisionType == null
                ? notAvailable
                : terminationDecisionTypeText[decision.decisionType],
            1,
        ),
        line(null, "Правно основание", legalBasis || notAvailable, 1),
        line(
            null,
            "Фактическо основание",
            decision?.factualCircumstances ?? notAvailable,
            1,
        ),
    ];
}

function buildDeadlineBlocks(
    procedureType: ClosingReportProcedureType,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    switch (procedureType) {
        case ClosingReportProcedureType.Open:
            return [
                line(
                    "2.3.",
                    "Срок за получаване на заявленията и офертите",
                    formatOptionalDate(answers.applicationsAndOffersDeadline),
                ),
            ];
        case ClosingReportProcedureType.CompetitiveNegotiation:
            return [
                line("2.3.", "Срокове:", null),
                line(
                    "2.3.1.",
                    "Срок за получаване на заявленията",
                    formatOptionalDate(answers.applicationsDeadline),
                    1,
                ),
                line(
                    "2.3.2.",
                    "Срок за получаване на предварителните оферти",
                    formatOptionalDate(answers.preliminaryOffersDeadline),
                    1,
                ),
                line(
                    "2.3.3.",
                    "Срок за получаване на офертите",
                    formatOptionalDate(answers.finalOffersDeadline),
                    1,
                ),
            ];
        case ClosingReportProcedureType.CompetitiveDialogue:
            return [
                line("2.3.", "Срокове:", null),
                line(
                    "2.3.1.",
                    "Срок за получаване на заявленията и предварителните оферти",
                    formatOptionalDate(
                        answers.applicationsAndPreliminaryOffersDeadline,
                    ),
                    1,
                ),
                line(
                    "2.3.2.",
                    "Срок за получаване на офертите",
                    formatOptionalDate(answers.finalOffersDeadline),
                    1,
                ),
            ];
        case ClosingReportProcedureType.SocialSpecific:
            return [
                line("2.3.", "Срокове:", null),
                line(
                    null,
                    "",
                    answers.otherProcedureDeadlines ?? notAvailable,
                    1,
                ),
            ];
    }
}

function buildParticipantCountBlocks(
    procedureType: ClosingReportProcedureType,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    const count = (
        number: string,
        label: string,
        value: number | null,
    ): ClosingReportBlock => line(number, label, formatCount(value), 1);

    switch (procedureType) {
        case ClosingReportProcedureType.Open:
            return [
                line("2.5.", "Данни за участниците в процедурата:", null),
                line(
                    "2.5.1.",
                    "Брой участници, подали заявления и оферти",
                    `${formatCount(answers.applicationsAndOffersCount)}, от тях МСП: ${formatCount(answers.smeParticipantsCount)}`,
                    1,
                ),
                count(
                    "2.5.2.",
                    "Брой отстранени участници на основание чл. 99, ал. 1, т. 1 от Закона за концесиите",
                    answers.excludedArt99Count,
                ),
                count(
                    "2.5.3.",
                    "Брой участници, за които комисията е приела решение по чл. 102, ал. 4 от Закона за концесиите да не оценява офертите, включително варианти на офертите",
                    answers.notEvaluatedArt102Count,
                ),
            ];
        case ClosingReportProcedureType.CompetitiveNegotiation:
            return [
                line(
                    "2.5.",
                    "Данни за кандидатите и участниците в процедурата:",
                    null,
                ),
                count(
                    "2.5.1.",
                    "Брой кандидати, подали заявления",
                    answers.applicantsCount,
                ),
                count(
                    "2.5.2.",
                    "Брой отстранени кандидати на основание чл. 106, ал. 1, т. 1 от Закона за концесиите",
                    answers.excludedArt106Count,
                ),
                count(
                    "2.5.3.",
                    "Брой кандидати, подали предварителни оферти",
                    answers.preliminaryOffersCount,
                ),
                count(
                    "2.5.4.",
                    "Брой отстранени кандидати на основание чл. 109, ал. 3 от Закона за концесиите",
                    answers.excludedArt109Count,
                ),
                count(
                    "2.5.5.",
                    "Брой участници, подали оферти",
                    answers.finalOffersCount,
                ),
            ];
        case ClosingReportProcedureType.CompetitiveDialogue:
            return [
                line(
                    "2.5.",
                    "Данни за кандидатите и участниците в процедурата:",
                    null,
                ),
                count(
                    "2.5.1.",
                    "Брой кандидати, подали заявления и предварителни оферти",
                    answers.applicationsAndPreliminaryOffersCount,
                ),
                count(
                    "2.5.2.",
                    "Брой отстранени кандидати на основание чл. 112, ал. 2, т. 1 от Закона за концесиите",
                    answers.excludedArt112Count,
                ),
                count(
                    "2.5.3.",
                    "Брой участници, подали оферти",
                    answers.finalOffersCount,
                ),
            ];
        case ClosingReportProcedureType.SocialSpecific:
            return [
                line("2.5.", "Данни за участниците в процедурата:", null),
                count(
                    "2.5.1.",
                    "Брой участници, подали оферти",
                    answers.finalOffersCount,
                ),
                count(
                    "2.5.2.",
                    "Брой отстранени участници",
                    answers.excludedParticipantsCount,
                ),
            ];
    }
}

function buildRankedParticipantBlocks(
    source: ClosingReportSource,
    participants: readonly ClosingReportRankedParticipant[],
): ClosingReportBlock[] {
    if (source.context.outcome === ProcedureOutcome.Terminated) {
        return [line("2.6.", "Участници с класирани оферти", "не е приложимо")];
    }

    return [
        line("2.6.", "Участници с класирани оферти:", null),
        ...participants.map((participant, index) =>
            line(
                `2.6.${index + 1}.`,
                `${formatRank(index)} място`,
                [
                    participant.name || notAvailable,
                    `ЕИК / регистрация: ${participant.registrationData || notAvailable}`,
                    `националност: ${formatNationality(participant.nationality)}`,
                    `форма на участие: ${
                        participant.participationForm === null
                            ? notAvailable
                            : participationFormText[
                                  participant.participationForm
                              ]
                    }`,
                ].join("; "),
                1,
            ),
        ),
    ];
}

function buildAppealBlocks(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    const blocks: ClosingReportBlock[] = [
        yesNo("3.1.", "Обжалване в хода на процедурата:", answers.hasAppeals),
    ];

    if (answers.hasAppeals !== true) {
        return blocks;
    }

    const subjects = [
        AppealSubject.OpeningDecision,
        AppealSubject.AwardDecision,
        AppealSubject.OtherAction,
        ...(hasCommissionDecisionAppeal(source.context)
            ? [AppealSubject.CommissionDecision]
            : []),
    ];

    subjects.forEach((subject, index) => {
        const number = `3.${index + 2}`;
        blocks.push(
            ...buildAppealSubjectBlocks(number, subject, answers[subject]),
        );

        if (subject === AppealSubject.AwardDecision) {
            blocks.push(
                preliminaryExecution(
                    `${number}.3.`,
                    "Допуснато ли е предварително изпълнение на решението за определяне на концесионер:",
                    answers.awardDecisionPreliminaryExecution,
                ),
            );
        }
    });

    const suspensionNumber = `3.${subjects.length + 2}`;
    blocks.push(
        answers.wasSuspended === true
            ? line(`${suspensionNumber}.`, "Спиране на процедурата:", yes)
            : line(
                  `${suspensionNumber}.`,
                  "Спиране на процедурата:",
                  answers.wasSuspended === false ? no : notAvailable,
              ),
        ...(answers.wasSuspended === true
            ? answers.suspensionGrounds.map((ground, index) =>
                  line(
                      `${suspensionNumber}.1.${index + 1}.`,
                      "Основание за спиране",
                      ground,
                      1,
                  ),
              )
            : []),
    );

    if (source.context.outcome === ProcedureOutcome.Terminated) {
        blocks.push(
            preliminaryExecution(
                `${suspensionNumber}.2.`,
                "Предварително изпълнение на решението за прекратяване на процедурата",
                answers.terminationDecisionPreliminaryExecution,
            ),
        );
    }

    return blocks;
}

// Only what was marked is shown for an appeal, as the template asks of the
// published report.
function buildAppealSubjectBlocks(
    number: string,
    subject: AppealSubject,
    appeal: ClosingReportAppeal | null,
): ClosingReportBlock[] {
    const text = appealSubjectText[subject];
    const blocks: ClosingReportBlock[] = [line(`${number}.`, text.title, null)];

    switch (appeal?.cpcStatus ?? null) {
        case CpcAppealStatus.Appealed:
            blocks.push(
                line(
                    `${number}.1.`,
                    text.cpcQuestion,
                    `Да. Производство № ${appeal?.cpcCaseNumber ?? notAvailable}`,
                    1,
                ),
                line(
                    null,
                    "Вид, № и дата на постановяване на акта",
                    formatAct(
                        appeal?.cpcActType ?? null,
                        appeal?.cpcActNumber ?? null,
                        appeal?.cpcActDate ?? null,
                    ),
                    2,
                ),
                line(
                    null,
                    "Резултат от обжалването",
                    appeal?.cpcResult == null
                        ? notAvailable
                        : (text.cpcResults[appeal.cpcResult] ?? notAvailable),
                    2,
                ),
            );
            break;
        case CpcAppealStatus.AppealedWithoutProceedings:
            blocks.push(
                line(`${number}.1.`, text.withoutProceedings, null, 1),
                line(
                    null,
                    "Разпореждане",
                    formatAct(
                        null,
                        appeal?.cpcActNumber ?? null,
                        appeal?.cpcActDate ?? null,
                    ),
                    2,
                ),
            );
            break;
        case CpcAppealStatus.NotAppealed:
            return [...blocks, line(`${number}.1.`, text.cpcQuestion, no, 1)];
        case null:
            return [
                ...blocks,
                line(`${number}.1.`, text.cpcQuestion, notAvailable, 1),
            ];
    }

    const sacQuestion = "Актът на КЗК е обжалван пред ВАС:";
    if (appeal?.sacAppealed !== true) {
        return [
            ...blocks,
            line(
                `${number}.2.`,
                sacQuestion,
                appeal?.sacAppealed === false ? no : notAvailable,
                1,
            ),
        ];
    }

    return [
        ...blocks,
        line(
            `${number}.2.`,
            sacQuestion,
            `Да. Дело № ${appeal.sacCaseNumber ?? notAvailable}`,
            1,
        ),
        line(
            null,
            "Вид, № и дата на постановяване на акта",
            formatAct(
                appeal.sacActType,
                appeal.sacActNumber,
                appeal.sacActDate,
            ),
            2,
        ),
        ...(appeal.sacResult === null
            ? []
            : [
                  line(
                      null,
                      "Резултат от обжалването",
                      sacResultText[appeal.sacResult],
                      2,
                  ),
              ]),
    ];
}

function buildResultBlocks(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    const award = source.awardDecision;
    const signingSubject = award?.contractSigningSubject ?? null;

    return [
        line("4.1.", "Участник, определен за концесионер:", null),
        choice(
            "4.1.1.",
            "За концесионер е определен:",
            [
                {
                    label: "Класираният на първо място участник в процедурата",
                    checked: award !== null && !award.isSecondRankedSelected,
                },
                {
                    label: "Класираният на второ място участник в процедурата",
                    checked: award?.isSecondRankedSelected ?? false,
                },
            ],
            1,
        ),
        choice(
            "4.1.2.",
            "Концесионният договор ще се сключи с:",
            [
                {
                    label: "Участника, определен за концесионер",
                    checked:
                        signingSubject ===
                        ContractSigningSubject.AwardedParticipant,
                },
                {
                    label: "Проектно дружество",
                    checked:
                        signingSubject ===
                        ContractSigningSubject.ProjectCompanyArt21,
                },
                {
                    label: "Публично-частно дружество",
                    checked:
                        signingSubject ===
                        ContractSigningSubject.PublicPrivateCompanyArt22,
                },
            ],
            1,
        ),
        line(
            "4.1.3.",
            "Информация за участника, определен за концесионер:",
            null,
            1,
        ),
        ...buildConcessionaireBlocks(source, answers),
        yesNo(
            "4.1.4.",
            "Участникът, определен за концесионер, е МСП:",
            answers.concessionaireIsSme,
            1,
        ),
        line("4.2.", "Стойност на концесията:", null),
        line(
            "4.2.1.",
            "Прогнозна стойност",
            formatEur(source.estimatedValueEur),
            1,
        ),
        line(
            "4.2.2.",
            "Стойност на концесията",
            formatEur(award?.concessionValueEur ?? null),
            1,
        ),
        line("4.3.", "Срок на концесията:", null),
        line(
            "4.3.1.",
            "Максимален срок на концесията, без предвидените удължавания",
            formatMonths(source.maxDurationMonths),
            1,
        ),
        line(
            "4.3.2.",
            "Срок на концесията, определен в процедурата",
            formatMonths(
                source.context.requiresConcessionDuration
                    ? answers.concessionDurationMonths
                    : source.maxDurationMonths,
            ),
            1,
        ),
        line(
            "4.3.3.",
            "Предвидени с концесионния договор удължавания на срока на концесията",
            formatExtensions(answers),
            1,
        ),
    ];
}

function buildConcessionaireBlocks(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportBlock[] {
    if (source.context.requiresConcessionaireDetails) {
        return [
            line(
                null,
                "Име/наименование",
                answers.concessionaireName ?? notAvailable,
                2,
            ),
            line(null, "ЕИК", answers.concessionaireEik ?? notAvailable, 2),
            line(
                null,
                "Информация за друга приложима регистрация",
                answers.concessionaireOtherRegistration ?? notAvailable,
                2,
            ),
            line(
                null,
                "Националност",
                formatNationality(answers.concessionaireNationality ?? ""),
                2,
            ),
            line(
                null,
                "Форма на участие",
                answers.concessionaireParticipationForm === null
                    ? notAvailable
                    : participationFormText[
                          answers.concessionaireParticipationForm
                      ],
                2,
            ),
        ];
    }

    const participant = source.awardDecision?.awardedParticipant ?? null;

    return [
        line(null, "Име/наименование", participant?.name ?? notAvailable, 2),
        line(
            null,
            "ЕИК / информация за друга приложима регистрация",
            participant?.registrationData ?? notAvailable,
            2,
        ),
        line(
            null,
            "Националност",
            participant?.nationalityName ?? notAvailable,
            2,
        ),
        line(
            null,
            "Форма на участие",
            participant === null
                ? notAvailable
                : participationFormText[
                      participant.isGroup
                          ? ClosingReportParticipationForm.Association
                          : ClosingReportParticipationForm.Independent
                  ],
            2,
        ),
    ];
}

function line(
    number: string | null,
    label: string,
    value: string | null,
    level = 0,
): ClosingReportBlock {
    return { number, label, value, level };
}

// A choice shows only the option that was selected, as the publication form
// exports do; an unanswered one reads as not available.
function choice(
    number: string | null,
    label: string,
    options: readonly ClosingReportChoiceOption[],
    level = 0,
): ClosingReportBlock {
    const selected = options
        .filter((option) => option.checked)
        .map((option) => option.label)
        .join("; ");

    return line(number, label, selected || notAvailable, level);
}

function yesNo(
    number: string | null,
    label: string,
    value: boolean | null,
    level = 0,
): ClosingReportBlock {
    return choice(
        number,
        label,
        [
            { label: yes, checked: value === true },
            { label: no, checked: value === false },
        ],
        level,
    );
}

function preliminaryExecution(
    number: string,
    label: string,
    value: ClosingReportPreliminaryExecution | null,
): ClosingReportBlock {
    return choice(
        number,
        label,
        preliminaryExecutionOptions.map((option) => ({
            label: option.label,
            checked: option.value === value,
        })),
        1,
    );
}

function formatDecisionReference(
    decision: {
        readonly number: string | null;
        readonly date: Date | null;
    } | null,
): string {
    if (!decision?.number || !decision.date) {
        return notAvailable;
    }

    return `№ ${decision.number} от ${formatDate(decision.date)} г.`;
}

function formatAct(
    actType: AppealActType | null,
    actNumber: string | null,
    actDate: Date | null,
): string {
    const parts = [
        actType === null ? null : actTypeText[actType],
        actNumber === null ? null : `№ ${actNumber}`,
        actDate === null ? null : `от ${formatDate(actDate)} г.`,
    ].filter((part) => part !== null);

    return parts.length > 0 ? parts.join(" ") : notAvailable;
}

function formatOptionalDate(date: Date | null): string {
    return date === null ? notAvailable : `${formatDate(date)} г.`;
}

function formatCount(value: number | null): string {
    return value === null ? notAvailable : String(value);
}

function formatMonths(value: number | null): string {
    return value === null ? notAvailable : `${value} месеца`;
}

function formatEur(value: number | null): string {
    return value === null
        ? notAvailable
        : `${formatAmount(value, "bg")} EUR без ДДС`;
}

function formatExtensions(answers: ProcedureBatchClosingReportAnswers): string {
    if (answers.hasTermExtensions === true) {
        return `Да. ${formatMonths(answers.termExtensionMonths)}`;
    }

    return answers.hasTermExtensions === false ? no : notAvailable;
}

function formatNationality(countryId: string): string {
    if (countryId.trim() === "") {
        return notAvailable;
    }

    return countries.getById(countryId)?.name ?? countryId;
}

function formatRank(index: number): string {
    return rankOrdinals[index] ?? `${index + 1}-о`;
}
