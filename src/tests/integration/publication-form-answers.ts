import {
    countries,
    cpvCodes,
    districts,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    evaluatePublicationFormRules,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    type PublicationFormNode,
    type PublicationFormSchema,
    parseAnswerKey,
} from "@/building-blocks/publication-forms-shared/domain";

// Fills a Bulgarian publication form the way an author would, for tests that
// need a form the rules pass rather than a form with particular answers. Shared
// by every bg form's specs: the rule evaluator is the same for all of them, and
// a second copy of this loop drifting from the first is a test that silently
// stops proving what it claims.
const seededSettlement = settlements.all[0];
const seededMunicipality = municipalities.getById(
    seededSettlement.municipalityId,
);
const seededDistrict = seededMunicipality?.districtId ?? districts.all[0].id;
const seededCpv = cpvCodes.all[0];
const seededNutsCode = nutsCodes.all[0];
const seededCountry = countries.all[0];

export function isoDate(value: Date): string {
    return value.toISOString().slice(0, 10);
}

function nomenclatureValue(node: PublicationFormNode): string {
    switch (node.nomenclature?.source) {
        case "country":
            return seededCountry.id;
        case "cpv":
            return seededCpv.id;
        case "nuts":
            return seededNutsCode.id;
        case "district":
            return seededDistrict;
        case "municipality":
            return seededSettlement.municipalityId;
        case "settlement":
            return seededSettlement.id;
        default:
            return node.options?.[0]?.value ?? "";
    }
}

// A value the node accepts, chosen to reveal as little further input as
// possible: an option pair answers "no" where it has one, so a completed form
// stays the smallest one the rules allow.
function valueForNode(node: PublicationFormNode): PublicationFormAnswerValue {
    const minLength = node.constraints?.minLength ?? 1;
    const maxLength = node.constraints?.maxLength;

    switch (node.fieldType) {
        case "radio":
        case "select":
            return (
                node.options?.find((option) => option.value === "no")?.value ??
                node.options?.[0]?.value ??
                ""
            );
        case "multiselect":
            return [node.options?.[0]?.value ?? ""];
        case "combobox":
            return nomenclatureValue(node);
        case "checkbox":
            return "true";
        case "number": {
            // A zero minimum still has to clear the required check, which reads
            // "0" as an unanswered field.
            const min = node.constraints?.min ?? 1;

            return String(min > 0 ? min : 1);
        }
        case "date":
            return isoDate(new Date());
        case "time":
            return "17:00";
        case "url":
            return "https://example.bg/concession";
        default: {
            // A pattern is the tightest constraint a text node can carry, and
            // filler text satisfies none of them, so the known ones answer
            // themselves. An unrecognised pattern falls through and surfaces as
            // a completion failure rather than a silently wrong answer.
            const pattern = node.constraints?.pattern;

            if (pattern) {
                return patternedTextValue(pattern);
            }

            const filler = "Данни за концесията".repeat(
                Math.ceil(minLength / "Данни за концесията".length),
            );

            return maxLength ? filler.slice(0, maxLength) : filler;
        }
    }
}

// The patterns the Bulgarian award notices actually declare. Matched on the
// pattern itself rather than the node id, so a second form reusing the same
// constraint is answered without another entry here.
function patternedTextValue(pattern: string): string {
    if (pattern.includes("@")) {
        return "concessionaire@example.bg";
    }

    throw new Error(
        `No test value is defined for the text pattern ${pattern}.`,
    );
}

// Answers every field the evaluator reports as missing, round after round,
// because answering one field can reveal the next. Issues that name no field
// are the form-level rules, which the caller answers up front — no per-field
// issue ever points at them, so the loop alone would never satisfy them.
export function completeAnswers(
    schema: PublicationFormSchema,
    initialAnswers: PublicationFormAnswers,
    formLevelAnswers: Record<string, PublicationFormAnswerValue> = {},
): PublicationFormAnswers {
    let answers: PublicationFormAnswers = {
        ...initialAnswers,
        values: { ...initialAnswers.values, ...formLevelAnswers },
    };

    for (let round = 0; round < 10; round += 1) {
        const report = evaluatePublicationFormRules(schema, answers);

        if (report.passed) {
            return answers;
        }

        const values = { ...answers.values };
        for (const issue of report.issues) {
            if (!issue.nodeKey) {
                continue;
            }

            const node = schema.nodes[parseAnswerKey(issue.nodeKey).nodeId];

            if (node && !node.readOnly) {
                values[issue.nodeKey] = valueForNode(node);
            }
        }

        answers = { ...answers, values };
    }

    throw new Error(
        `The form could not be completed: ${evaluatePublicationFormRules(
            schema,
            answers,
        )
            .issues.map((issue) => `${issue.ruleId} ${issue.nodeKey ?? ""}`)
            .join(", ")}`,
    );
}
