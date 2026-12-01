import { str } from "@/building-blocks/application/localization-client";
import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared/domain";

// Turns a provider validation report into the `ResultError` the form renderer
// already understands, so CVS/zod issues light up the same inline field errors
// and per-page badges as ordinary form validation. Only issues resolved to a
// node key can render inline; the rest stay visible in the report summary. An
// issue that carries a message keyword is shown translated — the raw message is
// the external validator's own wording, kept for the issues that have none.
export function toValidationFormError(
    report: PublicationFormValidationReport,
): ResultError | null {
    const issues = report.issues
        .filter((issue) => issue.nodeKey)
        .map((issue) => ({
            path: [issue.nodeKey as string],
            messageKeyword:
                issue.messageKey ?? toDisplayMessage(issue.rawMessage),
        }));

    if (issues.length === 0) {
        return null;
    }

    return {
        kind: failureKind.validation,
        messageKeyword: str.procedures.publication.invalid,
        issues,
    };
}

// CVS messages are external validation data shown verbatim (the translator
// passes unknown strings through unchanged). The field-error translator treats a
// literal `|` as a keyword/placeholder separator, so it is neutralised to avoid
// truncating the message.
function toDisplayMessage(rawMessage: string): string {
    return rawMessage.replaceAll("|", "/");
}
