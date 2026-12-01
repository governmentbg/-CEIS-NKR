import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";

// The Приложение № 4 Формуляр has no grantor block and no statutory constants,
// so the app seeds nothing and locks nothing beyond the answers the bindings
// fill from the register (docs/adr/forms/zk-annex4-open-concession-lot.md).
export function buildZkAnnex4OpenConcessionLotConcedentOrganizationValues(
    _organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {};
}

export function buildZkAnnex4OpenConcessionLotInitialAnswers(
    _seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    return { values: {}, repeatableInstances: {} };
}

export function buildZkAnnex4OpenConcessionLotReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    return [];
}
