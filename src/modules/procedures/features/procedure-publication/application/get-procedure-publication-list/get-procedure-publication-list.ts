import "server-only";

import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getProcedure, type Procedure } from "../../../procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import type { ProcedurePublicationListRow } from "../../infrastructure/procedure-publication-read-only-repository";
import { resolveLegacyNoticeCorrection } from "../create-procedure-corrigendum/resolve-legacy-notice-correction";
import { publicationFormTitleKeyword } from "../publication-form-title-keyword";
import {
    type ProcedureOpeningNoticeAvailability,
    resolveProcedureOpeningNoticeForm,
} from "../resolve-procedure-opening-notice-form";
import { resolveProcedurePublicationLinks } from "../resolve-procedure-publication-links";

export interface ProcedurePublicationStateGazetteIssue {
    readonly issueNumber: string;
    readonly issueDate: Date;
}

// The statuses a drafted opening notice can still be given up in: nothing in
// either has reached TED or the Държавен вестник.
const deletableFormStatuses: ReadonlySet<PublicationFormStatus> = new Set([
    PublicationFormStatus.Draft,
    PublicationFormStatus.ReadyToSubmit,
]);

export interface ProcedurePublicationListItem {
    readonly procedurePublicationId: string;
    readonly kind: ProcedurePublicationKind;
    readonly formTitleKeyword: Keyword;
    readonly status: PublicationFormStatus | null;
    readonly firstSectionId: string | null;
    // When this publication went public; null until it did. Shown on the card so
    // the date a corrigendum names for the publication it corrects can be found
    // on that publication's own card.
    readonly publishedAt: Date | null;
    // Which publication a corrigendum corrects, and when that publication went
    // public. With the change block hidden, a corrigendum's printed notice is
    // indistinguishable from the notice it corrects, so this list is where a
    // reader is told what a correction changes. Null on a concession notice, and
    // on a corrigendum of a publication that is not published yet.
    readonly correctsPublicationId: string | null;
    readonly correctedPublicationPublishedAt: Date | null;
    // The Държавен вестник issue the officer confirmed for a below-threshold
    // notice. The publish step that collected it is hidden once the procedure
    // opens, so this list is where the issue stays visible afterwards.
    readonly stateGazetteIssue: ProcedurePublicationStateGazetteIssue | null;
    // The published notice's own number: a provider's reference, or, for a
    // Bulgarian notice no provider will ever number, the register's own minted
    // placeholder. Null until the notice is published.
    readonly publicationNumber: string | null;
    // Whether this row is the procedure's own drafted opening notice, which the
    // author may give up to free the subject and the form choice the notice
    // fixed. False on an amendment's reading of the original's history and from
    // the moment the notice leaves for a publisher
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly isDeletable: boolean;
    readonly isMigrated: boolean;
    readonly hasDocument: boolean;
    // A below-threshold corrigendum is one publication with two documents: its
    // correction notice and the consolidated notice it produces
    // (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
    readonly hasConsolidatedVersion: boolean;
}

export interface ProcedurePublicationListView {
    readonly procedure: Pick<
        Procedure,
        | "id"
        | "concedentOrganizationId"
        | "concessionName"
        | "status"
        | "isAboveEuropeanThreshold"
        | "isMigrated"
    >;
    readonly isAmendment: boolean;
    readonly canCreatePublication: boolean;
    readonly publications: readonly ProcedurePublicationListItem[];
    // What the create affordance offers while the procedure has no notice yet:
    // one form, or two the officer chooses between.
    readonly openingNoticeAvailability: ProcedureOpeningNoticeAvailability;
    // Whether the amendment may start a corrigendum now: it is an amendment, no
    // corrigendum exists yet, and there is something to correct — the original's
    // published notice in a family with a correction path, or, for a migrated
    // above-threshold procedure, its legacy TED notice.
    readonly canCreateCorrigendum: boolean;
}

// Lists the publications shown on a procedure's publication-form page. An
// amendment reads the original's notice history through
// `publicationOwningProcedureId` and adds its own in-flight corrigendum (which it
// owns until apply-back). The notice comes first, then corrigenda in creation
// order.
export async function getProcedurePublicationList(
    procedureId: string,
): Promise<Result<ProcedurePublicationListView>> {
    const procedure = await getProcedure(procedureId);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const { owningLinks, ownLinks, links } =
        await resolveProcedurePublicationLinks(procedure);
    const publications = await Promise.all(
        links.map((link) => toListItem(link, links, procedure.isAmendment)),
    );

    return success({
        procedure: {
            id: procedure.id,
            concedentOrganizationId: procedure.concedentOrganizationId,
            concessionName: procedure.concessionName,
            status: procedure.status,
            isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
            isMigrated: procedure.isMigrated,
        },
        isAmendment: procedure.isAmendment,
        canCreatePublication:
            !procedure.isAmendment &&
            procedure.status === ProcedureStatus.Draft,
        publications,
        openingNoticeAvailability: resolveProcedureOpeningNoticeForm(procedure),
        canCreateCorrigendum:
            procedure.isAmendment &&
            !hasCorrigendum(ownLinks) &&
            canCorrectPublishedState(procedure, owningLinks),
    });
}

// The same split the corrigendum use case makes: the latest published
// publication when the original has one, otherwise the legacy TED notice a
// migrated above-threshold procedure refers to by its OJ S number.
function canCorrectPublishedState(
    procedure: Procedure,
    owningLinks: readonly ProcedurePublicationListRow[],
): boolean {
    if (findLatestPublished(owningLinks) === undefined) {
        return resolveLegacyNoticeCorrection(procedure).isSuccess;
    }

    return (
        hasPublishedNotice(owningLinks) &&
        supportsCorrigendumOfLatestPublished(owningLinks)
    );
}

function hasPublishedNotice(
    links: readonly ProcedurePublicationListRow[],
): boolean {
    return links.some(
        (link) =>
            link.kind === ProcedurePublicationKind.ConcessionNotice &&
            link.status === ProcedurePublicationStatus.Published,
    );
}

function hasCorrigendum(
    links: readonly ProcedurePublicationListRow[],
): boolean {
    return links.some(
        (link) => link.kind === ProcedurePublicationKind.Corrigendum,
    );
}

// Asked of the latest published publication, because that is the form key the
// corrigendum would be created at: a second correction chains off the first, not
// off the notice. The same baseline the corrigendum use case resolves, so the
// affordance this answers for and the notice it would correct never disagree.
function supportsCorrigendumOfLatestPublished(
    links: readonly ProcedurePublicationListRow[],
): boolean {
    const latestPublished = findLatestPublished(links);

    return (
        latestPublished !== undefined &&
        publicationFormService.supportsCorrigendum(latestPublished.formKey)
    );
}

// By the moment each notice went public rather than by row creation, since a
// corrigendum drafted earlier can be published later. The rows arrive in creation
// order, so among rows with no publication stamp the last one wins.
function findLatestPublished(
    links: readonly ProcedurePublicationListRow[],
): ProcedurePublicationListRow | undefined {
    return links
        .filter((link) => link.status === ProcedurePublicationStatus.Published)
        .reduce<ProcedurePublicationListRow | undefined>((latest, link) => {
            if (!latest) {
                return link;
            }

            if (latest.publishedAt && !link.publishedAt) {
                return latest;
            }

            if (
                latest.publishedAt &&
                link.publishedAt &&
                link.publishedAt < latest.publishedAt
            ) {
                return latest;
            }

            return link;
        }, undefined);
}

async function toListItem(
    link: ProcedurePublicationListRow,
    links: readonly ProcedurePublicationListRow[],
    isAmendment: boolean,
): Promise<ProcedurePublicationListItem> {
    const outline = await publicationFormService.getFormOutline(
        link.publicationFormId,
    );
    const correctedPublicationPublishedAt =
        links.find((candidate) => candidate.id === link.correctsPublicationId)
            ?.publishedAt ?? null;
    const stateGazetteIssue = toStateGazetteIssue(link);

    if (!outline.isSuccess) {
        return {
            procedurePublicationId: link.id,
            kind: link.kind,
            formTitleKeyword: str.procedures.detail.nav.publicationForm,
            status: null,
            firstSectionId: null,
            publishedAt: link.publishedAt,
            correctsPublicationId: link.correctsPublicationId,
            correctedPublicationPublishedAt,
            stateGazetteIssue,
            publicationNumber: link.publicationNumber,
            isDeletable: false,
            isMigrated: false,
            hasDocument: false,
            hasConsolidatedVersion: false,
        };
    }

    return {
        procedurePublicationId: link.id,
        kind: link.kind,
        formTitleKeyword: publicationFormTitleKeyword(
            outline.value.formKey,
            link.kind,
        ),
        status: outline.value.status,
        firstSectionId: outline.value.sections[0]?.id ?? null,
        publishedAt: link.publishedAt,
        correctsPublicationId: link.correctsPublicationId,
        correctedPublicationPublishedAt,
        stateGazetteIssue,
        publicationNumber: link.publicationNumber,
        isDeletable:
            !isAmendment &&
            link.kind === ProcedurePublicationKind.ConcessionNotice &&
            deletableFormStatuses.has(outline.value.status),
        isMigrated: outline.value.isMigrated,
        hasDocument: outline.value.hasExportedDocument,
        hasConsolidatedVersion: ProcedurePublication.hasCorrigendumNotice(
            link.formKey,
            link.kind,
        ),
    };
}

// The entity records the number and the date together, so a row carries either
// both or neither; a row with only one is not an issue anyone confirmed.
function toStateGazetteIssue(
    link: ProcedurePublicationListRow,
): ProcedurePublicationStateGazetteIssue | null {
    if (
        link.stateGazetteIssueNumber === null ||
        link.stateGazetteIssueDate === null
    ) {
        return null;
    }

    return {
        issueNumber: link.stateGazetteIssueNumber,
        issueDate: link.stateGazetteIssueDate,
    };
}
