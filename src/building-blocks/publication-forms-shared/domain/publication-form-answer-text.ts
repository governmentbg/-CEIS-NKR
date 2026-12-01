import {
    formatIsoDateText,
    formatTimeText,
} from "../../application/format/date-time-text";
import {
    formatDecimal,
    parseDecimalInput,
} from "../../application/format/number-formatting";
import { str } from "../../application/localization/keywords";
import type { Translator } from "../../application/localization/translator-core";
import type { CultureType } from "../../domain/culture-type";
import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
} from "./publication-form-answers";
import { resolveNomenclatureOptions } from "./publication-form-nomenclature-options";
import { buildReferenceOptions } from "./publication-form-reference-options";
import type {
    PublicationFormNode,
    PublicationFormOption,
} from "./publication-form-schema";

const multiValueSeparator = ", ";
const checkboxTrue = "true";

// The single place that turns one node's stored answer into display text —
// shared by the print model and anything else that reads answers rather than
// rendering the live editor, so a codelist/nomenclature/reference resolution
// rule cannot drift between the two.
export function resolveAnswerText(
    node: PublicationFormNode,
    instancePath: string,
    answers: PublicationFormAnswers,
    locale: CultureType,
    translate: Translator,
): string {
    const values = toValues(answers.values[answerKey(node.id, instancePath)]);

    if (values.length === 0) {
        return "";
    }

    if (node.fieldType === "checkbox") {
        return translate(
            values[0] === checkboxTrue
                ? str.publicationForms.export.yes
                : str.publicationForms.export.no,
        );
    }

    // Dates are stored as `YYYY-MM-DD` and times as 24-hour `HH:mm[:ss]`,
    // both optionally carrying a timezone offset on app-stamped values; they
    // print in the registry's display forms rather than as the wire strings.
    if (node.fieldType === "date") {
        return values.map(formatIsoDateText).join(multiValueSeparator);
    }

    if (node.fieldType === "time") {
        return values.map(formatTimeText).join(multiValueSeparator);
    }

    // A number/amount answer is stored with whatever decimal separator the
    // author typed, so it is reparsed and reformatted for the reader's locale
    // rather than echoed as stored — the same drift the eForms XML export
    // guards against by normalizing to the wire's own canonical separator.
    if (node.fieldType === "number" || node.fieldType === "amount") {
        const text = values
            .map((value) => formatAnswerNumber(value, locale))
            .join(multiValueSeparator);
        const companion = resolveCompanion(node, instancePath, answers, locale);

        return companion ? `${text} ${companion}` : text;
    }

    const options = resolveOptions(node, instancePath, answers);
    const text = values
        .map((value) => labelFor(value, options, locale))
        .join(multiValueSeparator);
    const companion = resolveCompanion(node, instancePath, answers, locale);

    return companion ? `${text} ${companion}` : text;
}

function formatAnswerNumber(value: string, locale: CultureType): string {
    const parsed = parseDecimalInput(value);

    return parsed === null ? value : formatDecimal(parsed, locale);
}

// An amount holds its currency, and a measure its unit, in a companion answer
// key. Both are meaningless printed apart from the number they qualify.
function resolveCompanion(
    node: PublicationFormNode,
    instancePath: string,
    answers: PublicationFormAnswers,
    locale: CultureType,
): string {
    const companion = node.currency ?? node.unit;

    if (!companion) {
        return "";
    }

    const values = toValues(
        answers.values[answerKey(companion.nodeId, instancePath)],
    );

    return values.length === 0
        ? ""
        : labelFor(values[0], companion.options, locale);
}

function resolveOptions(
    node: PublicationFormNode,
    instancePath: string,
    answers: PublicationFormAnswers,
): readonly PublicationFormOption[] {
    if (node.options) {
        return node.options;
    }

    if (node.nomenclature) {
        const cascadeFromNodeId = node.nomenclature.cascadeFromNodeId;
        const cascadeValues = cascadeFromNodeId
            ? toValues(
                  answers.values[answerKey(cascadeFromNodeId, instancePath)],
              )
            : [];

        return resolveNomenclatureOptions(
            node.nomenclature,
            cascadeValues[0] ?? "",
        );
    }

    if (node.referenceOptions) {
        return buildReferenceOptions(node.referenceOptions, answers);
    }

    return [];
}

// An answer whose option is gone — a codelist entry retired since the notice was
// filled — prints its raw code rather than disappearing, because the code is
// still what the notice says.
function labelFor(
    value: string,
    options: readonly PublicationFormOption[],
    locale: CultureType,
): string {
    return (
        options.find((option) => option.value === value)?.label[locale] ?? value
    );
}

function toValues(value: PublicationFormAnswerValue | undefined): string[] {
    if (!value) {
        return [];
    }

    const values = Array.isArray(value) ? value : [value];

    return values.map((item) => item.trim()).filter((item) => item.length > 0);
}
