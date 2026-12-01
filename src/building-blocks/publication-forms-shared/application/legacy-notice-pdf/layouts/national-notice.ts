import type {
    LegacyNoticeBlock,
    LegacyNoticeCell,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const webAddressLabel = "Интернет страница:";

function addressCells(base: string): LegacyNoticeCell[] {
    return [
        {
            label: "Град/село:",
            parts: [{ path: `${base}/Settelment`, format: "name" }],
        },
        {
            label: "код по NUTS:",
            parts: [{ path: `${base}/Nuts`, format: "codeName" }],
        },
        { label: "Пощенски код:", parts: [{ path: `${base}/PostCode` }] },
        { label: "Улица/номер:", parts: [{ path: `${base}/Description` }] },
        { label: "Електронна поща:", parts: [{ path: `${base}/Email` }] },
        { label: webAddressLabel, parts: [{ path: `${base}/WebAddress` }] },
        { label: "Телефон:", parts: [{ path: `${base}/Phone` }] },
        { label: "Факс:", parts: [{ path: `${base}/Fax` }] },
    ];
}

function placementParts(): LegacyNoticePart[] {
    return [
        "Област: ",
        { path: "Province", format: "name" },
        ", Община: ",
        { path: "Municipality", format: "name" },
        ", Населено място:: ",
        { path: "Settelment", format: "name" },
        ", код по NUTS:: ",
        { path: "NutsCode", format: "codeName" },
    ];
}

function optionsWithEmail(label: string, base: string): LegacyNoticeBlock {
    const options: LegacyNoticeBlock = {
        kind: "list",
        label,
        path: `${base}/ComunicationOptions/Nomenclature`,
        parts: [{ path: ".", format: "name" }],
    };

    return {
        kind: "when",
        condition: { path: `${base}/Email` },
        blocks: [
            {
                kind: "when",
                condition: { path: `${base}/ComunicationOptions/Nomenclature` },
                blocks: [
                    options,
                    { kind: "field", parts: [{ path: `${base}/Email` }] },
                ],
                otherwise: [
                    {
                        kind: "field",
                        label,
                        parts: [{ path: `${base}/Email` }],
                    },
                ],
            },
        ],
        otherwise: [options],
    };
}

function paymentBlocks(
    base: string,
    number: string,
    conditionsLabel: string,
): LegacyNoticeBlock[] {
    const term = (dateSuffix: string): LegacyNoticePart[] => [
        { path: `${base}/Payment/Term` },
        " дни, считано от ",
        { path: `${base}/Payment/TermDate`, format: "date" },
        `${dateSuffix}или `,
        { path: `${base}/Payment/TermDescription` },
    ];

    return [
        {
            kind: "field",
            label: `${number}.1. Размер({currency}):`,
            inline: true,
            parts: [
                { path: `${base}/Payment/Amount`, format: "amount" },
                ", или ",
                { path: `${base}/Payment/AmountDescription` },
            ],
        },
        {
            kind: "when",
            condition: { path: `${base}/Payment/TermDate` },
            blocks: [
                {
                    kind: "field",
                    label: `${number}.2. Срок за плащане:`,
                    inline: true,
                    parts: term(" г. "),
                },
            ],
            otherwise: [
                {
                    kind: "field",
                    label: `${number}.2. Срок за плащане:`,
                    inline: true,
                    parts: term(" "),
                },
            ],
        },
        {
            kind: "field",
            label: conditionsLabel,
            inline: true,
            parts: [{ path: `${base}/PaymentConditions` }],
        },
    ];
}

function requirementTable(
    label: string,
    path: string,
    number: string,
): LegacyNoticeBlock {
    return {
        kind: "table",
        label,
        path: `${path}/Requirement`,
        number,
        numberHeader: "",
        columns: [
            {
                header: "Минимално ниво за изпълнение на изискванията",
                parts: [{ path: "MinLevel" }],
            },
            {
                header: "Документи за доказване на изискваното минимално ниво",
                parts: [{ path: "ProofDocs" }],
            },
        ],
    };
}

function termBlocks(path: string, number: string): LegacyNoticeBlock[] {
    return [
        {
            kind: "field",
            label: `${number}.1. Дата:`,
            inline: true,
            parts: [{ path: `${path}/TermDate`, format: "date" }, " г."],
        },
        {
            kind: "field",
            label: `${number}.2. Час:`,
            inline: true,
            parts: [{ path: `${path}/TermTime`, format: "time" }, " ч."],
        },
        {
            kind: "field",
            label: `${number}.3. Място (адрес):`,
            inline: true,
            parts: [{ path: `${path}/TermPlace` }],
        },
    ];
}

const subTypePath = "ConcessionSubject/ConcessionSubjectSubType/Nomenclature";

export const nationalNoticeLayout: LegacyNoticeLayout = {
    name: "national-notice",
    emptyText: "Няма въведени данни.",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ОТКРИВАНЕ НА ПРОЦЕДУРА ЗА ВЪЗЛАГАНЕ НА КОНЦЕСИЯ"],
        ["(НАЦИОНАЛНО ОБЯВЛЕНИЕ)"],
        [
            "за концесия без трансграничен интерес по чл. 50, ал. 1, т. 1, чл. 72, ал. 2, т. 3 от Закона за концесиите и Приложение № 8 към чл. 75, ал. 2 от Закона за концесиите",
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
                {
                    kind: "grid",
                    label: "1.3. Адрес на концедента:",
                    cells: addressCells("Creator/ConcederAddress"),
                },
                {
                    kind: "heading",
                    label: "1.4. Служба, от която може да се получи допълнителна информация:",
                },
                {
                    kind: "field",
                    label: "Наименование:",
                    inline: true,
                    parts: [{ path: "Creator/ServiceOffice/Name" }],
                },
                {
                    kind: "grid",
                    cells: addressCells("Creator/ServiceOffice/Address"),
                },
                optionsWithEmail(
                    "1.5. Средства за комуникация. Обменът на информация от концедента и комисията за провеждане на процедурата за определяне на концесионер с икономическите оператори при провеждането на процедурата се осъществява чрез:",
                    "CommunicationTypes",
                ),
                {
                    kind: "field",
                    label: "1.6. Изисквания и условия, свързани с използването на електронни средства за комуникация:",
                    parts: [{ path: "CommunicationRequirements" }],
                },
            ],
        },
        {
            heading: "Раздел II. Документация за концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "2.1. Документацията за концесията е достъпна чрез неограничен и пълен пряк безплатен достъп на интернет адрес: http//www.nkr.government.bg:",
                    parts: [
                        {
                            path: "DocumentationAccess/AvailableInNkr",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "2.2. Документацията за концесията е достъпна чрез неограничен и пълен пряк безплатен достъп и на интернет адрес:",
                    parts: [
                        { path: "DocumentationAccess/AvailableWebAddress" },
                    ],
                },
                {
                    kind: "list",
                    label: "2.3. Достъпът до част от документацията за концесията е ограничен поради наличие на",
                    path: "DocumentationAccess/ClassifiedInfo/Nomenclature",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "field",
                    label: "2.4. Достъп до заличената част от документацията за концесията може да се получи на адрес",
                    parts: [
                        { path: "DocumentationAccess/ClassifiedInfoAccsess" },
                    ],
                },
                {
                    kind: "field",
                    label: "2.5. Достъп до заличената част от документацията за концесията може да се получи по следния начин",
                    parts: [{ path: "DocumentationAccess/ClassifiedInfoNote" }],
                },
            ],
        },
        {
            heading: "Раздел III. Наименование на концесията:",
            blocks: [{ kind: "field", parts: [{ path: "ConcessionName" }] }],
        },
        {
            heading: "Раздел IV. Предмет и обект на концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "4.1. Предмет на концесията",
                    parts: [
                        {
                            path: "ConcessionSubject/ConcessionSubjectType",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "when",
                    condition: {
                        path: "ConcessionSubject/ConcessionSubjectType",
                        equals: ["Концесия за строителство"],
                    },
                    blocks: [
                        {
                            kind: "list",
                            label: "Концесията включва:",
                            path: subTypePath,
                            parts: [{ path: ".", format: "name" }],
                        },
                    ],
                    otherwise: [
                        {
                            kind: "list",
                            label: "Концесията включва възлагане на строителство по чл.7, ал.2, т.3 от Закона за концесиите:",
                            path: subTypePath,
                            parts: [{ path: ".", format: "name" }],
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "4.1.1. Концесия за социални или други специфични услуги по приложение № 3 от Закона за концесиите",
                    parts: [
                        {
                            path: "ConcessionSubject/IsSocialConcession",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "4.1.2. Запазена концесия",
                    parts: [
                        {
                            path: "ConcessionSubject/IsReservedConcession",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "4.1.3. Концесия с класифицирана информация",
                    parts: [
                        {
                            path: "ConcessionSubject/IsClassifiedConcession",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "4.2. Кратко описание на предмета на концесията",
                    parts: [{ path: "ConcessionSubject/ShortDescription" }],
                },
                {
                    kind: "field",
                    label: "4.3. Основен CPV Код",
                    parts: [
                        { path: "ConcessionSubject/CpvCode", format: "name" },
                    ],
                },
                {
                    kind: "list",
                    label: "4.4. Допълнителен CPV Код",
                    path: "ConcessionSubject/AdditionalCpvCodes/Cpv",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "list",
                    label: "4.5. Основно място на изпълнение на концесията:",
                    path: "ConcessionSubject/MainExecutionPlaces/Placement",
                    parts: placementParts(),
                },
                { kind: "heading", label: "4.6. Обект на концесията" },
                {
                    kind: "list",
                    label: "4.6.1. Местонахождение:",
                    path: "ConcessionObject/Placements/Placement",
                    parts: placementParts(),
                },
                {
                    kind: "field",
                    label: "Други данни:",
                    parts: [{ path: "ConcessionObject/OtherPlacement" }],
                },
                {
                    kind: "field",
                    label: "4.6.2. Описание:",
                    parts: [{ path: "ConcessionObject/Description" }],
                },
                {
                    kind: "field",
                    label: "4.6.3. Концесионна територия:",
                    parts: [
                        {
                            path: "ConcessionObject/ConcessionTerritory",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "Описание на концесионната територия:",
                    parts: [
                        {
                            path: "ConcessionObject/ConcessionTerritoryDescription",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "4.6.4. Принадлежности:",
                    parts: [
                        {
                            path: "ConcessionObject/Accessories",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "Описание на принадлежностите:",
                    parts: [
                        { path: "ConcessionObject/AccessoriesDescription" },
                    ],
                },
            ],
        },
        {
            heading: "Раздел V. Прогнозна стойност на концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "5.1. Прогнозна стойност({currency}):",
                    parts: [{ path: "EstimatedPrice", format: "amount" }],
                },
            ],
        },
        {
            heading: "Раздел VI. Срок на концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "6.1. Максимален срок на концесията, без допустимите удължавания (в месеци):",
                    parts: [{ path: "ConcessionTerm/MaximumTerm" }, " месеца"],
                },
                {
                    kind: "field",
                    label: "6.2. Прогнозен общ срок на всички допустими удължавания на срока на концесията (в месеци):",
                    parts: [
                        { path: "ConcessionTerm/TotalExtensionTerm" },
                        " месеца",
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел VII. Начална и крайна дата на концесията (прогнозни):",
            blocks: [
                {
                    kind: "field",
                    label: "7.1. Начална дата:",
                    parts: [
                        {
                            path: "ConcessionTerm/EstimateStartDate",
                            format: "date",
                        },
                        " г.",
                    ],
                },
                {
                    kind: "field",
                    label: "7.2. Крайна дата:",
                    parts: [
                        {
                            path: "ConcessionTerm/EstimateEndDate",
                            format: "date",
                        },
                        " г.",
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел VIII. Условия за осъществяване (изпълнение) на концесията, определени в зависимост от предмета и обекта, от особеностите на концесията и от вида и характеристиките на предоставяните услуги:",
            blocks: [
                {
                    kind: "field",
                    label: "8.1. Обстоятелствата от фактически или правен характер, настъпването или изменението на които може да доведе до нарушаване на икономическия баланс – когато такива се предвиждат:",
                    parts: [
                        {
                            path: "ImplementingConditions/HasLegalCircumstances",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "8.2. Приложими задължения в областта на екологичното, социалното и трудовото законодателство, установени с националното законодателство, правото на Европейския съюз, колективни споразумения или с международните конвенции в социалната област и в областта на околната среда по приложение № 5 към чл. 60, ал. 2, т. 4, б. „б“ от Закона за концесиите:",
                    parts: [
                        {
                            path: "ImplementingConditions/HasApplicableObligations",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "8.3. Задължения, свързани с националната сигурност и отбраната на страната, живота и здравето на гражданите, околната среда, защитените територии, зони и обекти и обществения ред:",
                    parts: [
                        {
                            path: "ImplementingConditions/HasPublicObligations",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "8.4. Задължения за застраховане на обекта на концесията:",
                    parts: [
                        {
                            path: "ImplementingConditions/HasInsuranceObligations",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "list",
                    label: "8.5. Прогнозната цена на основните услуги, включени в предмета на концесията:",
                    path: "ImplementingConditions/Services/Service",
                    number: "8.5.#.",
                    parts: [
                        "Услуга: ",
                        { path: "ServiceName" },
                        "; CPV код: ",
                        { path: "CpvCode", format: "name" },
                        "; Прогнозна цена({currency} без ДДС): ",
                        { path: "Price", format: "amount" },
                    ],
                },
                {
                    kind: "field",
                    label: "8.6. Други условия за осъществяване(изпълнение) на концесията:",
                    parts: [{ path: "ImplementingConditions/OtherConditions" }],
                },
                {
                    kind: "field",
                    label: "8.7. Концесионният договор ще се сключи с публично-частно дружество:",
                    parts: [
                        {
                            path: "ImplementingConditions/IsPublicPrivatePartnership",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "heading",
                    label: "8.8. Условия за осъществяване на концесията от публично-частно дружество:",
                },
                {
                    kind: "field",
                    label: "8.8.1. Размер на дела на публичния и на частния съдружник в капитала на публично-частното дружество:",
                    parts: [{ path: "ImplementingConditions/ShareAmount" }],
                },
                {
                    kind: "field",
                    label: "8.8.2. Вид и размер на вноските, с които публичният и частният съдружник участват в капитала:",
                    parts: [
                        { path: "ImplementingConditions/ContributionsAmount" },
                    ],
                },
                {
                    kind: "field",
                    label: "8.8.3. Непарична вноска, с която публичният съдружник участва в капитала, когато такава е предвидена:",
                    parts: [
                        {
                            path: "ImplementingConditions/NonMonetaryContribution",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "8.8.4. Условия за финансиране дейността на дружеството:",
                    parts: [
                        { path: "ImplementingConditions/FinancingConditions" },
                    ],
                },
                {
                    kind: "field",
                    label: "8.8.5. Ред за уведомяване на публичния съдружник при промяна на контрола на частния съдружник и последиците от промяната:",
                    parts: [
                        { path: "ImplementingConditions/NotificationOrder" },
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел IX. Обстоятелства от фактически или правен характер, настъпването или изменението на които може да доведе до нарушаване на икономическия баланс, когато такива се предвиждат:",
            blocks: [
                {
                    kind: "list",
                    path: "LegalCircumstances/string",
                    number: "9.#.",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел X. Основни права и задължения по концесионния договор:",
            blocks: [
                {
                    kind: "list",
                    label: "10.1. Произтичащи от екологичното, социалното и трудовото право, установени с националното законодателство, правото на Европейския съюз, колективни споразумения или с международните конвенции в социалната област и в областта на околната среда по приложение № 5 :",
                    path: "ApplicableObligations/string",
                    number: "10.1.#.",
                    parts: [{ path: "." }],
                },
                {
                    kind: "list",
                    label: "10.2. Свързани с националната сигурност и отбраната на страната, живота и здравето на гражданите, околната среда, защитените територии, зони и обекти и обществения ред– когато е приложимо",
                    path: "PublicObligations/string",
                    number: "10.2.#.",
                    parts: [{ path: "." }],
                },
                {
                    kind: "list",
                    label: "10.3. За застраховане на обекта на концесията:",
                    path: "InsuranceObligations/string",
                    number: "10.3.#.",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел XI. Условия относно възлагането от концесионера на договори за подизпълнение:",
            blocks: [
                { kind: "field", parts: [{ path: "SubcontractsConditions" }] },
            ],
        },
        {
            heading:
                "Раздел XII. Условия и/или забрани за отдаване на обекта на концесията под наем:",
            blocks: [
                {
                    kind: "field",
                    label: "12.1. Обектът на концесията може да се отдава под наем от концесионера:",
                    parts: [{ path: "IsRentable", format: "name" }],
                },
                {
                    kind: "list",
                    label: "12.2. Условията за отдаване на обекта на концесията под наем са:",
                    path: "RentConditions/string",
                    number: "12.2.#.",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел XIII. Вид, размер и начин на предоставяне на гаранциите за изпълнение на задълженията по концесионния договор. Други обезпечения:",
            blocks: [
                {
                    kind: "list",
                    label: "13.1. Гаранции за изпълнение на задълженията:",
                    path: "Guarantees/Guarantee",
                    number: "13.1.#.",
                    parts: [
                        "Гаранция",
                        { path: "Name" },
                        "; Размер({currency}) ",
                        { path: "Amount", format: "amount" },
                        "; Условия за предоставяне ",
                        { path: "Condition" },
                    ],
                },
                {
                    kind: "list",
                    label: "13.2. Други обезпечения:",
                    path: "Collaterals/string",
                    number: "13.2.#.",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел XIV. Размер, формат и условия за предоставяне на концесионното възнаграждение, без ДДС:",
            blocks: [
                {
                    kind: "field",
                    label: "14.1. Еднократно концесионно възнаграждение, дължимо към датата на влизане в сила на концесионния договор:",
                    parts: [
                        {
                            path: "Payments/SinglePayment/Payment/IsApplicable",
                            format: "name",
                        },
                    ],
                },
                ...paymentBlocks(
                    "Payments/SinglePayment",
                    "14.1",
                    "14.1.3. Условия за плащане:",
                ),
                {
                    kind: "field",
                    label: "14.2. Минимално годишно концесионно възнаграждение:",
                    parts: [
                        {
                            path: "Payments/MinimalPayment/Payment/IsApplicable",
                            format: "name",
                        },
                    ],
                },
                ...paymentBlocks(
                    "Payments/MinimalPayment",
                    "14.2",
                    "14.2.3. Условия за плащане за срока на концесията:",
                ),
                {
                    kind: "field",
                    label: "14.3. Максимален гратисен период, през който концесионерът се освобождава от концесионното възнаграждение:",
                    parts: [
                        {
                            path: "Payments/MaxPayment/IsApplicable",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "14.3.1. Срок на гратисния период:",
                    inline: true,
                    parts: [{ path: "Payments/MaxPayment/Term" }],
                },
                {
                    kind: "field",
                    label: "14.3.2. Условия за гратисния период:",
                    inline: true,
                    parts: [{ path: "Payments/MaxPayment/Conditions" }],
                },
                {
                    kind: "field",
                    label: "14.4. Ред за плащане (предоставяне) на концесионното възнаграждение:",
                    parts: [{ path: "PaymentOrder" }],
                },
            ],
        },
        {
            heading:
                "Раздел XV. Плащания от концедента, определени в документацията за концесията:",
            blocks: [
                {
                    kind: "field",
                    parts: [{ path: "HasConcederPayments", format: "name" }],
                },
            ],
        },
        {
            heading:
                "Раздел XVI. Други изисквания, свързани с предмета или обекта на концесията, които не са нормативно определени:",
            blocks: [
                {
                    kind: "list",
                    path: "OtherRequirements/string",
                    number: "16.#.",
                    parts: [{ path: "." }],
                },
            ],
        },
        {
            heading:
                "Раздел XVII. Информация за процедурата за възлагане на концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "17.1. Вид процедура:",
                    parts: [
                        { path: "Procedure/ProcedureType", format: "name" },
                    ],
                },
                {
                    kind: "heading",
                    label: "17.2. Срокове относно заявленията и офертите:",
                },
                {
                    kind: "heading",
                    label: "17.2.1. Срок за получаване на заявленията и офертите:",
                },
                ...termBlocks("Procedure/ReceiveOffersTerm", "17.2.1"),
                {
                    kind: "heading",
                    label: "17.2.2. Срок за отваряне на офертите:",
                },
                ...termBlocks("Procedure/OpeningOffersTerm", "17.2.2"),
                {
                    kind: "field",
                    label: "17.3. Минимални изисквания към офертите:",
                    parts: [{ path: "Procedure/MinOffersRequirements" }],
                },
                {
                    kind: "list",
                    label: "17.4. Условия за участие в процедурата, когато такива се предвиждат съгласно чл. 61 и чл. 64 от Закона за концесиите:",
                    path: "Procedure/ConditionsParticipation/string",
                    number: "17.4.#",
                    parts: [{ path: "." }],
                },
                {
                    kind: "heading",
                    label: "17.5. Изисквания към професионалните или техническите способности на икономическите оператори и/или към тяхното финансово и икономическо състояние, определени съгласно чл. 62 от Закона за концесиите:",
                },
                requirementTable(
                    "17.5.1. Професионални способности",
                    "Procedure/ProfessionalAbilities",
                    "17.5.1.#.",
                ),
                requirementTable(
                    "17.5.2. Технически способности",
                    "Procedure/TechnicalAbilities",
                    "17.5.2.#.",
                ),
                requirementTable(
                    "17.5.3. Финансово и икономическо състояние",
                    "Procedure/FinancialState",
                    "17.5.3.#.",
                ),
                {
                    kind: "table",
                    label: "17.6. Критерии за възлагане и тяхната относителна тежест",
                    path: "Procedure/AssignmentCriteria/Criteria",
                    number: "17.6.#.",
                    numberHeader: "",
                    columns: [
                        {
                            header: "Критерий",
                            parts: [{ path: "CriteriaName" }],
                        },
                        {
                            header: "Относителна тежест на критерия в оценката на офертите",
                            parts: [{ path: "CriteriaCost" }],
                        },
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел XVIII. Информация относно обжалване на процедурата за възлагане на концесията:",
            blocks: [
                {
                    kind: "grid",
                    label: "18.1. Информация за органа, който отговаря за производството по обжалване: Комисия за защита на конкуренцията",
                    cells: [
                        { label: "Държава:", parts: ["България"] },
                        {
                            label: "Пощенски код:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/PostCode",
                                },
                            ],
                        },
                        {
                            label: "Населено място:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/Settelment",
                                    format: "name",
                                },
                            ],
                        },
                        {
                            label: "Адрес:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/Description",
                                },
                            ],
                        },
                        {
                            label: "Интернет страница:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/WebAddress",
                                },
                            ],
                        },
                        {
                            label: "Електронна поща:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/Email",
                                },
                            ],
                        },
                        {
                            label: "Телефон:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/Phone",
                                },
                            ],
                        },
                        {
                            label: "Факс:",
                            parts: [
                                {
                                    path: "Complaint/ProtectionOfCompetition/Fax",
                                },
                            ],
                        },
                    ],
                },
                {
                    kind: "grid",
                    label: "18.2. Информация за службата, от която може да бъде получена информация относно сроковете за подаване на жалби",
                    cells: addressCells("Complaint/ComplaintsService").filter(
                        (cell) => cell.label !== webAddressLabel,
                    ),
                },
                {
                    kind: "heading",
                    label: "18.3. Средства за комуникация във връзка с обжалването:",
                },
                optionsWithEmail(
                    "18.3.1. Жалбата се подава до Комисията за защита на конкуренцията с копие до концедента чрез някое от следните средства:",
                    "Complaint/CopyToConceder",
                ),
                {
                    kind: "field",
                    label: "18.3.2. Връчване на съобщения и призовки във връзка с разглеждане на жалбата от Комисията за защита на конкуренцията се извършва чрез:",
                    parts: [
                        "Електронни средства, чрез електронния адрес (електронната поща), посочен в т. 18.1",
                    ],
                },
                {
                    kind: "field",
                    parts: [
                        "Факс: ",
                        { path: "Complaint/ProtectionOfCompetition/Fax" },
                    ],
                },
                {
                    kind: "field",
                    label: "18.4. Краен срок за подаване на жалба:",
                    parts: [
                        {
                            path: "Complaint/ComplaintFiling/DeadLine",
                            format: "date",
                        },
                        " г.",
                    ],
                },
                {
                    kind: "field",
                    label: "18.5. Друга информация, свързана с подаването на жалбата:",
                    parts: [{ path: "Complaint/ComplaintFiling/Information" }],
                },
            ],
        },
        {
            heading:
                "Раздел XIX. Информация дали концесията е свързана с проект и/или програма, финансирана със средства на Европейския съюз:",
            blocks: [
                {
                    kind: "field",
                    parts: [{ path: "IsEuProject", format: "name" }],
                },
                {
                    kind: "field",
                    label: "Информация за проекта:",
                    inline: true,
                    parts: [{ path: "EuProjectInfo" }],
                },
            ],
        },
        {
            heading:
                "Раздел XX. Номер и дата на решението, с което е одобрено обявлението:",
            blocks: [
                {
                    kind: "field",
                    label: "№:",
                    parts: [{ path: "ResolutionNumber" }],
                },
                {
                    kind: "field",
                    label: "Дата:",
                    parts: [{ path: "ResolutionDate", format: "date" }, " г."],
                },
            ],
        },
        {
            heading: "Раздел XXI. Друга информация от значение за концесията:",
            blocks: [{ kind: "field", parts: [{ path: "ExtraInformation" }] }],
        },
        {
            heading: 'Раздел XXII. Дата на изпращане към "Държавен вестник":',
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
        "Creator",
        "Id",
        "DocumentType",
        "Status",
        "Lot",
        "Conceders",
        "CommunicationTypes/ComunicationOptions/Nomenclature/Id",
        "Complaint/CopyToConceder/ComunicationOptions/Nomenclature/Id",
        "ConcessionSubject/CpvCode/HasChildren",
        "ConcessionSubject/AdditionalCpvCodes/Cpv/HasChildren",
        "ImplementingConditions/Services/Service/Id",
        "ImplementingConditions/Services/Service/CpvCode/HasChildren",
        "Complaint/ProtectionOfCompetition/Province",
        "Complaint/ProtectionOfCompetition/Municipality",
        "Complaint/ComplaintsService/Province",
        "Complaint/ComplaintsService/Municipality",
        "Complaint/ComplaintsService/WebAddress",
    ],
};
