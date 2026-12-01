import type {
    PublicationFormAnswerKey,
    PublicationFormCorrigendumSeedData,
} from "../../../../domain";
import { answerKey } from "../../../../domain";

// The change-corrig-justification code used when a concedent republishes its own
// notice as a corrigendum: a buyer-authored correction. BT-140-notice is a
// read-only, app-owned field, and the code comes from a TED codelist, so the
// eForms provider supplies it rather than taking it from the caller.
export const buyerCorrectionChangeReasonCode = "cor-buy";

// Notice-level Change answers that turn any eForms notice into a corrigendum.
// BT-758-notice reveals the GR-Change section (compile-notice-schema gates it on
// this field's presence) and points TED at the notice being changed; BT-140 is
// the mandatory, read-only reason code. Both are notice-level (instance path
// "0"), so this is shared across every eForms subtype rather than per-form.
export function buildCorrigendumChangeValues(
    corrigendum: PublicationFormCorrigendumSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("BT-758-notice")]:
            corrigendum.changedNoticeVersionIdentifier,
        [answerKey("BT-140-notice")]: buyerCorrectionChangeReasonCode,
    };
}
