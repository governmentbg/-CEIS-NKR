import {
    formatDate,
    formatDecimal,
} from "@/building-blocks/application/format";
import type {
    Keyword,
    Translator,
} from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization-keywords";
import { isSpecialConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    cpvCodes,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    awardedParticipantRankLabels,
    basicDataFieldLabels,
    type ConcessionBasicData,
    concessionConstructionSubTypeLabels,
    concessionServicesSubTypeLabels,
    concessionSubjectTypeLabels,
    concessionYesNoLabel,
} from "../../concession";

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
}

export interface DiffConcessionBasicDataInput {
    readonly original: ConcessionBasicData;
    readonly amendment: ConcessionBasicData;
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
    return value === null ? "" : translate(concessionYesNoLabel(value));
}

function numberValue(value: number | null, locale: CultureType): string {
    return formatDecimal(value, locale);
}

function dateValue(value: Date | null): string {
    return value ? formatDate(value) : "";
}

type FieldFormatter = (
    row: ConcessionBasicData,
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
            row.concessionSubjectType === null
                ? textValue(null)
                : translate(
                      concessionSubjectTypeLabels[row.concessionSubjectType],
                  ),
    },
    {
        key: "subjectShortDescription",
        format: (row) => textValue(row.subjectShortDescription),
    },
    {
        key: "mainCpvCode",
        format: (row, { locale }) =>
            nomenclatureLabel(row.mainCpvCode, cpvCodes, locale),
    },
    { key: "worksVolume", format: (row) => textValue(row.worksVolume) },
    {
        key: "objectShortDescription",
        format: (row) => textValue(row.objectShortDescription),
    },
    {
        key: "concessionTerritory",
        format: (row) => textValue(row.concessionTerritory),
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
        key: "awardDecisionNumber",
        format: (row) => textValue(row.awardDecisionNumber),
    },
    {
        key: "awardDecisionDate",
        format: (row) => dateValue(row.awardDecisionDate),
    },
    {
        key: "awardedParticipantRank",
        format: (row, { translate }) =>
            row.awardedParticipantRank === null
                ? textValue(null)
                : translate(
                      awardedParticipantRankLabels[row.awardedParticipantRank],
                  ),
    },
    {
        key: "awardedParticipantRankOtherExplanation",
        format: (row) => textValue(row.awardedParticipantRankOtherExplanation),
    },
    {
        key: "estimatedValueEur",
        format: (row, { locale }) => numberValue(row.estimatedValueEur, locale),
    },
    {
        key: "investmentProgramAmountEur",
        format: (row, { locale }) =>
            numberValue(row.investmentProgramAmountEur, locale),
    },
    {
        key: "minimumConcessionRemunerationEur",
        format: (row, { locale }) =>
            numberValue(row.minimumConcessionRemunerationEur, locale),
    },
    {
        key: "concessionPaymentsEur",
        format: (row, { locale }) =>
            numberValue(row.concessionPaymentsEur, locale),
    },
    {
        key: "euFundedProject",
        format: (row, { translate }) =>
            boolValue(row.euFundedProject, translate),
    },
    {
        key: "euProjectInformation",
        format: (row) => textValue(row.euProjectInformation),
    },
    {
        key: "concessionaireName",
        format: (row) => textValue(row.concessionaireName),
    },
    {
        key: "concessionaireRegistrationData",
        format: (row) => textValue(row.concessionaireRegistrationData),
    },
    {
        key: "concessionaireNationality",
        format: (row) => textValue(row.concessionaireNationality),
    },
    {
        key: "concessionaireIsGroup",
        format: (row, { translate }) =>
            boolValue(row.concessionaireIsGroup, translate),
    },
    {
        key: "concessionaireGroupRepresentative",
        format: (row) => textValue(row.concessionaireGroupRepresentative),
    },
    {
        key: "contractValueEur",
        format: (row, { locale }) => numberValue(row.contractValueEur, locale),
    },
    {
        key: "contractSignedOn",
        format: (row) => dateValue(row.contractSignedOn),
    },
    {
        key: "contractStartsOn",
        format: (row) => dateValue(row.contractStartsOn),
    },
    {
        key: "contractDurationMonths",
        format: (row, { locale }) =>
            numberValue(row.contractDurationMonths, locale),
    },
];

// Under a special law an amendment changes only the names and the point on the
// map in the register; the rest changes in the amendment notice or the
// corrigendum Формуляр (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const specialLawFieldKeys: ReadonlySet<string> = new Set(["geoLat", "geoLng"]);

function labelFor(key: string, translate: Translator): string {
    return translate(basicDataFieldLabels[key]);
}

function subTypeLabel(
    value: string,
    labels: Readonly<Record<string, Keyword>>,
    translate: Translator,
): string {
    const keyword = labels[value];

    return keyword ? translate(keyword) : value;
}

function placeLabel(
    place: ConcessionBasicData["placesOfPerformance"][number],
    locale: CultureType,
): string {
    return [
        nomenclatureLabel(place.settlement, settlements, locale),
        nomenclatureLabel(place.municipality, municipalities, locale),
        nomenclatureLabel(place.nutsCode, nutsCodes, locale),
    ]
        .filter((part) => part.length > 0)
        .join(", ");
}

function serviceLabel(
    service: ConcessionBasicData["services"][number],
    locale: CultureType,
): string {
    return [
        service.name,
        nomenclatureLabel(service.cpvCode, cpvCodes, locale),
        formatDecimal(service.priceEur, locale),
    ]
        .filter((part) => part.length > 0)
        .join(" — ");
}

function groupMemberLabel(
    member: NonNullable<
        ConcessionBasicData["concessionaireGroupMembers"]
    >[number],
): string {
    return member.registrationData
        ? `${member.name} (${member.registrationData})`
        : member.name;
}

function identity(value: string): string {
    return value;
}

function diffScalarFields(
    fields: readonly ScalarField[],
    original: ConcessionBasicData,
    amendment: ConcessionBasicData,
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
    original: ConcessionBasicData,
    amendment: ConcessionBasicData,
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
                          str.concessions.basicData.nameSection
                              .jointConcedentName,
                          { position: index + 1 },
                      ),
                      oldValue: partner.concedentName,
                      newValue,
                  },
              ];
    });
}

export function diffConcessionBasicData(
    input: DiffConcessionBasicDataInput,
): BasicDataDiff {
    const { original, amendment, locale, translate } = input;
    const context: FormatContext = { locale, translate };

    const isSpecialLaw = isSpecialConcessionLaw(original.law);
    const fields = isSpecialLaw
        ? scalarFields.filter((field) => specialLawFieldKeys.has(field.key))
        : scalarFields;
    const fieldDiffs: BasicDataFieldDiff[] = [
        ...diffScalarFields(nameFields, original, amendment, context),
        ...diffJointConcedentNames(original, amendment, translate),
        ...diffScalarFields(fields, original, amendment, context),
    ];

    const listDiffs: BasicDataListDiff[] = [];

    if (isSpecialLaw) {
        return { hasChanges: fieldDiffs.length > 0, fieldDiffs, listDiffs };
    }

    pushListDiff(
        listDiffs,
        "constructionSubTypes",
        original.constructionSubTypes,
        amendment.constructionSubTypes,
        translate,
        (value) =>
            subTypeLabel(value, concessionConstructionSubTypeLabels, translate),
    );
    pushListDiff(
        listDiffs,
        "servicesSubTypes",
        original.servicesSubTypes,
        amendment.servicesSubTypes,
        translate,
        (value) =>
            subTypeLabel(value, concessionServicesSubTypeLabels, translate),
    );
    pushListDiff(
        listDiffs,
        "additionalCpvCodes",
        original.additionalCpvCodes,
        amendment.additionalCpvCodes,
        translate,
        (value) => nomenclatureLabel(value, cpvCodes, locale),
    );
    // Composite rows carry no stable identity across the two snapshots, so they
    // are compared on their rendered text: an edited row reads as the old row
    // removed and the new one added, which is what the operator sees anyway.
    pushListDiff(
        listDiffs,
        "placesOfPerformance",
        original.placesOfPerformance.map((place) => placeLabel(place, locale)),
        amendment.placesOfPerformance.map((place) => placeLabel(place, locale)),
        translate,
        identity,
    );
    pushListDiff(
        listDiffs,
        "services",
        original.services.map((service) => serviceLabel(service, locale)),
        amendment.services.map((service) => serviceLabel(service, locale)),
        translate,
        identity,
    );
    pushListDiff(
        listDiffs,
        "economicActivities",
        original.economicActivities.map((activity) => activity.description),
        amendment.economicActivities.map((activity) => activity.description),
        translate,
        identity,
    );
    pushListDiff(
        listDiffs,
        "concessionaireGroupMembers",
        (original.concessionaireGroupMembers ?? []).map(groupMemberLabel),
        (amendment.concessionaireGroupMembers ?? []).map(groupMemberLabel),
        translate,
        identity,
    );

    return {
        hasChanges: fieldDiffs.length > 0 || listDiffs.length > 0,
        fieldDiffs,
        listDiffs,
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
    const added = unmatchedValues(amendmentValues, originalValues).map(
        mapLabel,
    );
    const removed = unmatchedValues(originalValues, amendmentValues).map(
        mapLabel,
    );

    if (added.length > 0 || removed.length > 0) {
        target.push({ label: labelFor(key, translate), added, removed });
    }
}

// Compared as multisets rather than sets: dropping one of two identical rows is
// a removal the operator made, and set semantics would report it as no change.
function unmatchedValues(
    values: readonly string[],
    others: readonly string[],
): string[] {
    const availableCounts = new Map<string, number>();

    for (const other of others) {
        availableCounts.set(other, (availableCounts.get(other) ?? 0) + 1);
    }

    return values.filter((value) => {
        const available = availableCounts.get(value) ?? 0;

        if (available === 0) {
            return true;
        }

        availableCounts.set(value, available - 1);

        return false;
    });
}
