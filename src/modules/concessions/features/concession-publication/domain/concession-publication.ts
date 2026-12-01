import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { isCalendarDateInFuture } from "@/building-blocks/domain/calendar-date";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import {
    type ConcessionModificationGround,
    isValidConcessionModificationGround,
    officialJournalModificationGrounds,
} from "@/building-blocks/domain/concession-modification-ground";
import {
    ConcessionNoticeRegime,
    isValidConcessionNoticeRegime,
} from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { formatMintedPublicationNumber } from "@/building-blocks/domain/minted-publication-number";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    ConcessionPublicationFormKey,
    isValidConcessionPublicationFormKey,
} from "./concession-publication-form-key";
import { ConcessionPublicationKind } from "./concession-publication-kind";
import { ConcessionPublicationStatus } from "./concession-publication-status";

export interface ConcessionPublicationProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly formKey: ConcessionPublicationFormKey;
    readonly kind: ConcessionPublicationKind;
    readonly status: ConcessionPublicationStatus;
    readonly correctsPublicationId: string | null;
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
    readonly publishedAt: Date | null;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
    readonly modificationGround: ConcessionModificationGround | null;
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

// Only a ЗК concession is measured against the European threshold, so a special
// law cannot supply one it has no meaning for. ЗК must state the verdict, but may
// state it as unresolved: `concession_law_origin_check` keeps a stored ЗК row from
// holding null, and the resolver below still refuses an unresolved threshold
// rather than trust that constraint to be the only way this input is built.
//
// The origin rides on the ЗК arm too: a ЗК concession awarded under Приложение
// № 4 към чл. 26 ЗК opens with its own internal Формуляр, and above the
// threshold with the TED notice beside it
// (docs/adr/0023-zk-annex4-exception-concessions.md).
//
// The modification ground rides on the same arm, because it too is meaningful
// only for ЗК above the threshold and is passed through unresolved rather than
// interpreted by the caller. Unlike the others it is not read off the
// concession: it is the operator's answer, supplied by the caller that asked for
// it, and it is stored on every publication row this routing produces.
//
// The regimes ride on the ЗК arm as well: the Official Journal award notice a
// concession above the threshold takes depends on whether its subject is the
// social and other specific services of Приложение № 3 — read off the
// concession's own subject by `listConcessionNoticeRegimes` — and where that
// subject admits either regime, `regime` is the operator's answer, recorded as
// the form key alone (docs/adr/0032-zk-light-regime-social-services-notices.md).
export type ZkConcessionOrigin =
    | typeof ConcessionOrigin.Procedure
    | typeof ConcessionOrigin.Annex4Exception
    | typeof ConcessionOrigin.LegacyProcedure;

export function isZkConcessionOrigin(
    origin: ConcessionOrigin,
): origin is ZkConcessionOrigin {
    return origin !== ConcessionOrigin.SpecialLaw;
}

export type ConcessionPublicationRoutingCase =
    | {
          readonly law: typeof ConcessionLaw.Zk;
          readonly origin: ZkConcessionOrigin;
          readonly isAboveEuropeanThreshold: boolean | null;
          readonly regimes: readonly ConcessionNoticeRegime[];
          readonly regime?: ConcessionNoticeRegime | null;
          readonly modificationGround?: ConcessionModificationGround | null;
      }
    | {
          readonly law: SpecialConcessionLaw;
          readonly isAboveEuropeanThreshold?: null;
          readonly regimes?: undefined;
          readonly regime?: null;
          readonly modificationGround?: null;
      };

// The routing case accompanies creation because the form key alone cannot carry
// it: the national amendment form serves ЗК above the threshold — where a ground
// routed the notice there — as well as ЗК below it and ЗУЧК, where the routing
// asked no question and the row must hold null. Without the law and threshold,
// `create` could not tell those apart and would persist a ground the routing
// never asked for.
export type CreateConcessionPublicationInput = {
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly formKey: ConcessionPublicationFormKey;
    readonly kind?: ConcessionPublicationKind;
    readonly correctsPublicationId?: string | null;
} & ConcessionPublicationRoutingCase;

// `kind` joins the routing case rather than getting a resolver of its own, so
// exactly one function answers "which forms does this publication use".
export type ResolveConcessionPublicationFormKeyInput = {
    readonly kind: ConcessionPublicationKind;
} & ConcessionPublicationRoutingCase;

// The forms one publication step requires, all minted, submitted and published
// together. Every case requires one form except a concession under Приложение
// № 4 above the threshold, which requires its internal Формуляр and the TED
// notice beside it; the Формуляр comes first.
export type ConcessionPublicationFormKeySet =
    readonly ConcessionPublicationFormKey[];

// The two sets a case resolves to when its forms depend on the amendment's
// legal ground: with the Official Journal notice for the two grounds Article
// 43(1) obliges one for, without it for the other four.
export interface ConcessionPublicationGroundDependentFormKeySets {
    readonly officialJournal: ConcessionPublicationFormKeySet;
    readonly national: ConcessionPublicationFormKeySet;
}

// The two sets a case resolves to when its forms depend on the regime the
// concession is announced under: the standard-regime award notice, or the
// light-regime one for the social and other specific services of Приложение
// № 3 (docs/adr/0032-zk-light-regime-social-services-notices.md).
export interface ConcessionPublicationRegimeDependentFormKeySets {
    readonly standard: ConcessionPublicationFormKeySet;
    readonly light: ConcessionPublicationFormKeySet;
}

// One row per (law, origin, threshold) case in each notice family. Keyed by
// kind so the switch below reads as its own documentation and a new kind cannot
// silently fall through to the award notice's forms.
//
// The above-threshold rows are a union rather than a pair everywhere: the award
// notice has two sets for that case, one per regime, and the amendment notice
// two, one per ground outcome; stating each pair only where there is one keeps
// the table a literal a reader can check against the law by eye.
interface ConcessionPublicationFormKeysByCase {
    readonly zkProcedureAbove:
        | ConcessionPublicationFormKeySet
        | ConcessionPublicationGroundDependentFormKeySets
        | ConcessionPublicationRegimeDependentFormKeySets;
    readonly zkProcedureBelow: ConcessionPublicationFormKeySet;
    readonly zkAnnex4Above:
        | ConcessionPublicationFormKeySet
        | ConcessionPublicationGroundDependentFormKeySets
        | ConcessionPublicationRegimeDependentFormKeySets;
    readonly zkAnnex4Below: ConcessionPublicationFormKeySet;
    readonly zuchk: ConcessionPublicationFormKeySet;
    readonly zpb: ConcessionPublicationFormKeySet;
    readonly zv: ConcessionPublicationFormKeySet;
}

// Above the threshold the award notice follows the concession's subject: the
// standard-regime notice, or the light-regime one for a concession for the
// social and other specific services of Приложение № 3. A concession under
// Приложение № 4 announces its Формуляр beside either.
const awardNoticeFormKeys: ConcessionPublicationFormKeysByCase = {
    zkProcedureAbove: {
        standard: [ConcessionPublicationFormKey.TedAwardNotice],
        light: [ConcessionPublicationFormKey.TedLightRegimeAwardNotice],
    },
    zkProcedureBelow: [ConcessionPublicationFormKey.BgZkAwardNotice],
    zkAnnex4Above: {
        standard: [
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ConcessionPublicationFormKey.TedAwardNotice,
        ],
        light: [
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
        ],
    },
    zkAnnex4Below: [ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot],
    zuchk: [ConcessionPublicationFormKey.BgZuchkAwardNotice],
    zpb: [ConcessionPublicationFormKey.BgZpbOpenConcessionLot],
    zv: [ConcessionPublicationFormKey.BgZvOpenConcessionLot],
} as const;

// One specification serves all three national cases, so ЗК below the threshold
// and ЗУЧК read the same key the procedure-born ЗК-above pair falls back to.
// ЗПБ, ЗВ and Приложение № 4 have no amendment form of their own: an amendment
// fills the opening Формуляр again as a corrigendum, so their rows name the
// same key the award rows do (docs/adr/0014-zpb-zv-concession-lot-forms.md,
// docs/adr/0023-zk-annex4-exception-concessions.md).
const amendmentNoticeFormKeys: ConcessionPublicationFormKeysByCase = {
    zkProcedureAbove: {
        officialJournal: [ConcessionPublicationFormKey.TedAmendmentNotice],
        national: [ConcessionPublicationFormKey.BgConcessionAmendmentNotice],
    },
    zkProcedureBelow: [
        ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
    ],
    zkAnnex4Above: {
        officialJournal: [
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ConcessionPublicationFormKey.TedAmendmentNotice,
        ],
        national: [ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot],
    },
    zkAnnex4Below: [ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot],
    zuchk: [ConcessionPublicationFormKey.BgConcessionAmendmentNotice],
    zpb: [ConcessionPublicationFormKey.BgZpbOpenConcessionLot],
    zv: [ConcessionPublicationFormKey.BgZvOpenConcessionLot],
} as const;

type ZkAboveThresholdFormKeys =
    | ConcessionPublicationFormKeySet
    | ConcessionPublicationGroundDependentFormKeySets
    | ConcessionPublicationRegimeDependentFormKeySets;

function isFormKeySet(
    value: ZkAboveThresholdFormKeys,
): value is ConcessionPublicationFormKeySet {
    return Array.isArray(value);
}

function isRegimeDependent(
    value: ZkAboveThresholdFormKeys,
): value is ConcessionPublicationRegimeDependentFormKeySets {
    return !Array.isArray(value) && "standard" in value;
}

function selectZkAboveThreshold(
    formKeys: ConcessionPublicationFormKeysByCase,
    origin: ZkConcessionOrigin,
): ZkAboveThresholdFormKeys {
    return origin === ConcessionOrigin.Annex4Exception
        ? formKeys.zkAnnex4Above
        : formKeys.zkProcedureAbove;
}

const formKeySetByRegime: Readonly<
    Record<
        ConcessionNoticeRegime,
        keyof ConcessionPublicationRegimeDependentFormKeySets
    >
> = {
    [ConcessionNoticeRegime.Standard]: "standard",
    [ConcessionNoticeRegime.Light]: "light",
};

// The one regime the subject admits, or the operator's answer where it admits
// both; a regime the subject does not admit, or none where both are admitted,
// resolves to nothing rather than to a default.
function selectRegime(
    regimes: readonly ConcessionNoticeRegime[],
    regime: ConcessionNoticeRegime | null,
): Result<ConcessionNoticeRegime> {
    if (regime !== null) {
        return regimes.includes(regime)
            ? success(regime)
            : failure({
                  kind: failureKind.state,
                  messageKeyword:
                      keywords.concessions.errors
                          .awardNoticeRegimeNotApplicable,
              });
    }

    const [onlyRegime] = regimes;

    if (onlyRegime !== undefined && regimes.length === 1) {
        return success(onlyRegime);
    }

    return failure({
        kind: failureKind.state,
        messageKeyword:
            keywords.concessions.errors.awardNoticeRegimeChoiceMissing,
    });
}

const formKeysByKind: Readonly<
    Record<ConcessionPublicationKind, ConcessionPublicationFormKeysByCase>
> = {
    [ConcessionPublicationKind.AwardNotice]: awardNoticeFormKeys,
    [ConcessionPublicationKind.AmendmentNotice]: amendmentNoticeFormKeys,
};

export class ConcessionPublication extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private readonly _publicationFormId: string;
    private readonly _formKey: ConcessionPublicationFormKey;
    private readonly _kind: ConcessionPublicationKind;
    private _status: ConcessionPublicationStatus;
    private readonly _correctsPublicationId: string | null;
    private _noticeIdentifier: string | null;
    private _publicationNumber: string | null;
    private _publishedAt: Date | null;
    private _stateGazetteIssueNumber: string | null;
    private _stateGazetteIssueDate: Date | null;
    private _stateGazetteIssueDeferredAt: Date | null;
    private readonly _modificationGround: ConcessionModificationGround | null;

    public constructor(props: ConcessionPublicationProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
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
        this._modificationGround = props.modificationGround;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get publicationFormId(): string {
        return this._publicationFormId;
    }

    public get formKey(): ConcessionPublicationFormKey {
        return this._formKey;
    }

    public get kind(): ConcessionPublicationKind {
        return this._kind;
    }

    public get status(): ConcessionPublicationStatus {
        return this._status;
    }

    public get isAmendmentNotice(): boolean {
        return this._kind === ConcessionPublicationKind.AmendmentNotice;
    }

    // The publication this notice follows — the concession's most recent
    // published notice at the moment this one was created. Null on an award
    // notice.
    public get correctsPublicationId(): string | null {
        return this._correctsPublicationId;
    }

    public get noticeIdentifier(): string | null {
        return this._noticeIdentifier;
    }

    public get publicationNumber(): string | null {
        return this._publicationNumber;
    }

    // When this publication became public. A publication counts as part of the
    // concession's history only once it is stamped.
    public get publishedAt(): Date | null {
        return this._publishedAt ? new Date(this._publishedAt) : null;
    }

    // The Държавен вестник issue that carried the notice, recorded by the
    // officer who saw it appear. Null on every form but the ones announced out
    // of band: the below-threshold ЗК award notice and a ЗК amendment's
    // national notice.
    public get stateGazetteIssueNumber(): string | null {
        return this._stateGazetteIssueNumber;
    }

    public get stateGazetteIssueDate(): Date | null {
        return this._stateGazetteIssueDate
            ? new Date(this._stateGazetteIssueDate)
            : null;
    }

    public get stateGazetteIssueDeferredAt(): Date | null {
        return this._stateGazetteIssueDeferredAt
            ? new Date(this._stateGazetteIssueDeferredAt)
            : null;
    }

    // Why the amendment this notice announces was made — the routing input that
    // produced `formKey`, kept beside it so the register's record of that
    // decision survives apply-back, which deletes the amendment and moves this
    // row onto the original. Null on every notice whose routing had no choice to
    // make (docs/adr/0013-concession-amendment-publication-forms.md).
    //
    // Immutable: the notice is minted on the form this ground selected, so a
    // ground that could move would make a resolved form key retrospectively
    // wrong. An operator who chose wrongly deletes the drafted notice, and the
    // ground goes with the row.
    public get modificationGround(): ConcessionModificationGround | null {
        return this._modificationGround;
    }

    // Which forms a concession's publication step requires, decided by the
    // things that decide it: the notice's kind, the law the concession rests on,
    // and — under ЗК alone — its origin, whether it is above the European
    // threshold and, above it, the regimes its subject admits for an award
    // notice or the legal ground of the change for an amendment notice. An
    // unresolved ЗК threshold fails loudly rather than fall through to the
    // below-threshold forms, which would announce a European concession on a
    // national notice, and a missing ground or regime choice fails the same way
    // rather than pick one of the two sets it decides between.
    //
    // The ground enters the signature because Directive 2014/23/EU Article 43(1)
    // orders an Official Journal notice for two of the grounds it permits and for
    // none of the rest, so one amendment of one concession can produce either of
    // two sets (docs/adr/0013-concession-amendment-publication-forms.md). The
    // regime enters because Article 19 gives the social and other specific
    // services their own award notice, and a mixed subject leaves the choice to
    // the operator (docs/adr/0032-zk-light-regime-social-services-notices.md).
    // Every input is immutable once the notice exists, so a resolved set can
    // never become the wrong one.
    public static resolveConcessionPublicationFormKeys(
        input: ResolveConcessionPublicationFormKeyInput,
    ): Result<ConcessionPublicationFormKeySet> {
        const formKeys = formKeysByKind[input.kind];

        switch (input.law) {
            case ConcessionLaw.Zk: {
                if (typeof input.isAboveEuropeanThreshold !== "boolean") {
                    return failure({
                        kind: failureKind.state,
                        messageKeyword:
                            keywords.concessions.errors
                                .europeanThresholdMissing,
                    });
                }

                if (!input.isAboveEuropeanThreshold) {
                    return success(
                        input.origin === ConcessionOrigin.Annex4Exception
                            ? formKeys.zkAnnex4Below
                            : formKeys.zkProcedureBelow,
                    );
                }

                const aboveThreshold = selectZkAboveThreshold(
                    formKeys,
                    input.origin,
                );

                if (isFormKeySet(aboveThreshold)) {
                    return success(aboveThreshold);
                }

                if (isRegimeDependent(aboveThreshold)) {
                    const regimeResult = selectRegime(
                        input.regimes,
                        input.regime ?? null,
                    );

                    return regimeResult.isSuccess
                        ? success(
                              aboveThreshold[
                                  formKeySetByRegime[regimeResult.value]
                              ],
                          )
                        : regimeResult;
                }

                const ground = input.modificationGround ?? null;

                if (ground === null) {
                    return failure({
                        kind: failureKind.state,
                        messageKeyword:
                            keywords.concessions.errors
                                .amendmentModificationGroundMissing,
                    });
                }

                return success(
                    officialJournalModificationGrounds.has(ground)
                        ? aboveThreshold.officialJournal
                        : aboveThreshold.national,
                );
            }
            case ConcessionLaw.Zuchk:
                return success(formKeys.zuchk);
            case ConcessionLaw.Zpb:
                return success(formKeys.zpb);
            case ConcessionLaw.Zv:
                return success(formKeys.zv);
        }
    }

    // The sets this publication could still take, for the one case that has no
    // set until a question is answered — a ЗК amendment above the European
    // threshold whose ground is unset, under either ЗК origin. Null wherever the
    // routing already decides, so a caller reads "the operator must choose"
    // instead of inferring it from a failed resolution.
    //
    // Read off the same table `resolveConcessionPublicationFormKeys` switches
    // on, so the candidates offered can never be a set the routing would not
    // produce.
    public static listCandidateFormKeys(
        input: ResolveConcessionPublicationFormKeyInput,
    ): ConcessionPublicationGroundDependentFormKeySets | null {
        if (
            input.law !== ConcessionLaw.Zk ||
            input.isAboveEuropeanThreshold !== true ||
            (input.modificationGround ?? null) !== null
        ) {
            return null;
        }

        const aboveThreshold = selectZkAboveThreshold(
            formKeysByKind[input.kind],
            input.origin,
        );

        return isFormKeySet(aboveThreshold) || isRegimeDependent(aboveThreshold)
            ? null
            : aboveThreshold;
    }

    // The sets this publication could still take, for the case that has no set
    // until the regime is chosen — a ЗК award notice above the European
    // threshold for a concession whose subject admits both regimes, with no
    // regime chosen yet, under either ЗК origin. Null wherever the routing
    // already decides, including where the subject admits one regime alone.
    //
    // Read off the same table `resolveConcessionPublicationFormKeys` switches
    // on, as the ground-dependent candidates are.
    public static listCandidateRegimeFormKeys(
        input: ResolveConcessionPublicationFormKeyInput,
    ): ConcessionPublicationRegimeDependentFormKeySets | null {
        if (
            input.law !== ConcessionLaw.Zk ||
            input.isAboveEuropeanThreshold !== true ||
            (input.regime ?? null) !== null ||
            input.regimes.length < 2
        ) {
            return null;
        }

        const aboveThreshold = selectZkAboveThreshold(
            formKeysByKind[input.kind],
            input.origin,
        );

        return isRegimeDependent(aboveThreshold) ? aboveThreshold : null;
    }

    public static create(
        input: CreateConcessionPublicationInput,
    ): Result<ConcessionPublication> {
        const formKey = input.formKey.trim();

        if (!isValidConcessionPublicationFormKey(formKey)) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: validation.keywords.invalid,
                issues: [
                    {
                        path: ["formKey"],
                        messageKeyword: validation.keywords.invalid,
                    },
                ],
            });
        }

        const issues = [
            ...validation.validateUuId({
                path: ["concessionId"],
                value: input.concessionId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["publicationFormId"],
                value: input.publicationFormId,
                isRequired: true,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const kind = input.kind ?? ConcessionPublicationKind.AwardNotice;
        const modificationGround = input.modificationGround ?? null;
        const regime = input.regime ?? null;

        if (
            modificationGround !== null &&
            !isValidConcessionModificationGround(modificationGround)
        ) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: validation.keywords.invalid,
                issues: [
                    {
                        path: ["modificationGround"],
                        messageKeyword: validation.keywords.invalid,
                    },
                ],
            });
        }

        if (
            (regime !== null && !isValidConcessionNoticeRegime(regime)) ||
            (input.law === ConcessionLaw.Zk &&
                !input.regimes.every(isValidConcessionNoticeRegime))
        ) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: validation.keywords.invalid,
                issues: [
                    {
                        path: ["regime"],
                        messageKeyword: validation.keywords.invalid,
                    },
                ],
            });
        }

        // The row records one routing decision — the ground that went in and the
        // set of form keys that came out — so the decision is re-run here off the
        // same inputs, and a row the routing could not have produced for this
        // concession's case never persists. The form key alone could not carry
        // that check: the national amendment form serves cases that asked for a
        // ground and cases that asked no question, and only the law, origin and
        // threshold say which one this row is. Where a set has two keys, both
        // rows carry the ground, because both came out of the same decision.
        if (
            input.law === ConcessionLaw.Zk &&
            typeof input.isAboveEuropeanThreshold !== "boolean"
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.europeanThresholdMissing,
            });
        }

        const routingCase: ResolveConcessionPublicationFormKeyInput =
            input.law === ConcessionLaw.Zk
                ? {
                      kind,
                      law: input.law,
                      origin: input.origin,
                      isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
                      regimes: input.regimes,
                  }
                : { kind, law: input.law };

        const requiresGroundChoice =
            ConcessionPublication.listCandidateFormKeys(routingCase) !== null;
        const requiresRegimeChoice =
            ConcessionPublication.listCandidateRegimeFormKeys(routingCase) !==
            null;

        // A regime is recorded only where the subject left the operator a
        // choice: where it admits one regime the routing decides alone, and a
        // posted regime would be a second, redundant statement of it.
        if (requiresRegimeChoice && regime === null) {
            return failure({
                kind: failureKind.validation,
                messageKeyword:
                    keywords.concessions.errors.awardNoticeRegimeChoiceMissing,
                issues: [
                    {
                        path: ["regime"],
                        messageKeyword:
                            keywords.concessions.errors
                                .awardNoticeRegimeChoiceMissing,
                    },
                ],
            });
        }

        if (!requiresRegimeChoice && regime !== null) {
            return failure({
                kind: failureKind.validation,
                messageKeyword:
                    keywords.concessions.errors.awardNoticeRegimeNotApplicable,
                issues: [
                    {
                        path: ["regime"],
                        messageKeyword:
                            keywords.concessions.errors
                                .awardNoticeRegimeNotApplicable,
                    },
                ],
            });
        }

        if (requiresGroundChoice && modificationGround === null) {
            return failure({
                kind: failureKind.validation,
                messageKeyword:
                    keywords.concessions.errors
                        .amendmentModificationGroundMissing,
                issues: [
                    {
                        path: ["modificationGround"],
                        messageKeyword:
                            keywords.concessions.errors
                                .amendmentModificationGroundMissing,
                    },
                ],
            });
        }

        if (!requiresGroundChoice && modificationGround !== null) {
            return failure({
                kind: failureKind.validation,
                messageKeyword:
                    keywords.concessions.errors
                        .amendmentModificationGroundNotApplicable,
                issues: [
                    {
                        path: ["modificationGround"],
                        messageKeyword:
                            keywords.concessions.errors
                                .amendmentModificationGroundNotApplicable,
                    },
                ],
            });
        }

        const resolvedFormKeys =
            ConcessionPublication.resolveConcessionPublicationFormKeys(
                input.law === ConcessionLaw.Zk
                    ? {
                          kind,
                          law: input.law,
                          origin: input.origin,
                          isAboveEuropeanThreshold:
                              input.isAboveEuropeanThreshold,
                          regimes: input.regimes,
                          regime,
                          modificationGround,
                      }
                    : routingCase,
            );

        if (!resolvedFormKeys.isSuccess) {
            return resolvedFormKeys;
        }

        if (!resolvedFormKeys.value.includes(formKey)) {
            const mismatch = resolveFormKeyMismatch(modificationGround, regime);

            return failure({
                kind: failureKind.validation,
                messageKeyword: mismatch.messageKeyword,
                issues: [mismatch],
            });
        }

        return success(
            new ConcessionPublication({
                id: createUuid(),
                concessionId: input.concessionId,
                publicationFormId: input.publicationFormId,
                formKey,
                kind,
                status: ConcessionPublicationStatus.Draft,
                correctsPublicationId: input.correctsPublicationId ?? null,
                noticeIdentifier: null,
                publicationNumber: null,
                publishedAt: null,
                stateGazetteIssueNumber: null,
                stateGazetteIssueDate: null,
                stateGazetteIssueDeferredAt: null,
                modificationGround,
            }),
        );
    }

    // The officer reports the Държавен вестник issue that carried the notice,
    // which is what completes a publication no service will ever confirm. Only a
    // submitted notice can carry one: on any other status there is no announced
    // notice for an issue to belong to, and stamping one anyway would leave a
    // draft or an already published notice claiming a Gazette issue nobody
    // confirmed for it. The issue date is only bounded against the future: a
    // lawful issue may long predate the confirmation, and may even predate the
    // submission, since the notice is sent to the Gazette out of band.
    public recordStateGazetteIssue(
        input: RecordStateGazetteIssueInput,
    ): Result {
        if (
            this._status !== ConcessionPublicationStatus.Submitted ||
            this._stateGazetteIssueNumber !== null ||
            this._stateGazetteIssueDeferredAt !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .publicationNotAwaitingConfirmation,
            });
        }

        return this.applyStateGazetteIssue(input);
    }

    // Stamped in the transaction that publishes the notice, so it tells a reader
    // the officer has answered while the queued handlers have yet to catch up.
    public deferStateGazetteIssue(deferredAt: Date): Result {
        if (
            this._status !== ConcessionPublicationStatus.Submitted ||
            this._stateGazetteIssueNumber !== null ||
            this._stateGazetteIssueDeferredAt !== null
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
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
                    keywords.concessions.errors.stateGazetteIssueNotPending,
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

    // Reaching Published also stamps when that happened, in the same change as
    // the status itself, so a publication is never left recorded as published
    // with no publication date. The first stamp wins: a redelivered publication
    // event must not move the date the notice was published on.
    public syncStatus(
        status: ConcessionPublicationStatus,
        publishedAt?: Date,
    ): void {
        this._status = status;

        if (
            status === ConcessionPublicationStatus.Published &&
            this._publishedAt === null
        ) {
            this._publishedAt = publishedAt ?? new Date();
        }
    }

    // Records the published notice's identity on the link when it reaches
    // Published: the notice identifier and the publication number the provider
    // returned. No Bulgarian provider ever returns a number
    // (docs/adr/0013-concession-amendment-publication-forms.md), so the caller
    // may offer a sequence to mint one instead; it is used only when the
    // provider gave none and this entity's own already-loaded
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
        if (this._status !== ConcessionPublicationStatus.ReadyToSubmit) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.publicationFormNotReadyToSubmit,
            });
        }

        return success();
    }
}

// A form key outside the resolved set is reported against the answer that
// selected the set — the ground or the regime — where one was given, and
// against the key itself where the routing had no question to ask.
function resolveFormKeyMismatch(
    modificationGround: ConcessionModificationGround | null,
    regime: ConcessionNoticeRegime | null,
): { readonly path: string[]; readonly messageKeyword: string } {
    if (modificationGround !== null) {
        return {
            path: ["modificationGround"],
            messageKeyword:
                keywords.concessions.errors
                    .amendmentModificationGroundNotApplicable,
        };
    }

    if (regime !== null) {
        return {
            path: ["regime"],
            messageKeyword:
                keywords.concessions.errors.awardNoticeRegimeNotApplicable,
        };
    }

    return { path: ["formKey"], messageKeyword: validation.keywords.invalid };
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
                keywords.concessions.errors.stateGazetteIssueDateInFuture,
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
