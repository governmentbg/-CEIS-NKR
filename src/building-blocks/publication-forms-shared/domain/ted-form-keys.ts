// The eForms subtypes this register publishes, keyed by family and subtype id.
// The two light-regime notices carry the regime in the key, as the SDK's own
// notice-type names do: `pin-cfc-social` opens a social-services concession
// above the European threshold and `can-social` awards it, where every other
// concession above the threshold takes the standard-regime pair cn-19 / can-32
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
export const TedPublicationFormKey = {
    ConcessionNotice: "ted:cn-19",
    PriorInformationNotice: "ted:pin-cfc-social-14",
    ConcessionAwardNotice: "ted:can-32",
    ConcessionLightRegimeAwardNotice: "ted:can-social-35",
    ConcessionAmendmentNotice: "ted:can-modif-40",
} as const;

export type TedPublicationFormKey =
    (typeof TedPublicationFormKey)[keyof typeof TedPublicationFormKey];
