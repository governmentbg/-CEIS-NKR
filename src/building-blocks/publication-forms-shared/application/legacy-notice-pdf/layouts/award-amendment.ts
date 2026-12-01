import type {
    LegacyNoticeBlock,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const notApplicable = "Не е приложимо";
const subjectPath = "Concession/ConcessionSubject";
const placementPath = "Concession/MainExecutionPlaces/Placement";
const comparePath = "Corrections/CorrectionsCompare";
const beachConcession = "Концесия за морски плаж";
const servicesConcession = "Концесия за услуги";
const constructionConcession = "Концесия за строителство";
const useConcession = "Концесия за ползване";
const otherSubjects = [
    servicesConcession,
    constructionConcession,
    useConcession,
];
const zeroPrices = ["0", "0.0", "0.00"];
const changeKinds = ["Deleted", "New", "Changed"];
const yes: LegacyNoticeBlock = { kind: "field", parts: ["Да"] };
const no: LegacyNoticeBlock = { kind: "field", parts: ["Не"] };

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

function changeOf(
    values: readonly ComparedValue[],
    details: readonly LegacyNoticeBlock[],
): readonly LegacyNoticeBlock[] {
    return [
        {
            kind: "when",
            condition: {
                any: values.map((value) => ({
                    path: value.old,
                    differsFrom: value.current,
                })),
            },
            blocks: [yes, ...details],
            otherwise: [no],
        },
    ];
}

function anyExists(
    paths: readonly string[],
    blocks: readonly LegacyNoticeBlock[],
): readonly LegacyNoticeBlock[] {
    return [
        {
            kind: "when",
            condition: { any: paths.map((path) => ({ path, exists: true })) },
            blocks: [yes, ...blocks],
            otherwise: [no],
        },
    ];
}

function item(
    label: string,
    blocks: readonly LegacyNoticeBlock[],
): readonly LegacyNoticeBlock[] {
    return [{ kind: "heading", label }, ...blocks];
}

function notApplicableItem(label: string): LegacyNoticeBlock {
    return { kind: "field", label, parts: [notApplicable] };
}

function applicableFor(
    subjects: readonly string[],
    label: string,
    blocks: readonly LegacyNoticeBlock[],
): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: { path: subjectPath, equals: subjects },
        blocks: item(label, blocks),
        otherwise: [notApplicableItem(label)],
    };
}

function line(
    label: string,
    parts: readonly LegacyNoticePart[],
): LegacyNoticeBlock {
    return { kind: "field", label, parts, inline: true };
}

function amountLine(label: string, path: string): LegacyNoticeBlock {
    return line(label, [{ path, format: "amount" }, " без ДДС"]);
}

function paymentLine(
    label: string,
    amountPath: string,
    descriptionPath: string,
): LegacyNoticeBlock {
    const amount: LegacyNoticePart = { path: amountPath, format: "amount" };
    const description: LegacyNoticePart = { path: descriptionPath };

    return {
        kind: "when",
        condition: { path: amountPath },
        blocks: [line(label, [amount, " без ДДС, или ", description])],
        otherwise: [line(label, [amount, ", или ", description])],
    };
}

function addressGrid(label: string): LegacyNoticeBlock {
    const path = "Creator/ConcederAddress";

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

function placementList(label: string): LegacyNoticeBlock {
    return {
        kind: "when",
        condition: { path: `${placementPath}/Settelment/Name` },
        blocks: [
            {
                kind: "list",
                label,
                path: placementPath,
                parts: placement(true),
            },
        ],
        otherwise: [
            {
                kind: "list",
                label,
                path: placementPath,
                parts: placement(false),
            },
        ],
    };
}

function serviceLine(price: readonly LegacyNoticePart[]): LegacyNoticeBlock {
    return {
        kind: "field",
        parts: [
            "Услуга: ",
            { path: "ServiceName" },
            ", CPV код: ",
            { path: "CpvCode", format: "name" },
            ", Цена: ",
            ...price,
        ],
    };
}

function services(path: string): LegacyNoticeBlock {
    const price: LegacyNoticePart = { path: "Price", format: "amount" };

    return {
        kind: "repeat",
        path,
        blocks: [
            {
                kind: "when",
                condition: { path: "Price", equals: zeroPrices },
                blocks: [
                    serviceLine([
                        {
                            path: "Price",
                            format: "amount",
                            map: { "0,00 лв.": "", "0,00 евро": "" },
                        },
                    ]),
                ],
                otherwise: [
                    {
                        kind: "when",
                        condition: { path: "Price" },
                        blocks: [serviceLine([price, " без ДДС"])],
                        otherwise: [serviceLine([price])],
                    },
                ],
            },
        ],
    };
}

function serviceChange(
    label: string,
    kind: string,
): readonly LegacyNoticeBlock[] {
    const path = `${comparePath}/Services/${kind}/Service`;

    return item(label, anyExists([path], [services(path)]));
}

function activityChange(
    label: string,
    kind: string,
): readonly LegacyNoticeBlock[] {
    const path = `${comparePath}/Activity/${kind}/string`;

    return item(
        label,
        anyExists([path], [{ kind: "list", path, parts: [{ path: "." }] }]),
    );
}

const valueChange = changeOf(
    [compared("ConcessionValue")],
    [
        amountLine(
            "Досегашна стойност:",
            `${comparePath}/ConcessionValue/OldValue`,
        ),
        amountLine("Нова стойност:", `${comparePath}/ConcessionValue/Value`),
    ],
);

const termChange = changeOf(
    [compared("ExactTerm")],
    [
        line("Досегашен срок:", [
            { path: `${comparePath}/ExactTerm/OldValue` },
            " месеца",
        ]),
        line("Нов срок:", [
            { path: `${comparePath}/ExactTerm/Value` },
            " месеца",
        ]),
    ],
);

const constructionChange = changeOf(
    [
        compared("CpvCode"),
        compared("AdditionalCpvCodes", "/Cpv"),
        compared("ConstructionArea"),
    ],
    [
        { kind: "heading", label: "Изменението е относно:" },
        ...item(
            "1) Вида на строителството (CPV код):",
            changeOf(
                [compared("CpvCode"), compared("AdditionalCpvCodes", "/Cpv")],
                [
                    line("Досегашен основен CPV код:", [
                        {
                            path: `${comparePath}/CpvCode/OldValue`,
                            format: "name",
                        },
                    ]),
                    line("Нов основен CPV код:", [
                        {
                            path: `${comparePath}/CpvCode/Value`,
                            format: "name",
                        },
                    ]),
                    line("Допълнителни досегашни CPV кодове:", [
                        {
                            path: `${comparePath}/AdditionalCpvCodes/OldValue/Cpv`,
                            format: "name",
                        },
                    ]),
                    line("Нови допълнителни CPV кодове:", [
                        {
                            path: `${comparePath}/AdditionalCpvCodes/Value/Cpv`,
                            format: "name",
                        },
                    ]),
                ],
            ),
        ),
        ...item(
            "2) Обема на строителството:",
            changeOf(
                [compared("ConstructionArea")],
                [
                    line("Досегашен обем:", [
                        { path: `${comparePath}/ConstructionArea/OldValue` },
                    ]),
                    line("Нов обем:", [
                        { path: `${comparePath}/ConstructionArea/Value` },
                    ]),
                ],
            ),
        ),
    ],
);

const servicesChange = anyExists(
    changeKinds.map((kind) => `${comparePath}/Services/${kind}/Service`),
    [
        ...serviceChange("1) Отменени услуги:", "Deleted"),
        ...serviceChange("2) Нови услуги:", "New"),
        ...serviceChange(
            "3) Изменения относно съществуващи услуги:",
            "Changed",
        ),
    ],
);

const activitiesChange = anyExists(
    changeKinds.map((kind) => `${comparePath}/Activity/${kind}/string`),
    [
        ...activityChange("1) Отменени дейности:", "Deleted"),
        ...activityChange("2) Нови дейности:", "New"),
        ...activityChange(
            "3) Изменения относно съществуващи дейности:",
            "Changed",
        ),
    ],
);

const investmentChange = changeOf(
    [compared("InvestmentProgramSize")],
    [
        amountLine(
            "Досегашен размер:",
            `${comparePath}/InvestmentProgramSize/OldValue`,
        ),
        amountLine("Нов размер:", `${comparePath}/InvestmentProgramSize/Value`),
    ],
);

const remunerationChange = changeOf(
    [
        compared("MinimalPaymentAmount"),
        compared("MinimalPaymentAmountDescription"),
    ],
    [
        paymentLine(
            "Досегашен размер:",
            `${comparePath}/MinimalPaymentAmount/OldValue`,
            `${comparePath}/MinimalPaymentAmountDescription/OldValue`,
        ),
        paymentLine(
            "Нов размер:",
            `${comparePath}/MinimalPaymentAmount/Value`,
            `${comparePath}/MinimalPaymentAmountDescription/Value`,
        ),
    ],
);

const paymentsChange = changeOf(
    [compared("PaymentAmount")],
    [
        paymentLine(
            "Досегашен размер:",
            `${comparePath}/PaymentAmount/OldValue`,
            `${comparePath}/PaymentAmountDescription/OldValue`,
        ),
        paymentLine(
            "Нов размер:",
            `${comparePath}/PaymentAmount/Value`,
            `${comparePath}/PaymentAmountDescription/Value`,
        ),
    ],
);

function concessionaireLine(label: string, version: string): LegacyNoticeBlock {
    return line(label, [
        { path: `${comparePath}/ConcessionaireName/${version}` },
        "; ЕИК (друга приложима информация за регистрация): ",
        { path: `${comparePath}/ConcessionaireUniqueIdentifier/${version}` },
    ]);
}

const concessionaireChange = changeOf(
    [
        compared("ConcessionaireName"),
        compared("ConcessionaireUniqueIdentifier"),
    ],
    [
        concessionaireLine(
            "Име/Наименование на досегашния концесионер:",
            "OldValue",
        ),
        concessionaireLine("Име/Наименование на новия концесионер:", "Value"),
    ],
);

const otherChange = anyExists(
    ["Corrections/OtherCorrections/string"],
    [
        {
            kind: "list",
            path: "Corrections/OtherCorrections/string",
            parts: [{ path: "." }],
            number: "#)",
        },
    ],
);

const changesHeading: LegacyNoticeBlock = {
    kind: "heading",
    label: "Настоящите промени в концесионния договор са свързани с:",
};

export const awardAmendmentLayout: LegacyNoticeLayout = {
    name: "award-amendment",
    emptyText: "Няма въведени данни",
    title: [
        ["ОБЯВЛЕНИЕ ЗА ИЗМЕНЕНИЕ НА ВЪЗЛОЖЕНА КОНЦЕСИЯ"],
        ["(ЗА ИЗМЕНЕНИЕ НА КОНЦЕСИОНЕН ДОГОВОР)"],
        [
            "по чл. 50, ал. 1, т. 5 от Закона за концесиите, Приложение № 9 към чл. 141, ал. 3 от Закона за концесиите",
        ],
        [
            "и чл. 8х, ал. 14 от Закона за устройството на Черноморското крайбрежие",
        ],
        [
            "за концесия под европейския праг, независимо от основанието на изменението;",
        ],
        [
            "за концесия над европейския праг, когато изменението не е на основание чл. 138 или 139 от Закона за концесиите,",
        ],
        ["както и за концесия за морски плаж"],
    ],
    sections: [
        {
            heading:
                "Раздел I. Информация за концедента, наименование и адрес:",
            when: { path: subjectPath, equals: otherSubjects },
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
                addressGrid("1.3. Адрес на концедента:"),
            ],
        },
        {
            heading:
                "Раздел I. Информация за концедента и за органа, сключил концесионния договор:",
            when: { path: subjectPath, equals: [beachConcession] },
            blocks: [
                {
                    kind: "field",
                    label: "1.1. Концедент:",
                    parts: [
                        {
                            path: `${subjectPath}/Name`,
                            map: { [beachConcession]: "Министерски съвет" },
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "1.2. Орган, сключил концесионния договор:",
                    parts: [{ path: "Creator/Conceder/ConcederName" }],
                },
                addressGrid(
                    "1.3. Адрес на органа, сключил концесионния договор:",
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
                    kind: "field",
                    label: "3.1. Предмет на концесията:",
                    parts: [
                        {
                            path: subjectPath,
                            format: "name",
                            map: Object.fromEntries(
                                [beachConcession, ...otherSubjects].map(
                                    (subject) => [subject, subject],
                                ),
                            ),
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "3.2. Основен CPV код:",
                    parts: [{ path: "Concession/CpvCode", format: "name" }],
                    empty: notApplicable,
                },
                {
                    kind: "list",
                    label: "3.3. Допълнителни CPV кодове:",
                    path: "Concession/AdditionalCpvCodes/Cpv",
                    parts: [{ path: ".", format: "name" }],
                    empty: notApplicable,
                },
                {
                    kind: "when",
                    condition: { path: subjectPath, equals: [beachConcession] },
                    blocks: [
                        placementList(
                            "3.4. Местонахождение на обекта на концесията:",
                        ),
                    ],
                    otherwise: [
                        placementList(
                            "3.4. Основно място на изпълнение на концесията:",
                        ),
                    ],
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
                    parts: [{ path: "." }],
                    number: "#)",
                },
            ],
        },
        {
            heading:
                "Раздел V. Информация за промените в концесионния договор:",
            when: { path: subjectPath, equals: otherSubjects },
            blocks: [
                changesHeading,
                applicableFor(
                    [servicesConcession, constructionConcession],
                    "5.1. Изменение на стойността на концесията:",
                    valueChange,
                ),
                ...item("5.2. Изменение на срока на концесията:", termChange),
                applicableFor(
                    [constructionConcession],
                    "5.3. Изменение на възложеното строителство:",
                    constructionChange,
                ),
                applicableFor(
                    [servicesConcession, constructionConcession],
                    "5.4. Изменение на услугите, включени в предмета на концесията:",
                    servicesChange,
                ),
                applicableFor(
                    otherSubjects,
                    "5.5. Изменение на стопанските дейности, които се извършват с обекта на концесията:",
                    activitiesChange,
                ),
                ...item(
                    "5.6. Изменение относно концесионното възнаграждение:",
                    remunerationChange,
                ),
                applicableFor(
                    [servicesConcession, constructionConcession],
                    "5.7. Изменение относно концесионните плащания от концедента:",
                    paymentsChange,
                ),
                ...item("5.8. Промяна на концесионера:", concessionaireChange),
                ...item(
                    "5.9. Друго изменение на концесионния договор:",
                    otherChange,
                ),
            ],
        },
        {
            heading:
                "Раздел V. Информация за промените в концесионния договор:",
            when: { path: subjectPath, equals: [beachConcession] },
            blocks: [
                changesHeading,
                ...item(
                    "5.1. Изменение на стойността на концесията:",
                    valueChange,
                ),
                ...item("5.2. Изменение на срока на концесията:", termChange),
                notApplicableItem(
                    "5.3. Изменение на възложеното строителство:",
                ),
                notApplicableItem(
                    "5.4. Изменение на услугите, включени в предмета на концесията:",
                ),
                notApplicableItem(
                    "5.5. Изменение на стопанските дейности, които се извършват с обекта на концесията:",
                ),
                ...item(
                    "5.6. Изменение на инвестиционната програма:",
                    investmentChange,
                ),
                ...item(
                    "5.7. Изменение относно концесионното възнаграждение:",
                    remunerationChange,
                ),
                notApplicableItem(
                    "5.8. Изменение относно концесионните плащания от концедента:",
                ),
                ...item("5.9. Промяна на концесионера:", concessionaireChange),
                ...item(
                    "5.10. Друго изменение на концесионния договор:",
                    otherChange,
                ),
            ],
        },
        {
            heading:
                "Раздел VI. Информация дали концесията е свързана с проект и/или програма, финансирана със средства на Европейския съюз:",
            blocks: [
                {
                    kind: "when",
                    condition: { path: subjectPath, equals: [beachConcession] },
                    blocks: [{ kind: "field", parts: [notApplicable] }],
                    otherwise: [
                        {
                            kind: "field",
                            parts: [
                                {
                                    path: "FinantialInfo/InfoEu",
                                    format: "name",
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        {
            heading: "Раздел VII. Друга информация:",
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
        "AnnouncementInfo",
        "Concessionaire",
        "Criteria",
        "FinantialInfo/InfoEu",
        "Concession/ShortDescription",
        "Concession/CpvCode/HasChildren",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/ExactTerm",
        "Concession/CommonTerm",
        "Concession/ConcessionPrice",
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
        "Corrections/InitialResolutionDate",
        "Corrections/IsFirstCorrection",
        "Corrections/HasReviewClause",
        "Corrections/PreviousCorrections",
        "Concession/MainExecutionPlaces/Placement/Settelment/Id",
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
        `${comparePath}/Services/Deleted/Service/Id`,
        `${comparePath}/Services/Deleted/Service/CpvCode/HasChildren`,
        `${comparePath}/Services/New/Service/Id`,
        `${comparePath}/Services/New/Service/CpvCode/HasChildren`,
        `${comparePath}/Services/Changed/Service/Id`,
        `${comparePath}/Services/Changed/Service/CpvCode/HasChildren`,
    ],
};
