import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
} from "./publication-form-answers";
import type { PublicationFormPageLayout } from "./publication-form-page-layout";
import type { PublicationFormSchema } from "./publication-form-schema";

export type PublicationFormBoundFieldSource =
    | "basicData"
    | "concedentContactDetails"
    | "concedentName"
    | "openingDecision";

export interface PublicationFormVisualModel {
    readonly schema: PublicationFormSchema;
    readonly pageLayout: PublicationFormPageLayout;
    readonly answers: PublicationFormAnswers;
    // The answers the app owns and the editor therefore locks, keyed per
    // instance: the same node is locked in the row the app filled and editable
    // in one it left to the author — the winner organisation's address, say,
    // where only its name comes from the register.
    readonly readOnlyNodeKeys: readonly PublicationFormAnswerKey[];
    readonly boundFieldSources: Readonly<
        Partial<
            Record<PublicationFormAnswerKey, PublicationFormBoundFieldSource>
        >
    >;
}
