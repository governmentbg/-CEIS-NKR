import type { PublicationFormFieldBinding } from "../../../../domain";
import { answerKey, parseAnswerKey } from "../../../../domain";
import { cn19InstancePath } from "../subtypes/cn-19.rows";
import { cn19Bindings } from "./cn-19.bindings";

const { lot: lotInstancePath } = cn19InstancePath;

// The one place the two opening notices differ in what the register fills: a
// prior information notice used as a call for competition has no tender or
// request deadline — subtype 14 forbids BT-131 and BT-1311 outright — and asks
// instead for the deadline to express interest, BT-630, which ЗК Приложение
// № 7, т. 10 asks for in the same words («срок или срокове за установяване на
// контакт с концедента с оглед на участие»). Dropped rather than left in: the
// shared serialization model would still emit an answer written for them.
const deadlineNodeIdsForbiddenBySubtype14: ReadonlySet<string> = new Set([
    "BT-131(d)-Lot",
    "BT-131(t)-Lot",
    "BT-1311(d)-Lot",
    "BT-1311(t)-Lot",
]);

function bindingNodeId(binding: PublicationFormFieldBinding): string {
    return "nodeId" in binding
        ? binding.nodeId
        : parseAnswerKey(binding.nodeKey).nodeId;
}

// Everything the concession notice binds, minus the deadline pair subtype 14
// forbids, plus the interest-expression deadline it requires. The shared part
// reads subtype 19's array rather than repeating it: the two notices describe
// the same procedure with the same business terms, and a copy would drift the
// first time one of them is corrected.
//
// The interest-expression deadline is the procedure's submission deadline for
// every procedure type, «Процедура за социални и други специфични услуги»
// included: the procedure runs as it does after a concession notice —
// submission until that deadline, then the commission — and the two-stage
// "interest, then invitation" model of a PIN call for competition is not
// modelled. BT-631 and BT-130 stay author-entered and optional for a concedent
// who designs such a second stage under ЗК чл. 52, ал. 3
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export const pinCfcSocial14Bindings: readonly PublicationFormFieldBinding[] = [
    ...cn19Bindings.filter(
        (binding) =>
            !deadlineNodeIdsForbiddenBySubtype14.has(bindingNodeId(binding)),
    ),
    {
        nodeKey: answerKey("BT-630(d)-Lot", lotInstancePath),
        sourceId: "procedure.interestExpressionDeadlineDate",
    },
    {
        nodeKey: answerKey("BT-630(t)-Lot", lotInstancePath),
        sourceId: "procedure.interestExpressionDeadlineTime",
    },
];
