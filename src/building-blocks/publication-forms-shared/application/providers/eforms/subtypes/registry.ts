import { can32Subtype } from "./can-32";
import { canModif40Subtype } from "./can-modif-40";
import { canSocial35Subtype } from "./can-social-35";
import { cn19Subtype } from "./cn-19";
import type { EformsSubtypeDescriptor } from "./eforms-subtype";
import { pinCfcSocial14Subtype } from "./pin-cfc-social-14";

const descriptors: readonly EformsSubtypeDescriptor[] = [
    cn19Subtype,
    pinCfcSocial14Subtype,
    can32Subtype,
    canSocial35Subtype,
    canModif40Subtype,
];

const byFormKey: ReadonlyMap<string, EformsSubtypeDescriptor> = new Map(
    descriptors.map((descriptor) => [descriptor.formKey, descriptor]),
);

export function findEformsSubtype(
    formKey: string,
): EformsSubtypeDescriptor | undefined {
    return byFormKey.get(formKey);
}

export function listEformsSubtypes(): readonly EformsSubtypeDescriptor[] {
    return descriptors;
}
