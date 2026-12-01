import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey, repeatableInstanceKey } from "../../../../domain";

const rootInstancePath = "0";
const applicable = "applicable";
const notApplicable = "notApplicable";

type AnswerValues = Record<
    PublicationFormAnswerKey,
    PublicationFormAnswerValue
>;

// Section I is bound to the concedent rather than seeded from its profile, so a
// profile edit has nothing to re-apply here and the refresh handler that serves
// the notices never reaches this form.
export function buildConcessionExecutionInfoConcedentOrganizationValues(
    _organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {};
}

// The answers a new report starts from: the concessionaire as the register
// knows it, what the contract assigns for 3.3–3.5 with the matching
// applicability, and the programme total for 3.7.8. Every one of them stays
// editable — the specification wants values «актуални към края на отчетната
// година», which only the author knows — and Section I and the year are bound,
// not seeded (docs/adr/forms/concession-execution-info.md, «Seed»).
export function buildConcessionExecutionInfoInitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: AnswerValues = {};
    const repeatableInstances: Record<string, number> = {};
    const execution = seed.concessionExecution;

    if (!execution) {
        return { values, repeatableInstances };
    }

    setWhenPresent(values, "concessionaire.name", execution.concessionaireName);
    setWhenPresent(
        values,
        "concessionaire.registrationId",
        execution.concessionaireRegistrationData,
    );
    setWhenPresent(
        values,
        "concessionaire.nationality",
        execution.concessionaireNationality,
    );

    const worksVolume = clean(execution.worksVolume);
    seedAssignedGroup(
        values,
        repeatableInstances,
        "construction",
        worksVolume === ""
            ? []
            : [{ "construction.items.description": worksVolume }],
    );
    seedAssignedGroup(
        values,
        repeatableInstances,
        "services",
        execution.services.map((service) => ({
            "services.items.description": service.name,
            "services.items.cpvCode": service.cpvCode,
        })),
    );
    seedAssignedGroup(
        values,
        repeatableInstances,
        "businessActivities",
        execution.economicActivities.map((activity) => ({
            "businessActivities.items.description": activity.description,
        })),
    );

    setWhenPresent(
        values,
        "investmentProgram.totalContracted",
        execution.investmentProgramAmountEur,
    );

    return { values, repeatableInstances };
}

// Nothing the seed writes is the app's to keep: the bound nodes are locked by
// their bindings and every seeded value is the author's to correct.
export function buildConcessionExecutionInfoReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return [];
}

const entryConditionNodeIds = [
    "entryConditions.status",
    "entryConditions.fulfilled",
    "entryConditions.fulfilledDate",
] as const;

const objectTransferNodeIds = [
    "objectTransfer.applicability",
    "objectTransfer.date",
    "objectTransfer.inTime",
] as const;

// What a report restates from the concession's latest published report of an
// earlier year: 3.1 once the conditions precedent were fulfilled on a date — a
// fact that stays true in every later year — and 3.2 verbatim. Nothing else on
// the form describes more than the year it was filed for. Everything copied
// stays editable (docs/adr/forms/concession-execution-info.md, «Carry-over»).
export function buildConcessionExecutionInfoCarriedOverAnswers(
    previous: PublicationFormAnswers,
): PublicationFormInitialAnswers {
    const values: AnswerValues = {};
    const previousText = (nodeId: string): string =>
        firstText(previous.values[answerKey(nodeId)]);

    const conditionsFulfilledOnDate =
        previousText("entryConditions.status") === "exists" &&
        previousText("entryConditions.fulfilled") === "yes" &&
        previousText("entryConditions.fulfilledDate") !== "";

    for (const nodeId of [
        ...(conditionsFulfilledOnDate ? entryConditionNodeIds : []),
        ...objectTransferNodeIds,
    ]) {
        setWhenPresent(values, nodeId, previousText(nodeId));
    }

    return { values, repeatableInstances: {} };
}

// One of the 3.3–3.5 groups: the applicability radio answered from whether the
// register assigns anything, and one row per register entry underneath it. An
// unassigned group is «не е приложимо» with no rows, so the author is not shown
// an empty row for work the contract does not include.
function seedAssignedGroup(
    values: AnswerValues,
    repeatableInstances: Record<string, number>,
    groupId: string,
    rows: readonly Readonly<Record<string, string | undefined>>[],
): void {
    values[answerKey(`${groupId}.applicable`)] =
        rows.length > 0 ? applicable : notApplicable;

    if (rows.length === 0) {
        return;
    }

    repeatableInstances[
        repeatableInstanceKey(`${groupId}.items`, rootInstancePath)
    ] = rows.length;

    rows.forEach((row, index) => {
        for (const [nodeId, value] of Object.entries(row)) {
            setWhenPresent(
                values,
                nodeId,
                value,
                `${rootInstancePath}.${index}`,
            );
        }
    });
}

function setWhenPresent(
    values: AnswerValues,
    nodeId: string,
    value: string | undefined,
    instancePath: string = rootInstancePath,
): void {
    const cleaned = clean(value);

    if (cleaned !== "") {
        values[answerKey(nodeId, instancePath)] = cleaned;
    }
}

function firstText(value: PublicationFormAnswerValue | undefined): string {
    if (value === undefined) {
        return "";
    }

    if (Array.isArray(value)) {
        return value.map(clean).find((entry) => entry !== "") ?? "";
    }

    return clean(value);
}

function clean(value: string | undefined): string {
    return value?.trim() ?? "";
}
