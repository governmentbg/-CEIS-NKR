import type {
    LegacyNoticeBlock,
    LegacyNoticeLayout,
} from "../legacy-notice-layout";

const paymentPath = "Concession/ConcessionPayment";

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

function payment(
    label: string,
    path: string,
    conditionsPath?: string,
): LegacyNoticeBlock[] {
    const blocks: LegacyNoticeBlock[] = [
        {
            kind: "field",
            label,
            parts: [{ path: `${path}/IsApplicable`, format: "name" }],
        },
        {
            kind: "field",
            label: "Размер({currency}):",
            inline: true,
            parts: [
                { path: `${path}/Amount`, format: "amount" },
                " , или ",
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
    ];

    if (conditionsPath === undefined) {
        return blocks;
    }

    return [
        ...blocks,
        {
            kind: "field",
            label: "Условия за плащане:",
            inline: true,
            parts: [{ path: conditionsPath }],
        },
    ];
}

export const earlyAwardNoticeLayout: LegacyNoticeLayout = {
    name: "early-award-notice",
    emptyText: "Няма въведени данни.",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ВЪЗЛОЖЕНА КОНЦЕСИЯ"],
        [
            "за концесия без трансграничен интерес по чл. 50, ал. 1, т. 3 от Закона за концесиите",
        ],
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
                {
                    kind: "heading",
                    label: "3.1. Обявлението за откриване на процедурата (първоначално обявление) е публикувано в Държавен вестник:",
                },
                {
                    kind: "field",
                    label: "№",
                    inline: true,
                    parts: [{ path: "AnnouncementInfo/NewspaperNumber" }],
                },
                {
                    kind: "field",
                    label: "Дата:",
                    inline: true,
                    parts: [
                        {
                            path: "AnnouncementInfo/NewspaperDate",
                            format: "date",
                        },
                        " г.",
                    ],
                },
                {
                    kind: "field",
                    label: "3.2. Данни за партидата на процедурата в Националния концесионен регистър",
                    parts: [{ path: "AnnouncementInfo/LotData" }],
                },
            ],
        },
        {
            heading:
                "Раздел IV. Информация за промени в първоначалното обявление:",
            blocks: [
                {
                    kind: "list",
                    path: "AnnouncementInfo/AnouncementChangeses/AnouncementChange",
                    number: "4.#.",
                    parts: [
                        "Номер на публикуване ",
                        { path: "Number" },
                        ", Дата: ",
                        { path: "Date", format: "date" },
                        " г.",
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел V. Условия за влизане в сила на концесионния договор:",
            blocks: [
                {
                    kind: "list",
                    path: "AnnouncementInfo/ContractConditions/string",
                    number: "5.#.",
                    parts: [{ path: "." }],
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
                            map: { Single: "Самостоятелно" },
                        },
                    ],
                },
                address(
                    "6.3. Адрес за кореспонденция, посочен в договора:",
                    "Concessionaire/ContactData",
                ),
                {
                    kind: "list",
                    label: "6.4. Лицата, които представляват икономическия оператор според регистъра, в който е вписан, ако има такъв регистър:",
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
                },
            ],
        },
        {
            heading: "Раздел VII. Вид процедура:",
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
                    parts: [
                        {
                            path: "Concession/ConcessionSubject",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "9.2. Кратко описание на предмета на концесията",
                    parts: [{ path: "Concession/ShortDescription" }],
                },
                {
                    kind: "field",
                    label: "9.3. Основен CPV код",
                    parts: [{ path: "Concession/CpvCode", format: "name" }],
                },
                {
                    kind: "list",
                    label: "9.4. Допълнителни CPV кодове",
                    path: "Concession/AdditionalCpvCodes/Cpv",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "list",
                    label: "9.5. Основно място на изпълнение на концесията:",
                    path: "Concession/MainExecutionPlaces/Placement",
                    parts: [
                        "Област: ",
                        { path: "Province", format: "name" },
                        ", Община: ",
                        { path: "Municipality", format: "name" },
                        ", Населено място:: ",
                        { path: "Settelment", format: "name" },
                        ", код по NUTS:: ",
                        { path: "NutsCode", format: "codeName" },
                    ],
                },
                { kind: "heading", label: "9.6. Стойност на концесията:" },
                {
                    kind: "field",
                    label: "9.6.1. Прогнозна стойност ({currency}):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/EstimatedValue",
                            format: "amount",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "9.6.2. Стойност на концесията ({currency}):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/ConcessionValue",
                            format: "amount",
                        },
                    ],
                },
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
                {
                    kind: "heading",
                    label: "9.8. Информация за строителството, включено в предмета на концесията:",
                },
                {
                    kind: "list",
                    label: "9.8.1. Вид на строителството:",
                    path: "Concession/ConstructionType/Nomenclature",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "field",
                    label: "9.8.2. Основен CPV код",
                    parts: [
                        {
                            path: "Concession/ConstructionCpvCode",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "list",
                    label: "9.8.3. Допълнителни CPV кодове",
                    path: "Concession/ConstructionAdditionalCpvCodes/Cpv",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "field",
                    label: "9.8.4. Обем на строителството:",
                    parts: [{ path: "Concession/ConstructionArea" }],
                },
                {
                    kind: "list",
                    label: "9.9. Информация за основните услуги, включени в предмета на концесията:",
                    path: "Concession/Services/Service",
                    number: "#)",
                    parts: [
                        "Услуга: ",
                        { path: "ServiceName" },
                        "; CPV код: ",
                        { path: "CpvCode", format: "name" },
                        "; Прогнозна цена ({currency} без ДДС): ",
                        { path: "Price", format: "amount" },
                    ],
                },
                {
                    kind: "heading",
                    label: "9.10. Информация за концесия за ползване:",
                },
                {
                    kind: "list",
                    label: "9.10.1. Стопански дейности с обекта на концесията:",
                    path: "Concession/Activity/string",
                    number: "#)",
                    parts: [{ path: "." }],
                },
                {
                    kind: "field",
                    label: "9.10.2. Размер на инвестиционната програма ({currency} без ДДС):",
                    parts: [
                        {
                            path: "Concession/InvestmentProgramSize",
                            format: "amount",
                        },
                    ],
                },
                {
                    kind: "heading",
                    label: "9.11. Концесионно възнаграждение:",
                },
                ...payment(
                    "9.11.1. Еднократно концесионно възнаграждение, дължимо към датата на влизане в сила на концесионния договор:",
                    `${paymentPath}/SinglePayment/Payment`,
                    `${paymentPath}/SinglePayment/PaymentConditions`,
                ),
                ...payment(
                    "9.11.2. Минимално годишно концесионно възнаграждение:",
                    `${paymentPath}/MinimalPayment/Payment`,
                    `${paymentPath}/MinimalPayment/PaymentConditions`,
                ),
                {
                    kind: "field",
                    label: "9.11.3. Максимален гратисен период, през който концесионерът се освобождава от концесионното възнаграждение:",
                    parts: [
                        {
                            path: `${paymentPath}/MaxPayment/IsApplicable`,
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "Срок на гратисния период:",
                    inline: true,
                    parts: [
                        { path: `${paymentPath}/MaxPayment/Term` },
                        " месеца",
                    ],
                },
                {
                    kind: "field",
                    label: "Условия на гратисния период:",
                    inline: true,
                    parts: [{ path: `${paymentPath}/MaxPayment/Conditions` }],
                },
                ...payment(
                    "9.12. Концесионни плащания:",
                    "Concession/Payments",
                ),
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
                {
                    kind: "field",
                    label: "Информация за проекта:",
                    parts: [],
                },
            ],
        },
        {
            heading: "Раздел XI. Друга информация:",
            blocks: [{ kind: "field", parts: [{ path: "AdditionalInfo" }] }],
        },
        {
            heading: 'Дата на изпращане към "Държавен вестник":',
            blocks: [
                {
                    kind: "field",
                    parts: [
                        { path: "NewspaperSendDate", format: "date" },
                        " г.",
                    ],
                },
            ],
        },
    ],
    notPrinted: [
        "Id",
        "Creator",
        "DocumentType",
        "Status",
        "Lot",
        "Conceders",
        "ResolutionNumber",
        "ResolutionDate",
        "Concessionaire/ContactData/Province",
        "Concessionaire/ContactData/Municipality",
        "Concession/ConcessionSubject/Id",
        "Concession/CpvCode/HasChildren",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/ConstructionCpvCode/HasChildren",
        "Concession/ConstructionAdditionalCpvCodes/Cpv/HasChildren",
        "Concession/Services/Service/Id",
        "Concession/Services/Service/CpvCode/HasChildren",
    ],
};
