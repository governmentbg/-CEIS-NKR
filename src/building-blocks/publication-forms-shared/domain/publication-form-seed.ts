import type {
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
} from "./publication-form-answers";

export interface ConcedentOrganizationTouchPointSeedData {
    readonly serviceName?: string;
    // A nomenclature id, not a name: the Bulgarian notice offers this address
    // through settlement and NUTS pickers.
    readonly settlementId?: string;
    readonly nutsCode?: string;
    readonly postCode?: string;
    readonly streetAddress?: string;
    readonly email?: string;
    readonly websiteUrl?: string;
    readonly phoneNumber?: string;
    readonly faxNumber?: string;
}

export interface ConcedentOrganizationSeedData {
    readonly name: string;
    readonly cityName?: string;
    readonly nutsCode?: string;
    readonly postCode?: string;
    readonly streetAddress?: string;
    readonly email?: string;
    readonly websiteUrl?: string;
    readonly phoneNumber?: string;
    readonly faxNumber?: string;
    readonly touchPoint?: ConcedentOrganizationTouchPointSeedData;
}

// The change data that turns a notice into a corrigendum: the reference to the
// publication being corrected, and nothing else. Whatever a family's change
// block holds beyond that reference is the provider's own — the eForms Change
// section supplies its reason code itself. Passed to `createCorrigendumForm`,
// which overlays it onto the previous publication's answers via the provider.
export interface PublicationFormCorrigendumSeedData {
    // Identifies the version of the notice being changed: BT-758-notice on the
    // eForms side, where it also reveals the Change section and links the
    // corrigendum back in TED.
    readonly changedNoticeVersionIdentifier: string;
}

// The concession facts a yearly execution-information report starts from:
// the concessionaire as the register knows it and what the contract obliges.
// Every value is editable once seeded — the specification wants the values
// «актуални към края на отчетната година», which only the author knows.
// Declared here for the provider's seed to consume; the seed itself lands with
// the full form (docs/adr/0026-concession-execution-info-forms.md).
export interface ConcessionExecutionSeedData {
    readonly concessionaireName?: string;
    readonly concessionaireRegistrationData?: string;
    // An alpha-3 country code.
    readonly concessionaireNationality?: string;
    readonly worksVolume?: string;
    readonly services: readonly {
        readonly name: string;
        readonly cpvCode: string;
    }[];
    readonly economicActivities: readonly { readonly description: string }[];
    readonly investmentProgramAmountEur?: string;
}

// How an amendment notice identifies the concession it changes, for a law whose
// basic data no longer holds these facts: the values the earlier published
// notices stated, seeded once so the amendment can still correct them
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
export interface ConcessionIdentificationSeedData {
    readonly awardDecisionNumber?: string;
    // An ISO date, yyyy-MM-dd.
    readonly awardDecisionDate?: string;
    readonly subjectShortDescription?: string;
    readonly mainCpvCode?: string;
    readonly additionalCpvCodes?: readonly string[];
    // The notice's own yes/no code.
    readonly euFundedProject?: string;
    readonly euProjectInformation?: string;
}

export interface PublicationFormSeed {
    readonly concedentOrganization?: ConcedentOrganizationSeedData;
    readonly concessionExecution?: ConcessionExecutionSeedData;
    readonly concessionIdentification?: ConcessionIdentificationSeedData;
    // The version of the notice this one follows, when the form cites it:
    // BT-1501(n)-Contract on an eForms contract-modification notice. A fact
    // about the notice rather than about its subject — a register entry
    // accumulates several notices, each citing its own predecessor — so it is
    // seeded once at creation instead of bound from a source, which would
    // re-resolve every one of them to whichever notice is the latest today.
    readonly previousNoticeVersionIdentifier?: string;
    // The legal ground of the change the notice announces, as the eForms
    // `modification-justification` code BT-200-Contract states: a fact recorded
    // on the publication row at creation, where it selected the form key, so it
    // is seeded from that decision instead of asked again — an author-entered
    // code could contradict the recorded ground that routed the notice.
    readonly modificationJustificationCode?: string;
}

export interface PublicationFormInitialAnswers {
    readonly values: Record<
        PublicationFormAnswerKey,
        PublicationFormAnswerValue
    >;
    readonly repeatableInstances: Record<string, number>;
}
