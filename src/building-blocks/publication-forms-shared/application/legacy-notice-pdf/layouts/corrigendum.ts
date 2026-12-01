import type {
    LegacyNoticeBlock,
    LegacyNoticeColumn,
    LegacyNoticeLayout,
} from "../legacy-notice-layout";

function addressGrid(path: string, label?: string): LegacyNoticeBlock {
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
            {
                label: "Улица/номер:",
                parts: [{ path: `${path}/Description` }],
            },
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

const correctionColumns: readonly LegacyNoticeColumn[] = [
    {
        header: "№ на раздел, точка от раздел",
        parts: [{ path: "Anchor/string", join: " – " }],
        empty: "",
    },
    { header: "Вместо", parts: [{ path: "OldValue" }], empty: "" },
    { header: "Да се чете", parts: [{ path: "Value" }], empty: "" },
];

export const corrigendumLayout: LegacyNoticeLayout = {
    name: "corrigendum",
    emptyText: "Няма въведени данни.",
    title: [
        [
            "ОБЯВЛЕНИЕ ЗА ПОПРАВКА НА ОБЯВЛЕНИЕ ЗА ОТКРИВАНЕ НА ПРОЦЕДУРА ЗА ВЪЗЛАГАНЕ НА КОНЦЕСИЯ И/ИЛИ НА ДОКУМЕНТАЦИЯ ЗА КОНЦЕСИЯТА",
        ],
        ["(ПОПРАВКА НАЦИОНАЛНО ОБЯВЛЕНИЕ)"],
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
                addressGrid(
                    "Creator/Conceder/Address",
                    "1.3. Адрес на концедента:",
                ),
                {
                    kind: "heading",
                    label: "1.4. Служба, от която може да се получи допълнителна информация:",
                },
                {
                    kind: "field",
                    label: "Наименование:",
                    parts: [{ path: "Creator/ServiceOffice/Name" }],
                    inline: true,
                },
                addressGrid("Creator/ServiceOffice/Address"),
                {
                    kind: "list",
                    label: "1.5. Средства за комуникация. Обменът на информация от концедента и комисията за провеждане на процедурата за определяне на концесионер с икономическите оператори при провеждането на процедурата се осъществява чрез:",
                    path: "CommunicationTypes/ComunicationOptions/Nomenclature",
                    parts: [{ path: ".", format: "name" }],
                },
                {
                    kind: "when",
                    condition: { path: "CommunicationTypes/Email" },
                    blocks: [
                        {
                            kind: "field",
                            parts: [{ path: "CommunicationTypes/Email" }],
                        },
                    ],
                },
                {
                    kind: "field",
                    label: "1.6. Изисквания и условия, свързани с използването на електронни средства за комуникация:",
                    parts: [{ path: "CommunicationRequirements" }],
                },
            ],
        },
        {
            heading: "Раздел II. Наименование на концесията",
            blocks: [{ kind: "field", parts: [{ path: "ConcessionName" }] }],
        },
        {
            heading: "Раздел III. Информация за първоначалното обявление",
            blocks: [
                {
                    kind: "field",
                    label: "3.1. Обявлението за откриване на процедурата (първоначално обявление) е публикувано в Държавен вестник:",
                    parts: [
                        "№ ",
                        { path: "Registry/NoticeStateGazetteIssueNumber" },
                        "; Дата: ",
                        {
                            path: "Registry/NoticeStateGazetteIssueDate",
                            format: "date",
                        },
                        " г.",
                    ],
                    inline: true,
                },
                {
                    kind: "field",
                    label: "3.2. Данни за партидата на процедурата в Националния концесионен регистър",
                    parts: ["№ ", { path: "Registry/LotId" }],
                },
            ],
        },
        {
            heading: "Раздел IV. Промени в първоначалното обявление",
            blocks: [
                {
                    kind: "table",
                    path: "Corrections/Correction",
                    number: "#",
                    numberHeader: "№ по ред",
                    columns: correctionColumns,
                    empty: "",
                },
            ],
        },
        {
            heading: "Раздел V. Промени в документацията за концесията",
            blocks: [
                {
                    kind: "repeat",
                    path: "FileCorrections/FileCorrection",
                    blocks: [
                        {
                            kind: "when",
                            condition: { path: "LotItem/Description" },
                            blocks: [
                                {
                                    kind: "field",
                                    parts: [
                                        {
                                            path: "LotItem/Type",
                                            format: "name",
                                        },
                                        " | ",
                                        { path: "LotItem/Description" },
                                    ],
                                },
                            ],
                            otherwise: [
                                {
                                    kind: "field",
                                    parts: [
                                        {
                                            path: "LotItem/Type",
                                            format: "name",
                                        },
                                        " |",
                                    ],
                                },
                            ],
                        },
                        {
                            kind: "table",
                            path: "Corrections/Correction",
                            number: "#",
                            numberHeader: "№ по ред",
                            columns: correctionColumns,
                            empty: "",
                        },
                    ],
                },
            ],
        },
        {
            heading: "Раздел VI. Допълнителна информация",
            blocks: [],
        },
    ],
    notPrinted: [
        "Id",
        "Creator",
        "DocumentType",
        "Status",
        "CreateDate",
        "Lot",
        "NewspaperDate",
        "NewspaperSendDate",
        "ResolutionNumber",
        "ResolutionDate",
        "Conceders",
        "DocumentationAccess",
        "ConcessionSubject",
        "ConcessionObject",
        "ConcessionTerm",
        "EstimatedPrice",
        "IsEuProject",
        "EuProjectInfo",
        "IsRentable",
        "RentConditions",
        "HasConcederPayments",
        "Payments",
        "PaymentOrder",
        "Guarantees",
        "Collaterals",
        "ImplementingConditions",
        "ApplicableObligations",
        "InsuranceObligations",
        "PublicObligations",
        "LegalCircumstances",
        "OtherRequirements",
        "SubcontractsConditions",
        "Procedure",
        "Complaint",
        "ExtraInformation",
        "Corrections/Correction/Id",
        "FileCorrections/FileCorrection/LotItem/Id",
        "FileCorrections/FileCorrection/LotItem/IsPublic",
        "FileCorrections/FileCorrection/LotItem/PublishDate",
        "FileCorrections/FileCorrection/Attachment",
        "FileCorrections/FileCorrection/Corrections/Correction/Id",
    ],
};
