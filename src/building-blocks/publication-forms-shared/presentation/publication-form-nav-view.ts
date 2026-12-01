import type { Keyword } from "../../application/localization";
import type { PublicationFormStatus } from "../domain/publication-form-status";

// The shape a step navigation needs to offer one publication's sections. Shared
// by the procedure and concession navigations, which both live in the aggregate's
// own feature — importing the owning feature's view type there would close a
// feature dependency cycle, so the type belongs below both.
export interface PublicationFormNavSection {
    readonly id: string;
    readonly labelKeyword: string;
    readonly pointNumber?: string;
}

export interface PublicationFormNavView {
    readonly publicationId: string;
    readonly formTitleKeyword: Keyword;
    readonly isAvailable: boolean;
    readonly status: PublicationFormStatus | null;
    readonly statusKeyword: Keyword | null;
    readonly sections: readonly PublicationFormNavSection[];
}
