import { BgPublicationFormKey } from "./bg-form-keys";

// The forms that publish nowhere: stored, finalized and exported like any other
// publication form, but never sent to a counterparty and never shown to the
// public. The fact is a pure function of the form key, shared as a set so the
// anonymous read models can exclude these forms without importing a module
// (docs/adr/0014-zpb-zv-concession-lot-forms.md).
export const internalOnlyPublicationFormKeys: ReadonlySet<string> = new Set([
    BgPublicationFormKey.ZpbOpenConcessionLot,
    BgPublicationFormKey.ZvOpenConcessionLot,
    BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
]);

export function isInternalOnlyPublicationFormKey(formKey: string): boolean {
    return internalOnlyPublicationFormKeys.has(formKey);
}
