import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "../../domain/events";
import type { PublicationFormStatus } from "./publication-form-status";

export const PublicationFormStatusChangedEvent = defineDomainEvent(
    "publication-forms.status-changed.v1",
)<{
    readonly publicationFormId: string;
    readonly status: PublicationFormStatus;
    // The status the form held before this change. Several transitions land on
    // the same status for opposite reasons — ReadyToSubmit is both the ordinary
    // validation checkpoint of a draft and the reopening of a refused notice —
    // so consumers that react to only one of them must read the transition, not
    // the destination. Absent on events queued before this field existed.
    readonly previousStatus: PublicationFormStatus | null;
    // ISO-8601 publication date, present only on the transition to Published
    // (null otherwise). Carries the actual TED publication date to consumers
    // that stamp it, e.g. the procedure's official Lot ID.
    readonly publishedAt: string | null;
    // Set when the officer withdrew the notice they were still to confirm. That
    // reopens the form on the same Submitted -> ReadyToSubmit transition a
    // stopped notice takes, so previousStatus cannot separate them; the
    // withdrawing use case returns its own owner in its own transaction, and a
    // handler repeating that would race it. Absent on events queued before this
    // field existed, which read as not withdrawn.
    readonly isWithdrawn?: boolean;
}>();

export type PublicationFormStatusChangedEvent = DomainEventFromDefinition<
    typeof PublicationFormStatusChangedEvent
>;

export const PublicationFormSubmittedEvent = defineDomainEvent(
    "publication-forms.submitted.v1",
)<{
    readonly publicationFormId: string;
    readonly submissionId: string;
}>();

export type PublicationFormSubmittedEvent = DomainEventFromDefinition<
    typeof PublicationFormSubmittedEvent
>;
