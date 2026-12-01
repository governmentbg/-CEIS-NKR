import type {
    LegacyNoticeBlock,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const constructionSubject = "Концесия за строителство";
const useSubject = "Концесия за ползване";
const servicesSubject = "Концесия за услуги";
const notApplicable = "Не е приложимо";

const subjectPath = "Concession/ConcessionSubject";
const paymentPath = "Concession/ConcessionPayment";
const placementPath = "Concession/MainExecutionPlaces/Placement";
const operatorsPath =
    "Concessionaire/EconomicalOperatorData/EconomicalOperatorData";
const oldLotNumberPath = "Lot/RegNumber";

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

function notApplicableField(label?: string): LegacyNoticeBlock {
    return { kind: "field", label, parts: [], empty: notApplicable };
}

function onlyFor(
    subjects: readonly string[],
    label: string,
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: { path: subjectPath, equals: subjects },
        blocks,
        otherwise: [notApplicableField(label)],
    };
}

function exceptForUse(
    label: string,
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: { path: subjectPath, equals: [useSubject] },
        blocks: [notApplicableField(label)],
        otherwise: blocks,
    };
}

function exceptForOldLot(
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: { path: oldLotNumberPath },
        blocks: [notApplicableField()],
        otherwise: blocks,
    };
}

function payment(label: string, path: string): LegacyNoticeBlock {
    const applicable: LegacyNoticeBlock = {
        kind: "field",
        label,
        parts: [{ path: `${path}/IsApplicable`, format: "name" }],
    };

    return {
        kind: "when",
        condition: { path: `${path}/IsApplicable`, equals: ["Да"] },
        blocks: [
            applicable,
            {
                kind: "field",
                label: "Размер ({currency} без ДДС):",
                inline: true,
                parts: [
                    { path: `${path}/Amount`, format: "amount" },
                    " или ",
                    { path: `${path}/AmountDescription` },
                ],
            },
            {
                kind: "field",
                label: "Срок за плащане:",
                inline: true,
                parts: [
                    { path: `${path}/Term` },
                    " дни, считано от ",
                    { path: `${path}/TermDate`, format: "date" },
                    " г. или ",
                    { path: `${path}/TermDescription` },
                ],
            },
        ],
        otherwise: [applicable],
    };
}

function activities(empty?: string): LegacyNoticeBlock {
    return {
        kind: "list",
        label: "9.11. Стопански дейности, които има право да извършва концесионера:",
        path: "Concession/Activity/string",
        number: "#)",
        parts: [{ path: "." }],
        empty,
    };
}

const gracePeriod: LegacyNoticeBlock = {
    kind: "field",
    label: "9.12.3. Гратисен период, през който концесионерът се освобождава от концесионното възнаграждение:",
    parts: [{ path: `${paymentPath}/MaxPayment/IsApplicable`, format: "name" }],
};

export const awardNoticeLayout: LegacyNoticeLayout = {
    name: "award-notice",
    emptyText: "Няма въведени данни",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ВЪЗЛОЖЕНА КОНЦЕСИЯ"],
        ["за концесия под европейския праг"],
        ["по чл. 50, ал. 1, т. 4 от Закона за концесиите"],
    ],
    sections: [
        {
            heading:
                "Раздел I. Информация за концедента, наименование и адрес:",
            blocks: [
                {
                    kind: "field",
                    label: "1.1. Вид на концедента:",
                    parts: [
                        {
                            path: "Creator/Conceder/ConcederType",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "1.2. Наименование на концедента:",
                    parts: [{ path: "Creator/Conceder/ConcederName" }],
                },
                address("1.3. Адрес на концедента:", "Creator/ConcederAddress"),
            ],
        },
        {
            heading: "Раздел II. Наименование на концесията:",
            blocks: [{ kind: "field", parts: [{ path: "Name" }] }],
        },
        {
            heading: "Раздел III. Информация за първоначалното обявление:",
            blocks: [
                exceptForOldLot([
                    {
                        kind: "field",
                        label: "Обявлението за откриване на процедурата (първоначално обявление) е публикувано в Държавен вестник:",
                        parts: [
                            "№ ",
                            { path: "AnnouncementInfo/NewspaperNumber" },
                            "; Дата: ",
                            {
                                path: "AnnouncementInfo/NewspaperDate",
                                format: "date",
                            },
                            " г.",
                        ],
                    },
                ]),
            ],
        },
        {
            heading:
                "Раздел IV. Информация за промени в първоначалното обявление:",
            blocks: [
                exceptForOldLot([
                    {
                        kind: "list",
                        path: "AnnouncementInfo/AnouncementChangeses/AnouncementChange",
                        number: "#)",
                        parts: [
                            "Номер на публикуване ",
                            { path: "Number" },
                            "; Дата: ",
                            { path: "Date", format: "date" },
                            " г.",
                        ],
                        empty: "Не са извършвани промени",
                    },
                ]),
            ],
        },
        {
            heading:
                "Раздел V. Условия за влизане в сила на концесионния договор:",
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
            heading: "Раздел VI. Информация за концесионера:",
            blocks: [
                {
                    kind: "field",
                    label: "6.1. Име/Наименование:",
                    parts: [{ path: "Concessionaire/Name" }],
                },
                {
                    kind: "field",
                    label: "ЕИК (друга приложима информация за регистрация):",
                    parts: [{ path: "Concessionaire/UniqueIdentifier" }],
                },
                {
                    kind: "field",
                    label: "6.2. Форма на участие:",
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
                    "6.3. Адрес за кореспонденция, посочен в договора:",
                    "Concessionaire/ContactData",
                ),
                {
                    kind: "list",
                    label: "6.4. Лицата, които представляват концесионера според регистъра, в който е вписан, ако има такъв регистър:",
                    path: "Concessionaire/EconomicalOperatorRepresentatives/string",
                    number: "#)",
                    parts: [{ path: "." }],
                },
                {
                    kind: "list",
                    label: "6.5. Име/Наименование на посочените в заявлението подизпълнители:",
                    path: "Concessionaire/Subcontractors/string",
                    number: "#)",
                    parts: [{ path: "." }],
                    empty: "Не са посочени подизпълнители",
                },
            ],
        },
        {
            heading:
                "Раздел VII. Вид на процедурата за определяне на концесионер:",
            blocks: [
                { kind: "field", parts: [{ path: "Type", format: "name" }] },
            ],
        },
        {
            heading: "Раздел VIII. Критерии за възлагане:",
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
            heading: "Раздел IX. Основна информация за концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "9.1. Предмет на концесията:",
                    parts: [{ path: subjectPath, format: "name" }],
                },
                {
                    kind: "field",
                    label: "9.2. Кратко описание на предмета на концесията:",
                    parts: [{ path: "Concession/ShortDescription" }],
                },
                onlyFor(
                    [constructionSubject, servicesSubject],
                    "9.3. Основен CPV код:",
                    [
                        {
                            kind: "field",
                            label: "9.3. Основен CPV код:",
                            parts: [
                                { path: "Concession/CpvCode", format: "name" },
                            ],
                        },
                    ],
                ),
                onlyFor(
                    [constructionSubject, servicesSubject],
                    "9.4. Допълнителни CPV кодове:",
                    [
                        {
                            kind: "list",
                            label: "9.4. Допълнителни CPV кодове:",
                            path: "Concession/AdditionalCpvCodes/Cpv",
                            parts: [{ path: ".", format: "name" }],
                        },
                    ],
                ),
                {
                    kind: "when",
                    condition: { path: `${placementPath}/Settelment/Name` },
                    blocks: [
                        {
                            kind: "list",
                            label: "9.5. Основно място на изпълнение на концесията:",
                            path: placementPath,
                            parts: placement(true),
                        },
                    ],
                    otherwise: [
                        {
                            kind: "list",
                            label: "9.5. Основно място на изпълнение на концесията:",
                            path: placementPath,
                            parts: placement(false),
                        },
                    ],
                },
                onlyFor(
                    [constructionSubject, servicesSubject],
                    "9.6. Стойност на концесията – само за концесия за строителство и концесия за услуги:",
                    [
                        {
                            kind: "heading",
                            label: "9.6. Стойност на концесията – само за концесия за строителство и концесия за услуги:",
                        },
                        {
                            kind: "field",
                            label: "9.6.1. Прогнозна стойност ({currency} без ДДС):",
                            parts: [
                                {
                                    path: "Concession/ConcessionPrice/EstimatedValue",
                                    format: "amount",
                                },
                            ],
                        },
                        {
                            kind: "field",
                            label: "9.6.2. Стойност на концесията ({currency} без ДДС):",
                            parts: [
                                {
                                    path: "Concession/ConcessionPrice/ConcessionValue",
                                    format: "amount",
                                },
                            ],
                        },
                    ],
                ),
                { kind: "heading", label: "9.7. Срок на концесията:" },
                {
                    kind: "field",
                    label: "9.7.1. Конкретен срок на концесията, без допустимите удължавания (месецa):",
                    parts: [{ path: "Concession/ExactTerm" }, " месеца"],
                },
                {
                    kind: "field",
                    label: "9.7.2. Общ срок на всички допустими удължавания на срока на концесията (месецa):",
                    parts: [{ path: "Concession/CommonTerm" }, " месеца"],
                },
                onlyFor(
                    [constructionSubject],
                    "9.8. Информация за строителството, включено в предмета на концесията при концесия за строителство:",
                    [
                        {
                            kind: "heading",
                            label: "9.8. Информация за строителството, включено в предмета на концесията при концесия за строителство:",
                        },
                        {
                            kind: "list",
                            label: "9.8.1. Вид на строителството:",
                            path: "Concession/ConstructionType/Nomenclature",
                            parts: [{ path: ".", format: "name" }],
                        },
                        {
                            kind: "field",
                            label: "9.8.2. Обем на строителството:",
                            parts: [{ path: "Concession/ConstructionArea" }],
                        },
                    ],
                ),
                onlyFor(
                    [constructionSubject, servicesSubject],
                    "9.9. Информация за основните услуги, включени в предмета на концесията – при концесия за строителство и при концесия за услуги:",
                    [
                        {
                            kind: "list",
                            label: "9.9. Информация за основните услуги, включени в предмета на концесията – при концесия за строителство и при концесия за услуги:",
                            path: "Concession/Services/Service",
                            number: "#)",
                            parts: [
                                "Услуга: ",
                                { path: "ServiceName" },
                                "; CPV код: ",
                                { path: "CpvCode", format: "name" },
                                "; Цена ({currency} без ДДС): ",
                                { path: "Price", format: "amount" },
                            ],
                        },
                    ],
                ),
                onlyFor(
                    [servicesSubject],
                    "9.10. Предвидено възлагане на изпълнение на строителни и монтажни работи за извършване на текущи ремонти и за поддържане на съществуващ строеж в експлоатационна годност (строителство по чл. 7, ал. 2, т. 3 от Закона за концесиите) при концесия за услуги:",
                    [
                        {
                            kind: "field",
                            label: "9.10. Предвидено възлагане на изпълнение на строителни и монтажни работи за извършване на текущи ремонти и за поддържане на съществуващ строеж в експлоатационна годност (строителство по чл. 7, ал. 2, т. 3 от Закона за концесиите) при концесия за услуги:",
                            parts: [
                                {
                                    path: "Concession/InvestmentProgramSize",
                                    map: { "1": "Да", "-1": "Не" },
                                },
                            ],
                        },
                    ],
                ),
                {
                    kind: "when",
                    condition: { path: subjectPath, equals: [useSubject] },
                    blocks: [activities()],
                    otherwise: [activities(notApplicable)],
                },
                { kind: "heading", label: "9.12. Концесионно възнаграждение:" },
                payment(
                    "9.12.1. Еднократно концесионно възнаграждение:",
                    `${paymentPath}/SinglePayment/Payment`,
                ),
                payment(
                    "9.12.2. Дължимо концесионно възнаграждение съгласно сключения концесионен договор:",
                    `${paymentPath}/MinimalPayment/Payment`,
                ),
                {
                    kind: "when",
                    condition: {
                        path: `${paymentPath}/MaxPayment/IsApplicable`,
                        equals: ["Да"],
                    },
                    blocks: [
                        gracePeriod,
                        {
                            kind: "field",
                            label: "Срок на гратисния период:",
                            inline: true,
                            parts: [
                                { path: `${paymentPath}/MaxPayment/Term` },
                                " месеца",
                            ],
                        },
                    ],
                    otherwise: [gracePeriod],
                },
                exceptForUse("9.13. Концесионни плащания от концедента:", [
                    payment(
                        "9.13. Концесионни плащания от концедента:",
                        "Concession/Payments",
                    ),
                ]),
            ],
        },
        {
            heading:
                "Раздел X. Информация дали концесията е свързана с проект и/или програма, финансирана със средства на Европейския съюз:",
            blocks: [
                {
                    kind: "field",
                    parts: [{ path: "FinantialInfo/InfoEu", format: "name" }],
                },
            ],
        },
        {
            heading: "Раздел XI. Друга информация:",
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
        "AnnouncementInfo/LotData",
        "AnnouncementInfo/NewspaperDate",
        "Concessionaire/ContactData/Province",
        "Concessionaire/ContactData/Municipality",
        "Concession/ConcessionSubject/Id",
        "Concession/MainExecutionPlaces/Placement/Settelment/Id",
        "Concession/CpvCode/HasChildren",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/Services/Service/Id",
        "Concession/Services/Service/CpvCode/HasChildren",
    ],
};
