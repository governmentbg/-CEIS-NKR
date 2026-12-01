import type { PublicationFormFieldBinding } from "../../../../domain";
import { answerKey } from "../../../../domain";
import { cn19InstancePath } from "../subtypes/cn-19.rows";

const {
    lot: lotInstancePath,
    lotPlaceOfPerformance: lotPlaceOfPerformanceInstancePath,
    procedurePlaceOfPerformance: procedurePlaceOfPerformanceInstancePath,
} = cn19InstancePath;

const reviewDeadlineDescription =
    "Жалби се подават до КЗК в 10-дневен срок от уведомяването, съгласно чл. 197 ЗК.";

// The concession's object is a Bulgarian site by definition — the register
// records national concessions only — so the place of performance's country is
// fixed while its region and settlement come from the register entry.
const placeOfPerformanceCountry = "BGR";

// The register keeps the maximum concession term in months, so the lot states
// a duration period rather than start and end dates.
const concessionDurationUnit = "MONTH";

export const cn19Bindings: readonly PublicationFormFieldBinding[] = [
    {
        nodeKey: answerKey("BT-21-Procedure"),
        sourceId: "procedure.concessionName",
    },
    {
        nodeKey: answerKey("BT-24-Procedure"),
        sourceId: "procedure.subjectShortDescription",
    },
    {
        nodeKey: answerKey("BT-27-Procedure"),
        sourceId: "procedure.estimatedValueEur",
    },
    { nodeKey: answerKey("BT-27-Procedure-Currency"), constant: "EUR" },
    { nodeKey: answerKey("BT-262-Procedure"), sourceId: "procedure.cpvMain" },
    { nodeKey: answerKey("BT-26(m)-Procedure"), constant: "cpv" },
    {
        nodeKey: answerKey("BT-23-Procedure"),
        sourceId: "procedure.contractNature",
    },
    {
        nodeKey: answerKey("BT-105-Procedure"),
        sourceId: "procedure.procedureType",
    },
    {
        sectionId: "GR-Procedure-Scope-AdditionalClassification",
        parentInstancePath: "0",
        nodeId: "BT-263-Procedure",
        sourceId: "procedure.cpvAdditional",
        constants: { "BT-26(a)-Procedure": "cpv" },
    },
    // The procedure-level place group asks the same question as the lot's
    // below and binds the same register location, rather than the free text
    // this group has been left to the author for.
    {
        sectionId: "GR-Procedure-PlaceOfPerformance",
        parentInstancePath: "0",
        nodeId: "BT-5131-Procedure",
        sourceId: "procedure.objectLocationSettlementNames",
        constants: { "BT-5141-Procedure": placeOfPerformanceCountry },
    },
    {
        nodeKey: answerKey(
            "BT-5071-Procedure",
            procedurePlaceOfPerformanceInstancePath,
        ),
        sourceId: "procedure.objectNutsLvl3Code",
        omitWhenEmpty: true,
    },
    {
        nodeKey: answerKey("BT-21-Lot", lotInstancePath),
        sourceId: "procedure.concessionName",
    },
    {
        nodeKey: answerKey("BT-24-Lot", lotInstancePath),
        sourceId: "procedure.lotDescription",
    },
    {
        nodeKey: answerKey("BT-23-Lot", lotInstancePath),
        sourceId: "procedure.contractNature",
    },
    {
        nodeKey: answerKey("BT-262-Lot", lotInstancePath),
        sourceId: "procedure.cpvMain",
    },
    { nodeKey: answerKey("BT-26(m)-Lot", lotInstancePath), constant: "cpv" },
    {
        nodeKey: answerKey("BT-27-Lot", lotInstancePath),
        sourceId: "procedure.estimatedValueEur",
    },
    {
        nodeKey: answerKey("BT-27-Lot-Currency", lotInstancePath),
        constant: "EUR",
    },
    // One place-of-performance row per location the register holds — today
    // exactly one, the concession object's settlement; the country rides the
    // row as a constant. A bound repeatable group hides add and remove, so the
    // notice cannot state a place the register does not hold.
    {
        sectionId: "GR-Lot-PlaceOfPerformance",
        parentInstancePath: lotInstancePath,
        nodeId: "BT-5131-Lot",
        sourceId: "procedure.objectLocationSettlementNames",
        constants: { "BT-5141-Lot": placeOfPerformanceCountry },
    },
    // The NUTS code rides the register-bound row above, but eForms accepts
    // only the nuts-lvl3 codelist while the register lets the author pick any
    // level. A coarser register code resolves empty, and the field — required
    // once the country is stated — then falls back to the author instead of
    // locking the notice out of submission.
    {
        nodeKey: answerKey("BT-5071-Lot", lotPlaceOfPerformanceInstancePath),
        sourceId: "procedure.objectNutsLvl3Code",
        omitWhenEmpty: true,
    },
    {
        nodeKey: answerKey("BT-36-Lot", lotInstancePath),
        sourceId: "procedure.maxDurationMonths",
    },
    {
        nodeKey: answerKey("BT-36-Lot-Unit", lotInstancePath),
        constant: concessionDurationUnit,
    },
    {
        nodeKey: answerKey("BT-60-Lot", lotInstancePath),
        sourceId: "procedure.euFundedCode",
    },
    {
        nodeKey: answerKey("BT-6140-Lot", `${lotInstancePath}.0`),
        sourceId: "procedure.euProjectInfo",
    },
    {
        nodeKey: answerKey("BT-131(d)-Lot", lotInstancePath),
        sourceId: "procedure.tenderSubmissionDeadlineDate",
    },
    {
        nodeKey: answerKey("BT-131(t)-Lot", lotInstancePath),
        sourceId: "procedure.tenderSubmissionDeadlineTime",
    },
    {
        nodeKey: answerKey("BT-1311(d)-Lot", lotInstancePath),
        sourceId: "procedure.requestSubmissionDeadlineDate",
    },
    {
        nodeKey: answerKey("BT-1311(t)-Lot", lotInstancePath),
        sourceId: "procedure.requestSubmissionDeadlineTime",
    },
    {
        nodeKey: answerKey("BT-99-Lot", lotInstancePath),
        constant: reviewDeadlineDescription,
    },
    {
        sectionId: "GR-Lot-Scope-AdditionalClassification",
        parentInstancePath: lotInstancePath,
        nodeId: "BT-263-Lot",
        sourceId: "procedure.cpvAdditional",
        constants: { "BT-26(a)-Lot": "cpv" },
    },
];
