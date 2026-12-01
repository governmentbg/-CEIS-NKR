import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormFieldBinding,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";

export interface EformsSubtypeDescriptor {
    readonly formKey: string;
    readonly noticeId: string;
    readonly title: string;
    // The UBL document root the notice serializes into, which follows the
    // subtype's form type: a competition notice is a ContractNotice, a result
    // notice a ContractAwardNotice. It also fixes the document's default
    // namespace, so it cannot be chosen independently of the subtype.
    readonly ublRootElement: string;
    // The header values TED reads to select the notice type, keyed by node id.
    // Fixed by the subtype and never entered by the author.
    readonly noticeHeader: Readonly<Record<string, string>>;
    // Repeatable sections whose leading rows stand for fixed entities this
    // subtype seeds, keyed by section id. Those rows are the app's, so the editor
    // neither removes nor renumbers them.
    readonly structuralInstanceCounts: Readonly<Record<string, number>>;
    readonly bindings: readonly PublicationFormFieldBinding[];
    readonly buildInitialAnswers: (
        seed: PublicationFormSeed,
    ) => PublicationFormInitialAnswers;
    readonly buildReadOnlyNodeKeys: () => readonly PublicationFormAnswerKey[];
    readonly buildConcedentOrganizationValues: (
        organization: ConcedentOrganizationSeedData,
    ) => Record<PublicationFormAnswerKey, string>;
}
