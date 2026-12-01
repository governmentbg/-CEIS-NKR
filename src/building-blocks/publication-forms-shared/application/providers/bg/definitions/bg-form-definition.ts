import type {
    PublicationFormFieldBinding,
    PublicationFormPageLayout,
    PublicationFormSchema,
} from "../../../../domain";

// One authored definition version, as emitted by `pnpm bg:generate`. Every
// version ever used is retained and each form row pins its own, so a notice
// published years ago still renders against the definition it was filled
// against.
export interface BgFormDefinition {
    readonly formKey: string;
    readonly version: string;
    readonly title: string;
    readonly schema: PublicationFormSchema;
    readonly pageLayout: PublicationFormPageLayout;
    readonly bindings: readonly PublicationFormFieldBinding[];
    readonly readOnlyNodeIds: readonly string[];
}
