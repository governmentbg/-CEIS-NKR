import type {
    LegacyNoticeBlock,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const paymentPath = "Concession/ConcessionPayment";
const placementPath = "Concession/MainExecutionPlaces/Placement";
const operatorsPath =
    "Concessionaire/EconomicalOperatorData/EconomicalOperatorData";
const beachDataPath = "Concession/ConstructionArea";
const servicePath = "Concession/Services/Service";

function address(label: string, path: string): LegacyNoticeBlock {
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

function placement(withSettlement: boolean): LegacyNoticePart[] {
    const settlement: LegacyNoticePart[] = withSettlement
        ? [", Населено място: ", { path: "Settelment", format: "name" }]
        : [];

    return [
        "Област: ",
        { path: "Province", format: "name" },
        ", Община: ",
        { path: "Municipality", format: "name" },
        ...settlement,
        ", код по NUTS: ",
        { path: "NutsCode", format: "codeName" },
    ];
}

function servicePrice(label: string, serviceName: string): LegacyNoticeBlock {
    const empty: LegacyNoticeBlock = { kind: "field", label, parts: [] };

    return {
        kind: "when",
        condition: {
            path: `${servicePath}/ServiceName`,
            equals: [serviceName],
        },
        blocks: [
            {
                kind: "repeat",
                path: servicePath,
                blocks: [
                    {
                        kind: "when",
                        condition: {
                            path: "ServiceName",
                            equals: [serviceName],
                        },
                        blocks: [
                            {
                                kind: "field",
                                label,
                                parts: [{ path: "Price", format: "amount" }],
                            },
                        ],
                    },
                ],
            },
        ],
        otherwise: [empty],
    };
}

export const beachAwardNoticeLayout: LegacyNoticeLayout = {
    name: "beach-award-notice",
    emptyText: "Няма въведени данни",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ВЪЗЛОЖЕНА КОНЦЕСИЯ"],
        [
            "по чл. 8р, ал. 2 от Закона за устройство на Черноморското крайбрежие",
        ],
    ],
    sections: [
        {
            heading:
                "Раздел I. Информация за концедента и за органа, сключил концесионния договор:",
            blocks: [
                {
                    kind: "field",
                    label: "1.1. Концедент:",
                    parts: [
                        {
                            path: "Concession/ConcessionSubject/Name",
                            map: {
                                "Концесия за морски плаж": "Министерски съвет",
                            },
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "1.2. Орган, сключил концесионния договор:",
                    parts: [{ path: "Creator/Conceder/ConcederName" }],
                },
                address(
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
            heading:
                "Раздел III. Информация за решението на Министерския съвет за откриване на процедурата за определяне на концесионер:",
            blocks: [
                {
                    kind: "when",
                    condition: { path: "Lot/RegNumber" },
                    blocks: [
                        {
                            kind: "field",
                            parts: [],
                            empty: "Не е приложимо",
                        },
                    ],
                    otherwise: [
                        {
                            kind: "field",
                            label: "3.1. Номер на решението:",
                            inline: true,
                            parts: [
                                { path: "ResolutionNumber" },
                                "; Дата: ",
                                { path: "ResolutionDate", format: "date" },
                                " г.",
                            ],
                        },
                        {
                            kind: "field",
                            label: "3.2. Решението е публикувано в Държавен вестник: №",
                            inline: true,
                            parts: [
                                { path: "AnnouncementInfo/NewspaperNumber" },
                                "; Дата: ",
                                {
                                    path: "AnnouncementInfo/NewspaperDate",
                                    format: "date",
                                },
                                " г.",
                            ],
                        },
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел IV. Условия за влизане в сила на концесионния договор:",
            blocks: [
                {
                    kind: "list",
                    path: "AnnouncementInfo/ContractConditions/string",
                    number: "#)",
                    parts: [{ path: "." }],
                    empty: "Не са предвидени",
                },
            ],
        },
        {
            heading: "Раздел V. Информация за концесионера:",
            blocks: [
                {
                    kind: "field",
                    label: "5.1. Име/Наименование:",
                    parts: [{ path: "Concessionaire/Name" }],
                },
                {
                    kind: "field",
                    label: "ЕИК (друга приложима информация за регистрация):",
                    parts: [{ path: "Concessionaire/UniqueIdentifier" }],
                },
                {
                    kind: "field",
                    label: "5.2. Форма на участие:",
                    parts: [
                        {
                            path: "Concessionaire/Type",
                            map: {
                                Single: "Самостоятелно",
                                EconomicalOperators:
                                    "Група икономически оператори, в това число:",
                            },
                        },
                    ],
                },
                {
                    kind: "when",
                    condition: { path: operatorsPath },
                    blocks: [
                        {
                            kind: "list",
                            path: operatorsPath,
                            number: "#)",
                            parts: [
                                "Име/Наименование: ",
                                { path: "Name" },
                                "; ЕИК: ",
                                { path: "UniqueIdentifier" },
                            ],
                        },
                    ],
                },
                address(
                    "5.3. Адрес за кореспонденция, посочен в договора:",
                    "Concessionaire/ContactData",
                ),
                {
                    kind: "list",
                    label: "5.4. Лицата, които представляват концесионера според регистъра, в който е вписан, ако има такъв регистър:",
                    path: "Concessionaire/EconomicalOperatorRepresentatives/string",
                    number: "#)",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading: "Раздел VI. Критерии за оценка:",
            blocks: [
                {
                    kind: "list",
                    path: "Criteria/string",
                    number: "#)",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading: "Раздел VII. Основна информация за концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "7.1. Обект на концесията:",
                    parts: [{ path: "Concession/ShortDescription" }],
                },
                {
                    kind: "heading",
                    label: "7.2. Данни за обекта на концесията:",
                },
                {
                    kind: "field",
                    label: "7.2.1. Идентификатор:",
                    parts: [{ path: beachDataPath, field: 0 }],
                },
                {
                    kind: "field",
                    label: "7.2.2. Площ на морския плаж:",
                    parts: [{ path: beachDataPath, field: 1 }, " кв.м."],
                },
                {
                    kind: "field",
                    label: "7.2.3. Активна плажна площ:",
                    parts: [{ path: beachDataPath, field: 2 }, " кв.м."],
                },
                {
                    kind: "field",
                    label: "7.2.4. Пясъчни дюни, включени в площта на морския плаж:",
                    parts: [
                        {
                            path: beachDataPath,
                            field: 3,
                            map: { "0": "Не", "1": "Да" },
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "7.2.5. Принадлежности:",
                    parts: [
                        {
                            path: `${paymentPath}/MaxPayment/IsApplicable`,
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "when",
                    condition: { path: `${placementPath}/Settelment/Name` },
                    blocks: [
                        {
                            kind: "list",
                            label: "7.3. Местонахождение на обекта на концесията:",
                            path: placementPath,
                            parts: placement(true),
                        },
                    ],
                    otherwise: [
                        {
                            kind: "list",
                            label: "7.3. Местонахождение на обекта на концесията:",
                            path: placementPath,
                            parts: placement(false),
                        },
                    ],
                },
                { kind: "heading", label: "7.4. Стойност на концесията:" },
                {
                    kind: "field",
                    label: "7.4.1. Прогнозна стойност ({currency} без ДДС):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/EstimatedValue",
                            format: "amount",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "7.4.2. Стойност на концесията ({currency} без ДДС):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/ConcessionValue",
                            format: "amount",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "7.5. Конкретен срок на концесията:",
                    parts: [{ path: "Concession/ExactTerm" }, " месеца"],
                },
                {
                    kind: "heading",
                    label: "7.6. Концесионно възнаграждение:",
                },
                {
                    kind: "field",
                    label: "7.6.1. Размер роялти (на 100):",
                    parts: [
                        {
                            path: `${paymentPath}/SinglePayment/Payment/Amount`,
                        },
                        " %",
                    ],
                },
                {
                    kind: "field",
                    label: "7.6.2. Размер на годишното концесионно възнаграждение съгласно сключения концесионен договор ({currency} без ДДС):",
                    parts: [
                        {
                            path: `${paymentPath}/MinimalPayment/Payment/Amount`,
                            format: "amount",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "7.7. Размер на инвестициите за срока на концесията ({currency} с ДДС):",
                    parts: [
                        {
                            path: "Concession/InvestmentProgramSize",
                            format: "amount",
                        },
                    ],
                },
                servicePrice("7.8. Цена за чадър ({currency} с ДДС):", "Чадър"),
                servicePrice(
                    "7.9. Цена за шезлонг ({currency} с ДДС):",
                    "Шезлонг",
                ),
                {
                    kind: "list",
                    label: "7.10. Посочени в офертата дейности, които ще се изпълняват от подизпълнители:",
                    path: "Concession/Activity/string",
                    number: "#)",
                    parts: [{ path: "." }],
                    empty: "В офертата не е посочено, че ще се ползват подизпълнители",
                },
            ],
        },
        {
            heading: "Раздел VIII. Друга информация:",
            blocks: [{ kind: "field", parts: [{ path: "AdditionalInfo" }] }],
        },
    ],
    notPrinted: [
        "Id",
        "Creator",
        "DocumentType",
        "Status",
        "Lot",
        "Conceders",
        "NewspaperSendDate",
        "ResolutionNumber",
        "ResolutionDate",
        "Type",
        "FinantialInfo",
        "AnnouncementInfo/NewspaperDate",
        "Concessionaire/ContactData/Province",
        "Concessionaire/ContactData/Municipality",
        "Concession/ConcessionSubject/Id",
        "Concession/MainExecutionPlaces/Placement/Settelment/Id",
        "Concession/CpvCode/HasChildren",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/CommonTerm",
        "Concession/Payments",
        "Concession/ConcessionPayment/SinglePayment/Payment/IsApplicable",
        "Concession/ConcessionPayment/SinglePayment/Payment/AmountDescription",
        "Concession/ConcessionPayment/MinimalPayment/Payment/IsApplicable",
        "Concession/ConcessionPayment/MinimalPayment/Payment/AmountDescription",
        "Concession/Services/Service/Id",
        "Concession/Services/Service/ServiceName",
    ],
};
