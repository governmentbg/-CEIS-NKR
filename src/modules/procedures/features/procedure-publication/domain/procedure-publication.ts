import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { isCalendarDateInFuture } from "@/building-blocks/domain/calendar-date";
import {
    ConcessionNoticeRegime,
    isValidConcessionNoticeRegime,
} from "@/building-blocks/domain/concession-notice-regime";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { formatMintedPublicationNumber } from "@/building-blocks/domain/minted-publication-number";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { ProcedurePublicationKind } from "./procedure-publication-kind";
import { ProcedurePublicationStatus } from "./procedure-publication-status";

const tedConcessionNoticeFormKey = "ted:cn-19";
const tedPriorInformationNoticeFormKey = "ted:pin-cfc-social-14";
const bgProcedureOpeningNoticeFormKey = "bg:bgp001";
const bgRepeatProcedureNoticeFormKey = "bg:repeat-procedure-notice";

// The forms this module announces its notices on — the four
// `resolveConcessionPublicationFormKeys` decides between, and the same four a
// corrigendum reuses. Kept beside them so the set cannot drift: the sweep of
// this module's missing notice documents narrows the shared, all-modules work
// list by these keys.
export const procedurePublicationFormKeys = [
    tedConcessionNoticeFormKey,
    tedPriorInformationNoticeFormKey,
    bgProcedureOpeningNoticeFormKey,
    bgRepeatProcedureNoticeFormKey,
] as const;

export type ProcedurePublicationFormKey =
    (typeof procedurePublicationFormKeys)[number];

// The Official Journal opening notice each regime takes above the European
// threshold: the concession notice for the standard regime, the prior
// information notice used as a call for competition for the light one
// (ЗК чл. 72, ал. 2, т. 1 and т. 2;
// docs/adr/0032-zk-light-regime-social-services-notices.md).
const tedOpeningNoticeFormKeyByRegime: Readonly<
    Record<ConcessionNoticeRegime, ProcedurePublicationFormKey>
> = {
    [ConcessionNoticeRegime.Standard]: tedConcessionNoticeFormKey,
    [ConcessionNoticeRegime.Light]: tedPriorInformationNoticeFormKey,
};

// The regime an Official Journal opening notice was published under, read off
// its form key. Null for the national notice, which has no regime.
export function resolveOpeningNoticeRegime(
    formKey: string,
): ConcessionNoticeRegime | null {
    const entry = Object.entries(tedOpeningNoticeFormKeyByRegime).find(
        ([, candidate]) => candidate === formKey,
    );

    return entry ? (entry[0] as ConcessionNoticeRegime) : null;
}

export interface ProcedurePublicationProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly status: ProcedurePublicationStatus;
    readonly correctsPublicationId: string | null;
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
    readonly publishedAt: Date | null;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
    readonly corrigendumNoticeDocumentId: string | null;
    readonly amendmentDecisionId: string | null;
}

// A Държавен вестник issue number is a short designation such as "бр. 62 от
// 2026 г."; the bound comes from the form specification rather than from a
// shared string type.
export const maxStateGazetteIssueNumberLength = 20;

// Both values arrive as the officer left them, unanswered included, so a blank
// field comes back as a required issue against its own path rather than as a
// type mismatch the wire schema would have to report.
export interface RecordStateGazetteIssueInput {
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date | null;
}

interface CreateProcedurePublicationBaseInput {
    readonly procedureId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly correctsPublicationId?: string | null;
    // The first corrigendum of a migrated procedure whose legacy notice never
    // became a publication here has no prior publication to point at.
    readonly followsLegacyNotice?: boolean;
}

// The facts of the procedure itself that route its opening notice: whether it
// repeats a terminated procedure, and on which side of the threshold it runs.
export interface ConcessionPublicationRouting {
    readonly isRepeat: boolean;
    readonly isAboveEuropeanThreshold: boolean;
}

// The routing inputs accompany the creation of an opening notice because the
// form key alone cannot be checked: above the threshold a services procedure
// for Приложение № 3 services routes to one Official Journal notice or, for a
// mixed subject, to either of two, and only the threshold and the regimes the
// subject admits say which keys this row may carry. A corrigendum reuses the
// key of the publication it corrects, so it carries no routing inputs and is
// checked against this module's own forms instead.
export type CreateProcedurePublicationInput =
    CreateProcedurePublicationBaseInput &
        (
            | (ConcessionPublicationRouting & {
                  readonly kind?: typeof ProcedurePublicationKind.ConcessionNotice;
                  readonly regimes: readonly ConcessionNoticeRegime[];
              })
            | {
                  readonly kind: typeof ProcedurePublicationKind.Corrigendum;
                  readonly isRepeat?: undefined;
                  readonly isAboveEuropeanThreshold?: undefined;
                  readonly regimes?: undefined;
              }
        );

export class ProcedurePublication extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureId: string;
    private readonly _publicationFormId: string;
    private readonly _formKey: string;
    private readonly _kind: ProcedurePublicationKind;
    private _status: ProcedurePublicationStatus;
    private readonly _correctsPublicationId: string | null;
    private _noticeIdentifier: string | null;
    private _publicationNumber: string | null;
    private _publishedAt: Date | null;
    private _stateGazetteIssueNumber: string | null;
    private _stateGazetteIssueDate: Date | null;
    private _stateGazetteIssueDeferredAt: Date | null;
    private _corrigendumNoticeDocumentId: string | null;
    private _amendmentDecisionId: string | null;

    public constructor(props: ProcedurePublicationProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._publicationFormId = props.publicationFormId;
        this._formKey = props.formKey;
        this._kind = props.kind;
        this._status = props.status;
        this._correctsPublicationId = props.correctsPublicationId;
        this._noticeIdentifier = props.noticeIdentifier;
        this._publicationNumber = props.publicationNumber;
        this._publishedAt = props.publishedAt;
        this._stateGazetteIssueNumber = props.stateGazetteIssueNumber;
        this._stateGazetteIssueDate = props.stateGazetteIssueDate;
        this._stateGazetteIssueDeferredAt = props.stateGazetteIssueDeferredAt;
        this._corrigendumNoticeDocumentId = props.corrigendumNoticeDocumentId;
        this._amendmentDecisionId = props.amendmentDecisionId;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get publicationFormId(): string {
        return this._publicationFormId;
    }

    public get formKey(): string {
        return this._formKey;
    }

    public get kind(): ProcedurePublicationKind {
        return this._kind;
    }

    public get status(): ProcedurePublicationStatus {
        return this._status;
    }

    public get correctsPublicationId(): string | null {
        return this._correctsPublicationId;
    }

    public get noticeIdentifier(): string | null {
        return this._noticeIdentifier;
    }

    public get publicationNumber(): string | null {
        return this._publicationNumber;
    }

    // When this publication became public. Documents that must cite the
    // procedure's publication history read it, so a publication counts as part
    // of that history only once it is stamped.
    public get publishedAt(): Date | null {
        return this._publishedAt;
    }

    // The Държавен вестник issue that carried the notice, recorded by the
    // officer who saw it appear. Null on every form but the below-threshold
    // opening notice, which is the only one announced out of band.
    public get stateGazetteIssueNumber(): string | null {
        return this._stateGazetteIssueNumber;
    }

    public get stateGazetteIssueDate(): Date | null {
        return this._stateGazetteIssueDate;
    }

    public get stateGazetteIssueDeferredAt(): Date | null {
        return this._stateGazetteIssueDeferredAt;
    }

    public get isCorrigendum(): boolean {
        return this._kind === ProcedurePublicationKind.Corrigendum;
    }

    public get corrigendumNoticeDocumentId(): string | null {
        return this._corrigendumNoticeDocumentId;
    }

    public get amendmentDecisionId(): string | null {
        return this._amendmentDecisionId;
    }

    public get hasCorrigendumNotice(): boolean {
        return ProcedurePublication.hasCorrigendumNotice(
            this._formKey,
            this._kind,
        );
    }

    public static hasCorrigendumNotice(
        formKey: string,
        kind: ProcedurePublicationKind,
    ): boolean {
        return (
            kind === ProcedurePublicationKind.Corrigendum &&
            formKey === bgProcedureOpeningNoticeFormKey
        );
    }

    // Write-once: the document the register published is never replaced.
    public attachCorrigendumNoticeDocument(documentId: string): Result {
        if (
            !this.hasCorrigendumNotice ||
            this._publishedAt === null ||
            this._corrigendumNoticeDocumentId !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .corrigendumNoticeDocumentNotAttachable,
            });
        }

        this._corrigendumNoticeDocumentId = documentId;

        return success();
    }

    // A redelivered apply-back restamps the same id.
    public linkAmendmentDecision(amendmentDecisionId: string): Result {
        if (
            !this.isCorrigendum ||
            (this._amendmentDecisionId !== null &&
                this._amendmentDecisionId !== amendmentDecisionId)
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .corrigendumAmendmentDecisionAlreadyLinked,
            });
        }

        this._amendmentDecisionId = amendmentDecisionId;

        return success();
    }

    // The officer reports the Държавен вестник issue that carried the notice,
    // which is what completes a publication no service will ever confirm. Only a
    // submitted notice can carry one: on any other status there is no announced
    // notice for an issue to belong to, and stamping one anyway would leave a
    // draft or an already published notice claiming a Gazette issue nobody
    // confirmed for it. A corrigendum carries one too when it is announced in
    // the Gazette itself, which is the national opening notice's correction and
    // no other — whether this instance is one is the caller's gate, since the
    // form family the answer turns on is not the entity's to know. The issue
    // date is only bounded against the future: a lawful issue may long predate
    // the confirmation, and may even predate the submission, since the notice is
    // sent to the Gazette out of band.
    public recordStateGazetteIssue(
        input: RecordStateGazetteIssueInput,
    ): Result {
        if (
            this._status !== ProcedurePublicationStatus.Submitted ||
            this._stateGazetteIssueNumber !== null ||
            this._stateGazetteIssueDeferredAt !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .publicationNotAwaitingConfirmation,
            });
        }

        return this.applyStateGazetteIssue(input);
    }

    // Stamped in the transaction that publishes the notice, so it tells a reader
    // the officer has answered while the queued handlers have yet to catch up.
    public deferStateGazetteIssue(deferredAt: Date): Result {
        if (
            this._status !== ProcedurePublicationStatus.Submitted ||
            this._stateGazetteIssueNumber !== null ||
            this._stateGazetteIssueDeferredAt !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .publicationNotAwaitingConfirmation,
            });
        }

        this._stateGazetteIssueDeferredAt = deferredAt;

        return success();
    }

    // Keyed on the deferral rather than on the mirrored status, which trails the
    // publication by a queued handler.
    public recordDeferredStateGazetteIssue(
        input: RecordStateGazetteIssueInput,
    ): Result {
        if (
            this._stateGazetteIssueDeferredAt === null ||
            this._stateGazetteIssueNumber !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.stateGazetteIssueNotPending,
            });
        }

        return this.applyStateGazetteIssue(input);
    }

    private applyStateGazetteIssue(
        input: RecordStateGazetteIssueInput,
    ): Result {
        const issueNumber = input.stateGazetteIssueNumber.trim();
        const validationResult = validateStateGazetteIssue(
            issueNumber,
            input.stateGazetteIssueDate,
        );
        if (!validationResult.isSuccess) {
            return validationResult;
        }

        this._stateGazetteIssueNumber = issueNumber;
        this._stateGazetteIssueDate = input.stateGazetteIssueDate;

        return success();
    }

    // Mirrors the linked publication form's lifecycle status so callers can
    // filter links without loading every form. The publication form remains the
    // source of truth; this copy is kept in sync by the owning use cases.
    //
    // Reaching Published also stamps when that happened, in the same change as
    // the status itself, so a publication is never left recorded as published
    // with no publication date. The first stamp wins: a redelivered publication
    // event must not move the date the notice was published on.
    public syncStatus(
        status: ProcedurePublicationStatus,
        publishedAt?: Date,
    ): void {
        this._status = status;

        if (
            status === ProcedurePublicationStatus.Published &&
            this._publishedAt === null
        ) {
            this._publishedAt = publishedAt ?? new Date();
        }
    }

    // Records the published notice's identity on the link when it reaches
    // Published: BT-701 (noticeIdentifier) and the publication number the
    // provider returned. A later corrigendum references them to chain off this
    // publication without re-parsing its XML. No Bulgarian provider ever returns
    // a number, so the caller may offer a sequence to mint one instead; it is
    // used only when the provider gave none and this entity's own already-loaded
    // `publicationNumber` is still null, so a redelivery that finds the column
    // already stamped — by a provider or by a prior mint — changes nothing.
    public stampPublishedIdentity(
        noticeIdentifier: string | null,
        publicationNumber: string | null,
        mintedSequence: number | null = null,
    ): void {
        this._noticeIdentifier = noticeIdentifier;

        if (publicationNumber !== null) {
            this._publicationNumber = publicationNumber;
            return;
        }

        if (this._publicationNumber === null && mintedSequence !== null) {
            this._publicationNumber =
                formatMintedPublicationNumber(mintedSequence);
        }
    }

    // Signals whether the mirrored status holds the validated ReadyToSubmit
    // checkpoint. The mirror trails the form by a sync event, so publishing
    // reads the form itself; this stays for callers judging the last synced
    // state.
    public ensureReadyToSubmit(): Result {
        if (this._status !== ProcedurePublicationStatus.ReadyToSubmit) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.publicationFormNotReadyToSubmit,
            });
        }

        return success();
    }

    // The forms a procedure's opening notice may be announced on, decided by
    // the things that decide it. A repeat procedure is decided first and alone:
    // it is announced on the repeat notice in Държавен вестник above and below
    // the threshold, never in the Official Journal, whatever its subject
    // (ЗК чл. 50, ал. 1, т. 3 и ал. 4; docs/adr/0033-repeat-procedure-notice.md).
    // Otherwise
    // the threshold decides, and above it the regimes the subject admits
    // (`listConcessionNoticeRegimes`). Below the threshold every
    // concession takes the same national notice (ЗК чл. 72, ал. 2, т. 3), so
    // the regimes do not enter. Above it the set holds one key where the subject
    // decides and two where the officer must, in the order the regimes were
    // given; an above-threshold procedure whose subject admits no regime yet
    // resolves to no form at all rather than to the standard one by default.
    public static resolveConcessionPublicationFormKeys(
        procedure: ConcessionPublicationRouting,
        regimes: readonly ConcessionNoticeRegime[],
    ): readonly ProcedurePublicationFormKey[] {
        if (procedure.isRepeat) {
            return [bgRepeatProcedureNoticeFormKey];
        }

        if (!procedure.isAboveEuropeanThreshold) {
            return [bgProcedureOpeningNoticeFormKey];
        }

        return [
            ...new Set(
                regimes.map(
                    (regime) => tedOpeningNoticeFormKeyByRegime[regime],
                ),
            ),
        ];
    }

    public static create(
        input: CreateProcedurePublicationInput,
    ): Result<ProcedurePublication> {
        const formKey = input.formKey.trim();
        const correctsPublicationId = input.correctsPublicationId ?? null;
        const kind = input.kind ?? ProcedurePublicationKind.ConcessionNotice;
        const issues = [
            ...validation.validateUuId({
                path: ["procedureId"],
                value: input.procedureId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["publicationFormId"],
                value: input.publicationFormId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["formKey"],
                value: formKey,
                maxLength: StringType.Text250,
            }),
            ...validation.validateUuId({
                path: ["correctsPublicationId"],
                value: correctsPublicationId,
                isRequired: false,
            }),
        ];

        // The row records one routing decision — the form key the opening
        // notice was minted on — so the decision is re-run here off the same
        // inputs, and a key the routing could not have produced for this
        // procedure never persists. A corrigendum carries the key of the
        // publication it corrects, which can only be one of this module's own.
        if (
            formKey !== "" &&
            !ProcedurePublication.isAllowedFormKey(formKey, input)
        ) {
            issues.push({
                path: ["formKey"],
                messageKeyword: validation.keywords.invalid,
            });
        }

        // A corrigendum amends a prior publication, or the legacy notice that
        // never became one; a concession notice never does. Enforced here so a
        // malformed link cannot be persisted.
        const isCorrigendum = kind === ProcedurePublicationKind.Corrigendum;
        const followsLegacyNotice = input.followsLegacyNotice === true;
        if (
            (isCorrigendum && !followsLegacyNotice) !==
                (correctsPublicationId !== null) ||
            (!isCorrigendum && followsLegacyNotice)
        ) {
            issues.push({
                path: ["correctsPublicationId"],
                messageKeyword: validation.keywords.invalid,
            });
        }

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success(
            new ProcedurePublication({
                id: createUuid(),
                procedureId: input.procedureId,
                publicationFormId: input.publicationFormId,
                formKey,
                kind,
                status: ProcedurePublicationStatus.Draft,
                correctsPublicationId,
                noticeIdentifier: null,
                publicationNumber: null,
                publishedAt: null,
                stateGazetteIssueNumber: null,
                stateGazetteIssueDate: null,
                stateGazetteIssueDeferredAt: null,
                corrigendumNoticeDocumentId: null,
                amendmentDecisionId: null,
            }),
        );
    }

    private static isAllowedFormKey(
        formKey: string,
        input: CreateProcedurePublicationInput,
    ): boolean {
        if (input.kind === ProcedurePublicationKind.Corrigendum) {
            return (procedurePublicationFormKeys as readonly string[]).includes(
                formKey,
            );
        }

        if (!input.regimes.every(isValidConcessionNoticeRegime)) {
            return false;
        }

        return (
            ProcedurePublication.resolveConcessionPublicationFormKeys(
                {
                    isRepeat: input.isRepeat,
                    isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
                },
                input.regimes,
            ) as readonly string[]
        ).includes(formKey);
    }
}

function validateStateGazetteIssue(
    issueNumber: string,
    issueDate: Date | null,
): Result {
    const issues = [
        ...validation.validateRequiredText({
            path: ["stateGazetteIssueNumber"],
            value: issueNumber,
            maxLength: maxStateGazetteIssueNumberLength,
        }),
        ...validation.validatePresence({
            path: ["stateGazetteIssueDate"],
            value: issueDate,
        }),
    ];

    if (issueDate !== null && isCalendarDateInFuture(issueDate)) {
        issues.push({
            path: ["stateGazetteIssueDate"],
            messageKeyword:
                keywords.procedures.errors.stateGazetteIssueDateInFuture,
        });
    }

    const [firstIssue] = issues;
    if (firstIssue) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: firstIssue.messageKeyword,
            issues,
        });
    }

    return success();
}
