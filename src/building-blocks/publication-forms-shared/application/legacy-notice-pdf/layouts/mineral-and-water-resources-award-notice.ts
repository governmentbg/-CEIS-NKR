import type {
    LegacyNoticeBlock,
    LegacyNoticeLayout,
    LegacyNoticePart,
} from "../legacy-notice-layout";

const subjectPath = "Concession/ConcessionSubject";
const mineralWaterSubjects = ["Концесия за добив на минерална вода"];
const subsoilSubjects = ["Концесия за добив на подземни богатства"];
const placementPath = "Concession/MainExecutionPlaces/Placement";

const titleBySubject = {
    "Концесия за добив на минерална вода":
        "ФОРМУЛЯР ЗА ОТКРИВАНЕ НА ПАРТИДА НА КОНЦЕСИЯ ЗА ДОБИВ НА МИНЕРАЛНА ВОДА",
    "Концесия за добив на подземни богатства":
        "ФОРМУЛЯР ЗА ОТКРИВАНЕ НА ПАРТИДА НА КОНЦЕСИЯ ЗА ДОБИВ НА ПОДЗЕМНИ БОГАТСТВА,",
};

const lawBySubject = {
    "Концесия за добив на минерална вода": "ПО ЗАКОНА ЗА ВОДИТЕ",
    "Концесия за добив на подземни богатства":
        "ПРЕДОСТАВЕНА ПО РЕДА НА ЗАКОНА ЗА ПОДЗЕМНИТЕ БОГАТСТВА",
};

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

const participationByConcessionaireType = {
    Single: "Самостоятелно",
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

function placementList(parts: readonly LegacyNoticePart[]): LegacyNoticeBlock {
    return {
        kind: "list",
        label: "5.4. Местонахождение на находището:",
        path: placementPath,
        parts,
    };
}

const province: LegacyNoticePart[] = [
    "Област: ",
    { path: "Province", format: "name" },
];
const municipality: LegacyNoticePart[] = [
    ", Община: ",
    { path: "Municipality", format: "name" },
];
const settlement: LegacyNoticePart[] = [
    ", Населено място: ",
    { path: "Settelment", format: "name" },
];
const nuts: LegacyNoticePart[] = [
    ", код по NUTS: ",
    { path: "NutsCode", format: "codeName" },
];

const representativesList = (label: string): LegacyNoticeBlock => ({
    kind: "list",
    label,
    path: "Concessionaire/EconomicalOperatorRepresentatives/string",
    number: "#)",
    parts: [{ path: "." }],
});

const placementBlock: LegacyNoticeBlock = {
    kind: "when",
    condition: { path: `${placementPath}/Settelment` },
    blocks: [
        {
            kind: "when",
            condition: { path: `${placementPath}/Municipality` },
            blocks: [
                placementList([
                    ...province,
                    ...municipality,
                    ...settlement,
                    ...nuts,
                ]),
            ],
            otherwise: [placementList([...province, ...settlement, ...nuts])],
        },
    ],
    otherwise: [
        {
            kind: "when",
            condition: { path: `${placementPath}/Municipality` },
            blocks: [placementList([...province, ...municipality, ...nuts])],
            otherwise: [placementList([...province, ...nuts])],
        },
    ],
};

const resolutionBlocks: LegacyNoticeBlock[] = [
    {
        kind: "when",
        condition: { path: "AnnouncementInfo/NewspaperNumber" },
        blocks: [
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
                    { path: "AnnouncementInfo/NewspaperDate", format: "date" },
                    " г.",
                ],
            },
        ],
        otherwise: [{ kind: "field", parts: ["Не е приложимо"] }],
    },
];

export const mineralAndWaterResourcesAwardNoticeLayout: LegacyNoticeLayout = {
    name: "mineral-and-water-resources-award-notice",
    emptyText: "Няма въведени данни",
    title: [
        [{ path: subjectPath, format: "name", map: titleBySubject }],
        [{ path: subjectPath, format: "name", map: lawBySubject }],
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
                    blocks: [
                        {
                            kind: "field",
                            label: "1.1. Вид на концедента:",
                            parts: [
                                {
                                    path: "Creator/Conceder/ConcederType",
                                    format: "name",
                                    map: concederByConcederType,
                                },
                            ],
                        },
                    ],
                    otherwise: [
                        {
                            kind: "field",
                            label: "1.1. Концедент:",
                            parts: [
                                {
                                    path: "Creator/Conceder/ConcederType",
                                    format: "name",
                                    map: concederByConcederType,
                                },
                            ],
                        },
                    ],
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
            heading:
                "Раздел III. Информация за решението на концедента за определяне на концесионер:",
            when: { path: subjectPath, equals: mineralWaterSubjects },
            blocks: resolutionBlocks,
        },
        {
            heading:
                "Раздел III. Информация за решението на концедента за предоставяне на концесията:",
            when: { path: subjectPath, equals: subsoilSubjects },
            blocks: resolutionBlocks,
        },
        {
            heading: "Раздел IV. Информация за концесионера:",
            blocks: [
                {
                    kind: "field",
                    label: "4.1. Име/Наименование:",
                    parts: [{ path: "Concessionaire/Name" }],
                },
                {
                    kind: "field",
                    label: "ЕИК (друга приложима информация за регистрация):",
                    parts: [{ path: "Concessionaire/UniqueIdentifier" }],
                },
                {
                    kind: "when",
                    condition: {
                        path: subjectPath,
                        equals: mineralWaterSubjects,
                    },
                    blocks: [
                        addressGrid(
                            "4.2. Адрес за кореспонденция, посочен в договора:",
                            "Concessionaire/ContactData",
                        ),
                        representativesList(
                            "4.3. Лицата, които представляват концесионера според регистъра, в който е вписан, ако има такъв регистър:",
                        ),
                    ],
                    otherwise: [
                        {
                            kind: "field",
                            label: "4.2. Форма на участие:",
                            parts: [
                                {
                                    path: "Concessionaire/Type",
                                    map: participationByConcessionaireType,
                                },
                            ],
                        },
                        addressGrid(
                            "4.3. Адрес за кореспонденция, посочен в договора:",
                            "Concessionaire/ContactData",
                        ),
                        representativesList(
                            "4.4. Лицата, които представляват концесионера според регистъра, в който е вписан, ако има такъв регистър:",
                        ),
                    ],
                },
            ],
        },
        {
            heading: "Раздел V. Вид и предмет на концесията:",
            blocks: [
                {
                    kind: "field",
                    label: "5.1. Вид на концесията:",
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
                    condition: {
                        path: subjectPath,
                        equals: mineralWaterSubjects,
                    },
                    blocks: [
                        {
                            kind: "field",
                            label: "5.2. Предмет на концесията:",
                            parts: [{ path: subjectPath, format: "name" }],
                        },
                    ],
                    otherwise: [
                        {
                            kind: "heading",
                            label: "5.2. Предмет на концесията:",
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
                    label: "5.3. Наименование на находището:",
                    parts: [{ path: "Concession/ShortDescription" }],
                },
                placementBlock,
            ],
        },
        {
            heading: "Раздел VI. Срок на концесията:",
            blocks: [
                {
                    kind: "field",
                    parts: [{ path: "Concession/ExactTerm" }, " месеца"],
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
        "Type",
        "NewspaperSendDate",
        "ResolutionNumber",
        "ResolutionDate",
        "AnnouncementInfo/NewspaperDate",
        "Conceders/Conceder/Id",
        "Concessionaire/Type",
        "Concessionaire/ContactData/Province",
        "Concessionaire/ContactData/Municipality",
        "Concession/CommonTerm",
        "Concession/CpvCode/HasChildren",
        "Concession/MainExecutionPlaces/Placement/Settelment/Id",
        "Concession/MainExecutionPlaces/Placement/Municipality/Id",
        "Concession/AdditionalCpvCodes/Cpv/HasChildren",
        "Concession/ConcessionPayment",
        "Concession/Payments",
        "FinantialInfo/InfoEu",
    ],
};
