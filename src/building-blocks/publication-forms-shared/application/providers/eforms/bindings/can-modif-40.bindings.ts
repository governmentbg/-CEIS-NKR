import type { PublicationFormFieldBinding } from "../../../../domain";
import { answerKey, parseAnswerKey } from "../../../../domain";
import {
    canModif40Identifier,
    canModif40InstancePath,
} from "../subtypes/can-modif-40.rows";
import { can32Bindings } from "./can-32.bindings";

const { contractModification: contractModificationInstancePath } =
    canModif40InstancePath;

// The single settled contract the modification is about — the same CON row the
// result section already describes, referenced by the identifier the app assigns
// it. There is one concession contract, so the reference is a constant rather
// than a choice.
const modifiedContractIdentifier = canModif40Identifier.settledContract;

// The nodes subtype 32 binds that subtype 40 does not lay out at all. A
// modification notice restates what the concession is, not how it was competed,
// so the procedure's estimated value and type, the reference to the preceding
// notice and the lot's own estimated value and winner-selection status have no
// place in it — the notice cites its predecessor through BT-1501(n)-Contract
// instead of OPP-090-Procedure.
//
// They are dropped rather than left in: the eForms serialization model is the
// union over every vendored subtype, so an answer written for one of these would
// still be emitted into the XML and TED would reject the notice for carrying a
// field its own notice type forbids.
const nodeIdsNotLaidOutBySubtype40: ReadonlySet<string> = new Set([
    "BT-27-Procedure",
    "BT-27-Procedure-Currency",
    "BT-105-Procedure",
    "OPP-090-Procedure",
    "BT-27-Lot",
    "BT-27-Lot-Currency",
    "BT-142-LotResult",
]);

function bindingNodeId(binding: PublicationFormFieldBinding): string {
    return "nodeId" in binding
        ? binding.nodeId
        : parseAnswerKey(binding.nodeKey).nodeId;
}

// Everything the concession award notice already binds, restricted to what this
// notice carries, plus the modification section's reference to the contract being
// changed. The notice being changed is the section's other app-owned value and is
// seeded rather than bound: it is a fact about this notice rather than about the
// concession, so a per-concession resolver cannot answer it — see
// `can-modif-40.seed.ts`.
//
// The shared half reads subtype 32's array rather than repeating it: the two
// notices describe the same concession with the same business terms, they are
// published by the same concession days or years apart, and a copy would drift
// silently the first time one of them is corrected — which would be the register
// contradicting itself across its own history. The exclusion set above is the
// exact statement of where the two notices differ.
//
// The author fills the modification's own account of the change: the
// justification description BT-201-Contract, the prose change description
// BT-202-Contract and any changed-section references. BT-202 is deliberately not
// generated from the amendment's change set — a natural-language paragraph
// published in the Official Journal is not something this register composes on
// the author's behalf. The justification code BT-200-Contract is not the
// author's: the ground was chosen when the notice was created and recorded on
// its publication row, so it is seeded from there and locked — see
// `can-modif-40.seed.ts` — leaving no way for the notice to state a ground the
// register's routing decision did not.
export const canModif40Bindings: readonly PublicationFormFieldBinding[] = [
    ...can32Bindings.filter(
        (binding) => !nodeIdsNotLaidOutBySubtype40.has(bindingNodeId(binding)),
    ),
    {
        nodeKey: answerKey(
            "BT-1501(c)-Contract",
            contractModificationInstancePath,
        ),
        constant: modifiedContractIdentifier,
    },
];
