import type { PublicationFormFieldBinding } from "../../../../domain";
import { answerKey } from "../../../../domain";
import { can32InstancePath } from "../subtypes/can-32.rows";

const {
    lot: lotInstancePath,
    previousNotice: previousNoticeInstancePath,
    winnerOrganization: winnerOrganizationInstancePath,
    winnerOrganizationIdentifier: winnerOrganizationIdentifierInstancePath,
    settledContract: settledContractInstancePath,
    lotTender: lotTenderInstancePath,
    lotResult: lotResultInstancePath,
} = can32InstancePath;

const reviewDeadlineDescription =
    "Жалби се подават до КЗК в 10-дневен срок от уведомяването, съгласно чл. 197 ЗК.";

// The concession's object is a Bulgarian site by definition — the register
// records national concessions only — so the place of performance's country is
// fixed while its region and settlement come from the register entry.
const placeOfPerformanceCountry = "BGR";

// The register keeps the contract term in months, so the lot states a duration
// period rather than an end date. BT-36-Lot is forbidden only when both a start
// and an end date are present, so a start date plus a period is a valid pairing.
const contractDurationUnit = "MONTH";

// An award notice announces a concluded concession, so a winner was chosen. The
// alternatives in `winner-selection-status` describe an unfinished or abandoned
// competition, neither of which can reach this notice.
const winnerSelectionStatus = "selec-w";

// Everything the register itself holds about the concession it announces, plus
// the facts only the procedure has. Each entry either names a source id the
// concession binding resolver answers or states a constant; the author fills
// what no source covers — the user-revenue term and the value-method description
// (BT-162, BT-163), the GPA coverage statement (BT-115-Lot) and the
// received-submission counts, none of which the model records.
//
// BT-160-Tender is author-entered by decision rather than for want of a column:
// the register holds the payments from the concedent as the nullable
// `concessionPaymentsEur`, because a concession may owe none, while this notice
// requires BT-160 answered. Binding it would lock a required field empty for
// exactly those concessions, or force a null to publish as a zero nobody stated.
//
// The CPV classification, the announced value and the place of performance moved
// onto the concession, so these bindings read the register's own columns where
// they once read the procedure's. That was free here and is not on the Bulgarian
// award notices: their source ids live inside a frozen definition version, so
// there the historical `procedure.*` names stayed and the resolver re-pointed
// instead (docs/adr/0013-concession-amendment-publication-forms.md).
export const can32Bindings: readonly PublicationFormFieldBinding[] = [
    {
        nodeKey: answerKey("BT-21-Procedure"),
        sourceId: "concession.concessionName",
    },
    {
        nodeKey: answerKey("BT-24-Procedure"),
        sourceId: "concession.subjectShortDescription",
    },
    {
        nodeKey: answerKey("BT-23-Procedure"),
        sourceId: "concession.contractNature",
    },
    {
        nodeKey: answerKey("BT-27-Procedure"),
        sourceId: "concession.estimatedValueEur",
    },
    { nodeKey: answerKey("BT-27-Procedure-Currency"), constant: "EUR" },
    { nodeKey: answerKey("BT-26(m)-Procedure"), constant: "cpv" },
    {
        nodeKey: answerKey("BT-262-Procedure"),
        sourceId: "concession.mainCpvCode",
    },
    {
        nodeKey: answerKey("BT-105-Procedure"),
        sourceId: "procedure.procedureTypeCode",
    },
    {
        sectionId: "GR-Procedure-Scope-AdditionalClassification",
        parentInstancePath: "0",
        nodeId: "BT-263-Procedure",
        sourceId: "concession.additionalCpvCodes",
        constants: { "BT-26(a)-Procedure": "cpv" },
    },
    // The procedure-level place-of-performance group asks the same question as
    // the lot's below and binds the same register sites, rather than the free
    // text the procedure's own concession notice once seeded here: that notice
    // is the procedure author's own courtesy prefill, not a fact this app owns,
    // while the register's site list is.
    {
        sectionId: "GR-Procedure-PlaceOfPerformance",
        parentInstancePath: "0",
        nodeId: "BT-5131-Procedure",
        sourceId: "concession.placeSettlementNames",
        constants: { "BT-5141-Procedure": placeOfPerformanceCountry },
    },
    {
        sectionId: "GR-Procedure-PlaceOfPerformance",
        parentInstancePath: "0",
        nodeId: "BT-5071-Procedure",
        sourceId: "concession.placeNutsLvl3Codes",
        omitWhenEmpty: true,
    },
    // The concession notice this award notice follows, cited by the publication
    // number TED assigned it. OPP-090 also accepts a BT-701 identifier, but only
    // with the notice-version suffix appended, which the link row does not hold.
    // Omitted when empty: a concession awarded directly under Приложение № 4 has
    // no concession notice to cite (docs/adr/0023-zk-annex4-exception-concessions.md).
    {
        nodeKey: answerKey("OPP-090-Procedure", previousNoticeInstancePath),
        sourceId: "procedure.previousNoticePublicationNumber",
        omitWhenEmpty: true,
    },

    {
        nodeKey: answerKey("BT-21-Lot", lotInstancePath),
        sourceId: "concession.concessionName",
    },
    {
        nodeKey: answerKey("BT-24-Lot", lotInstancePath),
        sourceId: "concession.lotDescription",
    },
    {
        nodeKey: answerKey("BT-23-Lot", lotInstancePath),
        sourceId: "concession.contractNature",
    },
    {
        nodeKey: answerKey("BT-262-Lot", lotInstancePath),
        sourceId: "concession.mainCpvCode",
    },
    { nodeKey: answerKey("BT-26(m)-Lot", lotInstancePath), constant: "cpv" },
    {
        nodeKey: answerKey("BT-27-Lot", lotInstancePath),
        sourceId: "concession.estimatedValueEur",
    },
    {
        nodeKey: answerKey("BT-27-Lot-Currency", lotInstancePath),
        constant: "EUR",
    },
    {
        sectionId: "GR-Lot-Scope-AdditionalClassification",
        parentInstancePath: lotInstancePath,
        nodeId: "BT-263-Lot",
        sourceId: "concession.additionalCpvCodes",
        constants: { "BT-26(a)-Lot": "cpv" },
    },
    {
        nodeKey: answerKey("BT-536-Lot", lotInstancePath),
        sourceId: "concession.contractStartsOn",
    },
    {
        nodeKey: answerKey("BT-36-Lot", lotInstancePath),
        sourceId: "concession.contractDurationMonths",
    },
    {
        nodeKey: answerKey("BT-36-Lot-Unit", lotInstancePath),
        constant: contractDurationUnit,
    },
    {
        nodeKey: answerKey("BT-99-Lot", lotInstancePath),
        constant: reviewDeadlineDescription,
    },
    // One place-of-performance row per site the register holds, exactly as the
    // register orders them; the country rides each row as a constant. A bound
    // repeatable group hides add and remove, so the notice cannot state a site
    // the register does not hold.
    {
        sectionId: "GR-Lot-PlaceOfPerformance",
        parentInstancePath: lotInstancePath,
        nodeId: "BT-5131-Lot",
        sourceId: "concession.placeSettlementNames",
        constants: { "BT-5141-Lot": placeOfPerformanceCountry },
    },
    // The NUTS code rides the register-bound rows above, but eForms accepts
    // only the nuts-lvl3 codelist while the register lets the author pick any
    // level. A coarser register code resolves empty for its row, and the field
    // — required once the country is stated — then falls back to the author
    // for that row instead of locking the notice out of submission.
    {
        sectionId: "GR-Lot-PlaceOfPerformance",
        parentInstancePath: lotInstancePath,
        nodeId: "BT-5071-Lot",
        sourceId: "concession.placeNutsLvl3Codes",
        omitWhenEmpty: true,
    },
    {
        nodeKey: answerKey("BT-60-Lot", lotInstancePath),
        sourceId: "concession.euFundedCode",
    },

    // The concessionaire, as the notice's winning organisation: the name and the
    // registration data the concessionaire-selection decision awarded it. The
    // nationality stays the author's — the register now keeps it as an ISO
    // alpha-3 country code, but binding it onto the winner's country is a TED
    // behaviour change this notice has not been validated for. A binding locks
    // the answer it computes rather than the node, so the concedent's and the
    // review body's own identifiers, which no source fills, stay editable.
    {
        nodeKey: answerKey(
            "BT-500-Organization-Company",
            winnerOrganizationInstancePath,
        ),
        sourceId: "concession.concessionaireName",
    },
    {
        nodeKey: answerKey(
            "BT-501-Organization-Company",
            winnerOrganizationIdentifierInstancePath,
        ),
        sourceId: "concession.concessionaireRegistrationData",
    },

    {
        nodeKey: answerKey("BT-161-NoticeResult"),
        sourceId: "concession.contractValueEur",
    },
    { nodeKey: answerKey("BT-161-NoticeResult-Currency"), constant: "EUR" },
    {
        nodeKey: answerKey("BT-145-Contract", settledContractInstancePath),
        sourceId: "concession.contractSignedOn",
    },
    {
        nodeKey: answerKey("BT-1451-Contract", settledContractInstancePath),
        sourceId: "concession.awardDecisionDate",
    },
    {
        nodeKey: answerKey("BT-720-Tender", lotTenderInstancePath),
        sourceId: "concession.contractValueEur",
    },
    {
        nodeKey: answerKey("BT-720-Tender-Currency", lotTenderInstancePath),
        constant: "EUR",
    },
    {
        nodeKey: answerKey("BT-142-LotResult", lotResultInstancePath),
        constant: winnerSelectionStatus,
    },
];
