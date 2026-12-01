import {
    formatDateTime,
    formatDecimal,
} from "@/building-blocks/application/format";
import type { Translator } from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization-keywords";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    cpvCodes,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    basicDataFieldLabels,
    ConcessionSubjectType,
    type ConstructionSubType,
    concessionSubjectTypeLabels,
    constructionSubTypeLabels,
    durationCanChangeByOfferLabel,
    type ProcedureBasicData,
    procedureTypeLabels,
    type ServicesSubType,
    servicesSubTypeLabels,
    yesNoLabel,
} from "../../procedure";
import {
    type AwardCriteriaDiff,
    diffAwardCriteria,
} from "./award-criteria-diff";
import {
    type BusinessActivitiesDiff,
    diffBusinessActivities,
} from "./business-activities-diff";

export interface BasicDataFieldDiff {
    readonly label: string;
    readonly oldValue: string;
    readonly newValue: string;
}

export interface BasicDataListDiff {
    readonly label: string;
    readonly added: readonly string[];
    readonly removed: readonly string[];
}

export interface BasicDataDiff {
    readonly hasChanges: boolean;
    readonly fieldDiffs: readonly BasicDataFieldDiff[];
    readonly listDiffs: readonly BasicDataListDiff[];
    readonly awardCriteria: AwardCriteriaDiff;
    readonly businessActivities: BusinessActivitiesDiff;
}

export interface DiffProcedureBasicDataInput {
    readonly original: ProcedureBasicData;
    readonly amendment: ProcedureBasicData;
    readonly locale: CultureType;
    readonly translate: Translator;
}

interface NomenclatureEntry {
    readonly name: string;
    readonly nameEn: string;
}

interface FormatContext {
    readonly locale: CultureType;
    readonly translate: Translator;
}

function nomenclatureLabel(
    id: string | null,
    lookup: { readonly getById: (id: string) => NomenclatureEntry | undefined },
    locale: CultureType,
): string {
    if (!id) {
        return "";
    }

    const entry = lookup.getById(id);

    if (!entry) {
        return id;
    }

    return locale === "en" ? entry.nameEn : entry.name;
}

function textValue(value: string | null): string {
    return value ?? "";
}

function boolValue(value: boolean | null, translate: Translator): string {
    return value === null ? "" : translate(yesNoLabel(value));
}

function numberValue(value: number | null, locale: CultureType): string {
    return formatDecimal(value, locale);
}

type FieldFormatter = (
    row: ProcedureBasicData,
    context: FormatContext,
) => string;

interface ScalarField {
    readonly key: string;
    readonly format: FieldFormatter;
}

const nameFields: readonly ScalarField[] = [
    { key: "concessionName", format: (row) => textValue(row.concessionName) },
    { key: "concedentName", format: (row) => textValue(row.concedentName) },
];

const scalarFields: readonly ScalarField[] = [
    {
        key: "concessionSubjectType",
        format: (row, { translate }) =>
            row.concessionSubjectType
                ? translate(
                      concessionSubjectTypeLabels[row.concessionSubjectType],
                  )
                : "",
    },
    {
        key: "cpvMain",
        format: (row, { locale }) =>
            nomenclatureLabel(row.cpvMain, cpvCodes, locale),
    },
    {
        key: "subjectShortDescription",
        format: (row) => textValue(row.subjectShortDescription),
    },
    {
        key: "isSectorActivity",
        format: (row, { translate }) =>
            boolValue(row.isSectorActivity, translate),
    },
    {
        key: "isReservedConcession",
        format: (row, { translate }) =>
            boolValue(row.isReservedConcession, translate),
    },
    {
        key: "objectMunicipality",
        format: (row, { locale }) =>
            nomenclatureLabel(row.objectMunicipality, municipalities, locale),
    },
    {
        key: "objectSettlement",
        format: (row, { locale }) =>
            nomenclatureLabel(row.objectSettlement, settlements, locale),
    },
    {
        key: "objectNutsCode",
        format: (row, { locale }) =>
            nomenclatureLabel(row.objectNutsCode, nutsCodes, locale),
    },
    {
        key: "objectShortDescription",
        format: (row) => textValue(row.objectShortDescription),
    },
    {
        key: "concessionTerritory",
        format: (row) => textValue(row.concessionTerritory),
    },
    {
        key: "hasAccessories",
        format: (row, { translate }) =>
            boolValue(row.hasAccessories, translate),
    },
    {
        key: "accessoriesDescription",
        format: (row) => textValue(row.accessoriesDescription),
    },
    {
        key: "geoLat",
        format: (row, { locale }) => numberValue(row.geoLat, locale),
    },
    {
        key: "geoLng",
        format: (row, { locale }) => numberValue(row.geoLng, locale),
    },
    {
        key: "estimatedValueEur",
        format: (row, { locale }) => numberValue(row.estimatedValueEur, locale),
    },
    {
        key: "maxDurationMonths",
        format: (row, { locale }) => numberValue(row.maxDurationMonths, locale),
    },
    {
        key: "procedureType",
        format: (row, { translate }) =>
            row.procedureType
                ? translate(procedureTypeLabels[row.procedureType])
                : "",
    },
    {
        key: "durationCanChangeByOffer",
        format: (row, { translate }) =>
            row.durationCanChangeByOffer === null
                ? ""
                : translate(
                      durationCanChangeByOfferLabel(
                          row.durationCanChangeByOffer,
                      ),
                  ),
    },
    {
        key: "submissionDeadline",
        format: (row) =>
            row.submissionDeadline
                ? formatDateTime(row.submissionDeadline)
                : "",
    },
    {
        key: "euFunded",
        format: (row, { translate }) => boolValue(row.euFunded, translate),
    },
    { key: "euProjectInfo", format: (row) => textValue(row.euProjectInfo) },
];

function labelFor(key: string, translate: Translator): string {
    const keyword = basicDataFieldLabels[key];

    return keyword ? translate(keyword) : key;
}

function diffScalarFields(
    fields: readonly ScalarField[],
    original: ProcedureBasicData,
    amendment: ProcedureBasicData,
    context: FormatContext,
): BasicDataFieldDiff[] {
    return fields.flatMap((field) => {
        const oldValue = field.format(original, context);
        const newValue = field.format(amendment, context);

        return oldValue === newValue
            ? []
            : [
                  {
                      label: labelFor(field.key, context.translate),
                      oldValue,
                      newValue,
                  },
              ];
    });
}

function diffJointConcedentNames(
    original: ProcedureBasicData,
    amendment: ProcedureBasicData,
    translate: Translator,
): BasicDataFieldDiff[] {
    return original.jointConcedents.flatMap((partner, index) => {
        const newValue =
            amendment.jointConcedents.find(
                (row) => row.organizationId === partner.organizationId,
            )?.concedentName ?? "";

        return partner.concedentName === newValue
            ? []
            : [
                  {
                      label: translate(
                          str.procedures.basicData.nameSection
                              .jointConcedentName,
                          { position: index + 1 },
                      ),
                      oldValue: partner.concedentName,
                      newValue,
                  },
              ];
    });
}

export function diffProcedureBasicData(
    input: DiffProcedureBasicDataInput,
): BasicDataDiff {
    const { original, amendment, locale, translate } = input;
    const context: FormatContext = { locale, translate };

    const fieldDiffs: BasicDataFieldDiff[] = [
        ...diffScalarFields(nameFields, original, amendment, context),
        ...diffJointConcedentNames(original, amendment, translate),
        ...diffScalarFields(scalarFields, original, amendment, context),
    ];

    const listDiffs: BasicDataListDiff[] = [];

    pushListDiff(
        listDiffs,
        "cpvAdditional",
        original.cpvAdditional,
        amendment.cpvAdditional,
        translate,
        (value) => nomenclatureLabel(value, cpvCodes, locale),
    );

    // The subtype list belongs to whichever subject type is currently selected;
    // a subject-type switch clears the other type's list entirely (enforced by
    // the form). When the two sides agree on the subject type, only that
    // type's list is worth diffing — but when they disagree, the switch itself
    // cleared one type's list, and that clearing must still be reported.
    const subjectTypes = new Set(
        [
            original.concessionSubjectType,
            amendment.concessionSubjectType,
        ].filter((value): value is ConcessionSubjectType => value !== null),
    );

    if (subjectTypes.has(ConcessionSubjectType.Construction)) {
        pushListDiff(
            listDiffs,
            "constructionSubTypes",
            original.constructionSubTypes,
            amendment.constructionSubTypes,
            translate,
            (value) =>
                translate(
                    constructionSubTypeLabels[value as ConstructionSubType],
                ),
        );
    }

    if (subjectTypes.has(ConcessionSubjectType.Services)) {
        pushListDiff(
            listDiffs,
            "servicesSubTypes",
            original.servicesSubTypes,
            amendment.servicesSubTypes,
            translate,
            (value) =>
                translate(servicesSubTypeLabels[value as ServicesSubType]),
        );
    }

    const awardCriteria = diffAwardCriteria(
        original.awardCriteria,
        amendment.awardCriteria,
        locale,
    );

    const businessActivities = diffBusinessActivities(
        original.businessActivities,
        amendment.businessActivities,
    );

    const hasChanges =
        fieldDiffs.length > 0 ||
        listDiffs.length > 0 ||
        awardCriteria.added.length > 0 ||
        awardCriteria.removed.length > 0 ||
        awardCriteria.weightChanged.length > 0 ||
        businessActivities.added.length > 0 ||
        businessActivities.removed.length > 0 ||
        businessActivities.changed.length > 0;

    return {
        hasChanges,
        fieldDiffs,
        listDiffs,
        awardCriteria,
        businessActivities,
    };
}

function pushListDiff(
    target: BasicDataListDiff[],
    key: string,
    originalValues: readonly string[],
    amendmentValues: readonly string[],
    translate: Translator,
    mapLabel: (value: string) => string,
): void {
    const originalSet = new Set(originalValues);
    const amendmentSet = new Set(amendmentValues);
    const added = amendmentValues
        .filter((value) => !originalSet.has(value))
        .map(mapLabel);
    const removed = originalValues
        .filter((value) => !amendmentSet.has(value))
        .map(mapLabel);

    if (added.length > 0 || removed.length > 0) {
        target.push({ label: labelFor(key, translate), added, removed });
    }
}
