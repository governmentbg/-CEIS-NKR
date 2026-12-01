import type {
    LegacyNoticeBlock,
    LegacyNoticeCondition,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const subjectPath = "Concession/ConcessionSubject";
const mineralWaterSubjects = ["Концесия за добив на минерална вода"];
const placementPath = "Concession/MainExecutionPlaces/Placement";
const comparePath = "Corrections/CorrectionsCompare";
const noData = "Няма въведени данни";
const registrationLabel = "ЕИК (друга приложима информация за регистрация): ";

const concederByConcederType = {
    Министър: "Министерски съвет",
    "Кмет на община": "Общински съвет",
};

const concessionKindByConcederType = {
    Министър: "Държавна",
    "Кмет на община": "Общинска",
};

const subsoilResourceByCommonTerm = {
    "0": "",
    "1": "метални полезни изкопаеми",
    "2": "неметални полезни изкопаеми - индустриални минерали",
    "4": "нефт и природен газ",
    "8": "твърди горива",
    "16": "строителни материали",
    "32": "скалнооблицовъчни материали",
};

function addressGrid(label: string, path: string): LegacyNoticeBlock {
    return {
        kind: "grid",
        label,
        cells: [
            {
                label: "Град/село:",
                parts: [{ path: `${path}/Settelment`, format: "name" }],
            },
            {
                label: "код по NUTS:",
                parts: [{ path: `${path}/Nuts`, format: "codeName" }],
            },
            { label: "Пощенски код:", parts: [{ path: `${path}/PostCode` }] },
            { label: "Улица/номер:", parts: [{ path: `${path}/Description` }] },
            { label: "Електронна поща:", parts: [{ path: `${path}/Email` }] },
            {
                label: "Интернет страница:",
                parts: [{ path: `${path}/WebAddress` }],
            },
            { label: "Телефон:", parts: [{ path: `${path}/Phone` }] },
            { label: "Факс:", parts: [{ path: `${path}/Fax` }] },
        ],
    };
}

function concederField(label: string): LegacyNoticeBlock {
    return {
        kind: "field",
        label,
        parts: [
            {
                path: "Creator/Conceder/ConcederType",
                format: "name",
                map: concederByConcederType,
            },
        ],
    };
}

function placementList(withSettlement: boolean): LegacyNoticeBlock {
    const settlement: LegacyNoticePart[] = withSettlement
        ? [", Населено място: ", { path: "Settelment", format: "name" }]
        : [];

    return {
        kind: "list",
        label: "3.3. Местонахождение на находището:",
        path: placementPath,
        parts: [
            "Област: ",
            { path: "Province", format: "name" },
            ", Община: ",
            { path: "Municipality", format: "name" },
            ...settlement,
            ", код по NUTS: ",
            { path: "NutsCode", format: "codeName" },
        ],
    };
}

function change(
    label: string,
    condition: LegacyNoticeCondition,
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition,
        blocks: [{ kind: "field", label, parts: ["Да"] }, ...blocks],
        otherwise: [{ kind: "field", label, parts: ["Не"] }],
    };
}

function differs(name: string): LegacyNoticeCondition {
    return {
        path: `${comparePath}/${name}/Value`,
        differsFrom: `${comparePath}/${name}/OldValue`,
    };
}

function compared(
    label: string,
    parts: readonly LegacyNoticePart[],
    empty?: string,
): LegacyNoticeBlock {
    return { kind: "field", label, inline: true, parts, empty };
}

function paymentLine(label: string, value: string): LegacyNoticeBlock {
    const amount = `${comparePath}/MinimalPaymentAmount/${value}`;
    const description = `${comparePath}/MinimalPaymentAmountDescription/${value}`;

    return {
        kind: "when",
        condition: { path: amount },
        blocks: [
            compared(label, [
                { path: amount, format: "amount" },
                " без ДДС, или ",
                { path: description },
            ]),
        ],
        otherwise: [
            compared(
                label,
                [
                    { path: amount, format: "amount" },
                    ", или ",
                    { path: description },
                ],
                `${noData}, или ${noData}`,
            ),
        ],
    };
}

function concessionaireLine(label: string, value: string): LegacyNoticeBlock {
    return compared(
        label,
        [
            { path: `${comparePath}/ConcessionaireName/${value}` },
            `; ${registrationLabel}`,
            { path: `${comparePath}/ConcessionaireUniqueIdentifier/${value}` },
        ],
        `${noData}; ${registrationLabel}${noData}`,
    );
}

export const mineralAndWaterResourcesAmendmentLayout: LegacyNoticeLayout = {
    name: "mineral-and-water-resources-amendment",
    emptyText: noData,
    title: [
        [
            "ФОРМУЛЯР ЗА ПУБЛИКУВАНЕ НА ДОПЪЛНИТЕЛНО СПОРАЗУМЕНИЕ ЗА ИЗМЕНЕНИЕ НА КОНЦЕСИОНЕН ДОГОВОР",
        ],
    ],
    sections: [
        {
            heading:
                "Раздел I. Информация за концедента и за органа, сключил концесионния договор:",
            blocks: [
                {
                    kind: "when",
                    condition: {
                        path: subjectPath,
                        equals: mineralWaterSubjects,
                    },
                    blocks: [concederField("1.1. Вид на концедента:")],
                    otherwise: [concederField("1.1.  Концедент:")],
                },
                {
                    kind: "field",
                    label: "1.2. Орган, сключил концесионния договор:",
                    parts: [{ path: "Conceders/Conceder/ConcederName" }],
                },
                addressGrid(
                    "1.3. Адрес на органа, сключил концесионния договор:",
                    "Creator/ConcederAddress",
                ),
            ],
        },
        {
            heading: "Раздел II. Наименование на концесията:",
            blocks: [{ kind: "field", parts: [{ path: "Name" }] }],
        },
        {
            heading: "Раздел III. Основна информация за концесията:",
            blocks: [
                {
                    kind: "when",
                    condition: {
                        path: subjectPath,
                        equals: mineralWaterSubjects,
                    },
                    blocks: [
                        {
                            kind: "field",
                            label: "3.1. Предмет на концесията:",
                            parts: [{ path: subjectPath, format: "name" }],
                        },
                    ],
                    otherwise: [
                        {
                            kind: "heading",
                            label: "3.1. Предмет на концесията:",
                        },
                        {
                            kind: "list",
                            label: "Концесия за добив на подземни богатства:",
                            path: "Concession/CommonTerm",
                            parts: [
                                {
                                    path: ".",
                                    map: subsoilResourceByCommonTerm,
                                },
                            ],
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "3.2. Вид на концесията:",
                    parts: [
                        {
                            path: "Creator/Conceder/ConcederType",
                            format: "name",
                            map: concessionKindByConcederType,
                        },
                    ],
                },
                {
                    kind: "when",
                    condition: { path: `${placementPath}/Settelment` },
                    blocks: [placementList(true)],
                    otherwise: [placementList(false)],
                },
            ],
        },
        {
            heading:
                "Раздел IV. Описание на обстоятелствата, довели до необходимостта за изменение на концесионния договор:",
            blocks: [
                {
                    kind: "list",
                    path: "Corrections/Circumstances/string",
                    number: "#)",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел V. Информация за промените в концесионния договор:",
            blocks: [
                {
                    kind: "heading",
                    label: "Настоящите промени в концесионния договор са свързани с:",
                },
                change(
                    "5.1. Изменение на срока на концесията:",
                    differs("ExactTerm"),
                    [
                        compared("Досегашен срок:", [
                            { path: `${comparePath}/ExactTerm/OldValue` },
                            " месеца",
                        ]),
                        compared("Нов срок:", [
                            { path: `${comparePath}/ExactTerm/Value` },
                            " месеца",
                        ]),
                    ],
                ),
                {
                    kind: "field",
                    label: "5.2. Изменение на инвестиционната програма:",
                    parts: ["Не"],
                },
                change(
                    "5.3. Изменение относно концесионното възнаграждение/концесионното плащане:",
                    {
                        any: [
                            differs("MinimalPaymentAmount"),
                            differs("MinimalPaymentAmountDescription"),
                        ],
                    },
                    [
                        paymentLine("Досегашен размер:", "OldValue"),
                        paymentLine("Нов размер:", "Value"),
                    ],
                ),
                change(
                    "5.4. Промяна на концесионера:",
                    {
                        any: [
                            differs("ConcessionaireName"),
                            differs("ConcessionaireUniqueIdentifier"),
                        ],
                    },
                    [
                        concessionaireLine(
                            "Име/Наименование на досегашния концесионер:",
                            "OldValue",
                        ),
                        concessionaireLine(
                            "Име/Наименование на новия концесионер:",
                            "Value",
                        ),
                    ],
                ),
                change(
                    "5.5. Друго изменение на концесионния договор:",
                    {
                        path: "Corrections/OtherCorrections/string",
                        exists: true,
                    },
                    [
                        {
                            kind: "list",
                            path: "Corrections/OtherCorrections/string",
                            number: "#)",
                            parts: [{ path: "." }],
                        },
                    ],
                ),
            ],
        },
        {
            heading: "Раздел VI. Друга информация:",
            blocks: [{ kind: "field", parts: [] }],
        },
    ],
    notPrinted: [
        "Id",
        "Creator",
        "DocumentType",
        "Status",
        "Lot",
        "Type",
        "NewspaperSendDate",
        "ResolutionNumber",
        "ResolutionDate",
        "AnnouncementInfo",
        "Conceders/Conceder/Id",
        "Concessionaire",
        "FinantialInfo/InfoEu",
        "Concession/ConcessionSubject",
        "Concession/ShortDescription",
        "Concession/CommonTerm",
        "Concession/CpvCode/HasChildren",
        "Concession/ExactTerm",
        "Concession/ConcessionPayment/MinimalPayment/Payment",
        "Concession/Payments/AmountDescription",
        "Concession/MainExecutionPlaces/Placement/Settelment/Id",
        "Concession/MainExecutionPlaces/Placement/Municipality/Id",
        "Concession/MainExecutionPlaces/Placement/Province/Id",
        "Corrections/InitialResolutionNumber",
        "Corrections/InitialResolutionDate",
        "Corrections/IsFirstCorrection",
        "Corrections/HasReviewClause",
        "Corrections/PreviousCorrections",
        `${comparePath}/ExactTerm`,
        `${comparePath}/MinimalPaymentAmount`,
        `${comparePath}/MinimalPaymentAmountDescription`,
        `${comparePath}/PaymentAmountDescription`,
        `${comparePath}/ConcessionaireName`,
        `${comparePath}/ConcessionaireUniqueIdentifier`,
    ],
};
