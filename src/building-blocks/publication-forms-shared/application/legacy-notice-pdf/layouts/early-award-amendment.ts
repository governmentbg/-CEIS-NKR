import type {
    LegacyNoticeBlock,
    LegacyNoticeCondition,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const comparePath = "Corrections/CorrectionsCompare";
const placementPath = "Concession/MainExecutionPlaces/Placement";
const noChanges = "Няма изменения";
const changeKinds = ["Deleted", "New", "Changed"];

interface ComparedValue {
    readonly old: string;
    readonly current: string;
}

function compared(name: string, child = ""): ComparedValue {
    return {
        old: `${comparePath}/${name}/OldValue${child}`,
        current: `${comparePath}/${name}/Value${child}`,
    };
}

function differs(values: readonly ComparedValue[]): LegacyNoticeCondition {
    return {
        any: values.map((value) => ({
            path: value.old,
            differsFrom: value.current,
        })),
    };
}

function exists(paths: readonly string[]): LegacyNoticeCondition {
    return { any: paths.map((path) => ({ path, exists: true })) };
}

function summary(
    label: string,
    condition: LegacyNoticeCondition,
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition,
        blocks: [{ kind: "field", label, parts: ["Да"] }],
        otherwise: [{ kind: "field", label, parts: ["Не"] }],
    };
}

function detail(
    label: string,
    values: readonly ComparedValue[],
    parts: readonly LegacyNoticePart[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: differs(values),
        blocks: [{ kind: "field", label, parts, inline: true }],
        otherwise: [
            {
                kind: "field",
                label,
                parts: [],
                inline: true,
                empty: noChanges,
            },
        ],
    };
}

function amountChange(name: string): readonly LegacyNoticePart[] {
    return [
        "Досегашен размер: ",
        { path: `${comparePath}/${name}/OldValue`, format: "amount" },
        " без ДДС ",
        "Нов размер: ",
        { path: `${comparePath}/${name}/Value`, format: "amount" },
        " без ДДС",
    ];
}

function textChange(
    name: string,
    oldLabel: string,
    newLabel: string,
    suffix = "",
    format: "text" | "name" = "text",
): readonly LegacyNoticePart[] {
    return [
        oldLabel,
        { path: `${comparePath}/${name}/OldValue`, format },
        `${suffix}; `,
        newLabel,
        { path: `${comparePath}/${name}/Value`, format },
        suffix,
    ];
}

function services(path: string): LegacyNoticeBlock {
    return {
        kind: "list",
        path,
        parts: [
            "Услуга: ",
            { path: "ServiceName" },
            ", CPV код: ",
            { path: "CpvCode", format: "name" },
            ", Цена: ",
            { path: "Price", format: "amount" },
        ],
    };
}

export const earlyAwardAmendmentLayout: LegacyNoticeLayout = {
    name: "early-award-amendment",
    emptyText: "Няма въведени данни.",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ИЗМЕНЕНИЕ НА ВЪЗЛОЖЕНА КОНЦЕСИЯ"],
        ["(ЗА ИЗМЕНЕНИЕ НА КОНЦЕСИОНЕН ДОГОВОР)"],
        [
            "за концесия без трансграничен интерес по чл. 50, ал. 1, т. 4 от Закона за концесиите и Приложение № 9 към чл. 141, ал. 3 от Закона за концесиите",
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
                    cells: [
                        {
                            label: "Град/село:",
                            parts: [
                                {
                                    path: "Creator/ConcederAddress/Settelment",
                                    format: "name",
                                },
                            ],
                        },
                        {
                            label: "код по NUTS:",
                            parts: [
                                {
                                    path: "Creator/ConcederAddress/Nuts",
                                    format: "codeName",
                                },
                            ],
                        },
                        {
                            label: "Пощенски код:",
                            parts: [
                                { path: "Creator/ConcederAddress/PostCode" },
                            ],
                        },
                        {
                            label: "Улица/номер:",
                            parts: [
                                { path: "Creator/ConcederAddress/Description" },
                            ],
                        },
                        {
                            label: "Електронна поща:",
                            parts: [{ path: "Creator/ConcederAddress/Email" }],
                        },
                        {
                            label: "Интернет страница:",
                            parts: [
                                { path: "Creator/ConcederAddress/WebAddress" },
                            ],
                        },
                        {
                            label: "Телефон:",
                            parts: [{ path: "Creator/ConcederAddress/Phone" }],
                        },
                        {
                            label: "Факс:",
                            parts: [{ path: "Creator/ConcederAddress/Fax" }],
                        },
                    ],
                },
            ],
        },
        {
            heading: "Раздел II. Наименование на концесията:",
            blocks: [{ kind: "field", parts: [{ path: "Name" }] }],
        },
        {
            heading:
                "Раздел III. Дата на решението за определяне на концесионер (за възлагане на концесията):",
            blocks: [
                {
                    kind: "field",
                    parts: [
                        {
                            path: "Corrections/InitialResolutionDate",
                            format: "date",
                        },
                        " г.",
                    ],
                },
            ],
        },
        {
            heading:
                "Раздел IV. Партида на концесията в Националния концесионен регистър:",
            blocks: [{ kind: "field", parts: [{ path: "Lot/RegNumber" }] }],
        },
        {
            heading: "Раздел V. Основна информация за концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "5.1. Предмет на концесията:",
                    parts: [
                        {
                            path: "Concession/ConcessionSubject",
                            format: "name",
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "5.2. Кратко описание на предмета на концесията:",
                    parts: [{ path: "Concession/ShortDescription" }],
                },
                {
                    kind: "field",
                    label: "5.3. Основен CPV код",
                    parts: [{ path: "Concession/CpvCode", format: "name" }],
                },
                {
                    kind: "list",
                    label: "5.4. Допълнителни CPV кодове",
                    path: "Concession/AdditionalCpvCodes/Cpv",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "list",
                    label: "5.5. Основно място на изпълнение на концесията:",
                    path: placementPath,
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
                { kind: "heading", label: "5.6. Стойност на концесията:" },
                {
                    kind: "field",
                    label: "5.6.1. Прогнозна стойност ({currency}):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/EstimatedValue",
                            format: "amount",
                        },
                    ],
                    inline: true,
                },
                {
                    kind: "field",
                    label: "5.6.2. Стойност на концесията ({currency}):",
                    parts: [
                        {
                            path: "Concession/ConcessionPrice/ConcessionValue",
                            format: "amount",
                        },
                    ],
                    inline: true,
                },
            ],
        },
        {
            heading:
                "Раздел VI. Описание на обстоятелствата, довели до необходимостта за изменение на концесионния договор:",
            blocks: [
                {
                    kind: "list",
                    path: "Corrections/Circumstances/string",
                    parts: [{ path: "." }],
                    number: "#.",
                    empty: "",
                },
            ],
        },
        {
            heading:
                "Раздел VII. Обща информация за промени в концесионния договор:",
            blocks: [
                {
                    kind: "heading",
                    label: "7.1. Настоящото изменение на концесионния договор е",
                },
                {
                    kind: "field",
                    parts: [
                        {
                            path: "Corrections/IsFirstCorrection",
                            map: { true: "Първо" },
                        },
                    ],
                },
                {
                    kind: "when",
                    condition: {
                        path: "Corrections/HasReviewClause",
                        equals: ["true"],
                    },
                    blocks: [
                        {
                            kind: "field",
                            parts: ["Предвидено с клауза за преразглеждане"],
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "7.2. Информация за предишни промени в концесионния договор",
                    parts: [],
                    empty: "",
                },
                {
                    kind: "heading",
                    label: "7.3. Настоящите промени в концесионния договор са свързани с:",
                },
                summary(
                    "7.3.1. Изменение на стойността на концесията:",
                    differs([compared("ConcessionValue")]),
                ),
                summary(
                    "7.3.2. Изменение на срока на концесията:",
                    differs([compared("ExactTerm")]),
                ),
                summary(
                    "7.3.3. Изменение на възложеното строителство:",
                    differs([
                        compared("CpvCode"),
                        compared("AdditionalCpvCodes", "/Cpv"),
                        compared("ConstructionArea"),
                    ]),
                ),
                summary(
                    "7.3.4. Изменение на услугите, включени в предмета на концесията:",
                    exists(
                        changeKinds.map(
                            (kind) => `${comparePath}/Services/${kind}/Service`,
                        ),
                    ),
                ),
                summary(
                    "7.3.5. Изменение на стопанските дейности с обекта на концесията:",
                    exists(
                        changeKinds.map(
                            (kind) => `${comparePath}/Activity/${kind}/string`,
                        ),
                    ),
                ),
                summary(
                    "7.3.6. Изменение на инвестиционната програма",
                    differs([compared("InvestmentProgramSize")]),
                ),
                summary(
                    "7.3.7. Изменение на размера на минималното концесионно възнаграждение:",
                    differs([
                        compared("MinimalPaymentAmount"),
                        compared("MinimalPaymentAmountDescription"),
                    ]),
                ),
                summary(
                    "7.3.8. Изменение на размера на концесионните плащания:",
                    differs([
                        compared("PaymentAmount"),
                        compared("PaymentAmountDescription"),
                    ]),
                ),
                summary(
                    "7.3.9. Промяна на концесионера:",
                    differs([
                        compared("ConcessionaireName"),
                        compared("ConcessionaireUniqueIdentifier"),
                    ]),
                ),
                summary(
                    "7.3.10. Друго изменение на концесионния договор:",
                    exists(["Corrections/OtherCorrections/string"]),
                ),
            ],
        },
        {
            heading:
                "Раздел VIII. Информация за конкретните промени в концесионния договор",
            blocks: [
                detail(
                    "8.1. Стойност на концесията",
                    [compared("ConcessionValue")],
                    amountChange("ConcessionValue"),
                ),
                detail(
                    "8.2. Срок на концесията",
                    [compared("ExactTerm")],
                    textChange(
                        "ExactTerm",
                        "Досегашен срок: ",
                        "Нов срок: ",
                        " месеца",
                    ),
                ),
                {
                    kind: "heading",
                    label: "8.3. Строителство, включено в предмета на концесията",
                },
                { kind: "heading", label: "Вида на строителството" },
                detail(
                    "Основен CPV код:",
                    [compared("CpvCode")],
                    textChange(
                        "CpvCode",
                        "Досегашен основен CPV код: ",
                        "Нов основен CPV код: ",
                        "",
                        "name",
                    ),
                ),
                detail(
                    "Допълнителни CPV кодове:",
                    [compared("AdditionalCpvCodes", "/Cpv")],
                    textChange(
                        "AdditionalCpvCodes",
                        "Допълнителни досегашни CPV кодове: ",
                        "Нови допълнителни CPV кодове: ",
                        "",
                        "name",
                    ).map((part) =>
                        typeof part === "string"
                            ? part
                            : { ...part, path: `${part.path}/Cpv` },
                    ),
                ),
                { kind: "heading", label: "Обема на строителството" },
                detail(
                    "Обем на строителството:",
                    [compared("ConstructionArea")],
                    textChange(
                        "ConstructionArea",
                        "Досегашен обем: ",
                        "Нов обем: ",
                    ),
                ),
                {
                    kind: "when",
                    condition: exists(
                        changeKinds.map(
                            (kind) => `${comparePath}/Services/${kind}/Service`,
                        ),
                    ),
                    blocks: [
                        {
                            kind: "heading",
                            label: "8.4. Услуги, включени в предмета на концесията",
                        },
                        ...changeKinds.map((kind) =>
                            services(`${comparePath}/Services/${kind}/Service`),
                        ),
                    ],
                    otherwise: [
                        {
                            kind: "field",
                            label: "8.4. Услуги, включени в предмета на концесията",
                            parts: [],
                            empty: noChanges,
                        },
                    ],
                },
                {
                    kind: "heading",
                    label: "8.5. Изменение на стопанските дейности с обекта на концесията:",
                },
                ...changeKinds.map(
                    (kind): LegacyNoticeBlock => ({
                        kind: "list",
                        path: `${comparePath}/Activity/${kind}/string`,
                        parts: [{ path: "." }],
                        empty: "",
                    }),
                ),
                {
                    kind: "heading",
                    label: "8.6. Изменение на инвестиционната програма:",
                },
                detail(
                    "8.6.1. Размер:",
                    [compared("InvestmentProgramSize")],
                    amountChange("InvestmentProgramSize"),
                ),
                {
                    kind: "heading",
                    label: "8.7. Изменение на размера на минималното концесионно възнаграждение:",
                },
                detail(
                    "8.7.1. Размер:",
                    [compared("MinimalPaymentAmount")],
                    amountChange("MinimalPaymentAmount"),
                ),
                detail(
                    "8.7.2. Друго:",
                    [compared("MinimalPaymentAmountDescription")],
                    textChange(
                        "MinimalPaymentAmountDescription",
                        "Досегашен размер: ",
                        "Нов размер: ",
                    ),
                ),
                {
                    kind: "heading",
                    label: "8.8. Изменение на концесионните плащания:",
                },
                detail(
                    "8.8.1. Размер:",
                    [compared("PaymentAmount")],
                    amountChange("PaymentAmount"),
                ),
                detail(
                    "8.8.2. Друго:",
                    [compared("PaymentAmountDescription")],
                    textChange(
                        "PaymentAmountDescription",
                        "Досегашен размер: ",
                        "Нов размер: ",
                    ),
                ),
                {
                    kind: "heading",
                    label: "8.9. Данни за новия концесионер:",
                },
                detail(
                    "8.9.1. Име/Наименование:",
                    [compared("ConcessionaireName")],
                    [{ path: `${comparePath}/ConcessionaireName/Value` }],
                ),
                detail(
                    "8.9.2. ЕИК (друга приложима информация за регистрация):",
                    [compared("ConcessionaireUniqueIdentifier")],
                    [
                        {
                            path: `${comparePath}/ConcessionaireUniqueIdentifier/Value`,
                        },
                    ],
                ),
                {
                    kind: "list",
                    label: "8.10. Други изменения:",
                    path: "Corrections/OtherCorrections/string",
                    parts: [{ path: "." }],
                    empty: "",
                },
            ],
        },
        {
            heading:
                "Раздел IX. Информация дали концесията е свързана с проект и/или програма, финансирана със средства на Европейския съюз:",
            blocks: [
                {
                    kind: "field",
                    parts: [{ path: "FinantialInfo/InfoEu", format: "name" }],
                },
            ],
        },
        {
            heading: "Раздел X. Друга информация:",
            blocks: [{ kind: "field", parts: [{ path: "AdditionalInfo" }] }],
        },
    ],
    notPrinted: [
        "Id",
        "Creator",
        "DocumentType",
        "Status",
        "Lot/Id",
        "Lot/IsPublished",
        "Lot/RelatedLotId",
        "Lot/RelatedLotRegNumber",
        "Conceders",
        "NewspaperSendDate",
        "ResolutionNumber",
        "ResolutionDate",
        "Type",
        "AnnouncementInfo",
        "Concessionaire",
        "Criteria",
        "Concession/CpvCode/HasChildren",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/ExactTerm",
        "Concession/CommonTerm",
        "Concession/ConcessionPayment",
        "Concession/Payments",
        "Concession/Services",
        "Concession/Activity",
        "Concession/InvestmentProgramSize",
        "Concession/ConstructionArea",
        "Concession/ConstructionType",
        "Concession/ConstructionCpvCode",
        "Concession/ConstructionAdditionalCpvCodes",
        "Corrections/InitialResolutionNumber",
        "Corrections/HasReviewClause",
        ...[
            "ConcessionValue",
            "ExactTerm",
            "CpvCode",
            "AdditionalCpvCodes",
            "ConstructionArea",
            "InvestmentProgramSize",
            "MinimalPaymentAmount",
            "MinimalPaymentAmountDescription",
            "PaymentAmount",
            "PaymentAmountDescription",
            "ConcessionaireName",
            "ConcessionaireUniqueIdentifier",
        ].map((name) => `${comparePath}/${name}`),
        ...changeKinds.flatMap((kind) => [
            `${comparePath}/Services/${kind}/Service/Id`,
            `${comparePath}/Services/${kind}/Service/CpvCode/HasChildren`,
        ]),
    ],
};
