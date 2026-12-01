import "server-only";

import { ConcessionLaw } from "../../../../domain/concession-law";
import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormCorrigendumSeedData,
    PublicationFormFieldBinding,
    PublicationFormInitialAnswers,
    PublicationFormPageLayout,
    PublicationFormSchema,
    PublicationFormSeed,
    PublicationFormValidationReport,
} from "../../../domain";
import {
    BgPublicationFormKey,
    bgFormKeyPrefix,
} from "../../../domain/bg-form-keys";
import { evaluatePublicationFormRules } from "../../../domain/publication-form-constraint-validation";
import { clearHiddenAnswers } from "../../../domain/publication-form-hidden-answers";
import { PublicationFormKind } from "../../../domain/publication-form-kind";
import { releaseReadOnly } from "../../../domain/publication-form-read-only-release";
import { createNoticeIdentifier } from "../notice-identifier";
import type {
    AwaitsPublicationConfirmationOptions,
    PublicationFormCatalogEntry,
    PublicationFormProvider,
    PublicationFormSubmissionReceipt,
    PublicationFormValidationOptions,
} from "../publication-form-provider";
import {
    type BgFormDefinition,
    getBgFormDefinition,
    getLatestBgFormDefinition,
    listLatestBgFormDefinitions,
} from "./definitions/registry";
import {
    buildBgp001ConcedentOrganizationValues,
    buildBgp001CorrigendumChangeAnswers,
    buildBgp001InitialAnswers,
    buildBgp001ReadOnlyNodeKeys,
} from "./seeds/bgp001.seed";
import {
    buildConcessionAmendmentNoticeConcedentOrganizationValues,
    buildConcessionAmendmentNoticeInitialAnswers,
    buildConcessionAmendmentNoticeReadOnlyNodeKeys,
} from "./seeds/concession-amendment-notice.seed";
import {
    buildConcessionExecutionInfoCarriedOverAnswers,
    buildConcessionExecutionInfoConcedentOrganizationValues,
    buildConcessionExecutionInfoInitialAnswers,
    buildConcessionExecutionInfoReadOnlyNodeKeys,
} from "./seeds/concession-execution-info.seed";
import {
    buildRepeatProcedureNoticeConcedentOrganizationValues,
    buildRepeatProcedureNoticeCorrigendumChangeAnswers,
    buildRepeatProcedureNoticeInitialAnswers,
    buildRepeatProcedureNoticeReadOnlyNodeKeys,
} from "./seeds/repeat-procedure-notice.seed";
import {
    buildZkAnnex4OpenConcessionLotConcedentOrganizationValues,
    buildZkAnnex4OpenConcessionLotInitialAnswers,
    buildZkAnnex4OpenConcessionLotReadOnlyNodeKeys,
} from "./seeds/zk-annex4-open-concession-lot.seed";
import {
    buildZkAwardNoticeConcedentOrganizationValues,
    buildZkAwardNoticeInitialAnswers,
    buildZkAwardNoticeReadOnlyNodeKeys,
} from "./seeds/zk-award-notice.seed";
import {
    buildZpbOpenConcessionLotConcedentOrganizationValues,
    buildZpbOpenConcessionLotInitialAnswers,
    buildZpbOpenConcessionLotReadOnlyNodeKeys,
} from "./seeds/zpb-open-concession-lot.seed";
import {
    buildZuchkAwardNoticeConcedentOrganizationValues,
    buildZuchkAwardNoticeInitialAnswers,
    buildZuchkAwardNoticeReadOnlyNodeKeys,
} from "./seeds/zuchk-award-notice.seed";
import {
    buildZvOpenConcessionLotConcedentOrganizationValues,
    buildZvOpenConcessionLotInitialAnswers,
    buildZvOpenConcessionLotReadOnlyNodeKeys,
} from "./seeds/zv-open-concession-lot.seed";

// What the app owns rather than asks of the author: the answers a new form
// starts with, the subset the concedent profile keeps refreshed, the node ids
// the editor therefore locks, and — for a form that can be corrected — the
// change block a corrigendum carries. Keyed per form so a second Bulgarian form
// brings its own seed without touching the provider.
interface BgFormSeed {
    readonly buildInitialAnswers: (
        seed: PublicationFormSeed,
    ) => PublicationFormInitialAnswers;
    readonly buildConcedentOrganizationValues: (
        organization: ConcedentOrganizationSeedData,
    ) => Record<PublicationFormAnswerKey, string>;
    readonly readOnlyNodeKeys: () => readonly PublicationFormAnswerKey[];
    readonly buildCorrigendumChangeAnswers?: (
        corrigendum: PublicationFormCorrigendumSeedData,
    ) => Record<PublicationFormAnswerKey, string>;
}

const seedsByFormKey: Readonly<Record<string, BgFormSeed>> = {
    [BgPublicationFormKey.ProcedureOpeningNotice]: {
        buildInitialAnswers: buildBgp001InitialAnswers,
        buildConcedentOrganizationValues:
            buildBgp001ConcedentOrganizationValues,
        readOnlyNodeKeys: buildBgp001ReadOnlyNodeKeys,
        buildCorrigendumChangeAnswers: buildBgp001CorrigendumChangeAnswers,
    },
    [BgPublicationFormKey.ZkConcessionAwardNotice]: {
        buildInitialAnswers: buildZkAwardNoticeInitialAnswers,
        buildConcedentOrganizationValues:
            buildZkAwardNoticeConcedentOrganizationValues,
        readOnlyNodeKeys: buildZkAwardNoticeReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ZuchkConcessionAwardNotice]: {
        buildInitialAnswers: buildZuchkAwardNoticeInitialAnswers,
        buildConcedentOrganizationValues:
            buildZuchkAwardNoticeConcedentOrganizationValues,
        readOnlyNodeKeys: buildZuchkAwardNoticeReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ConcessionAmendmentNotice]: {
        buildInitialAnswers: buildConcessionAmendmentNoticeInitialAnswers,
        buildConcedentOrganizationValues:
            buildConcessionAmendmentNoticeConcedentOrganizationValues,
        readOnlyNodeKeys: buildConcessionAmendmentNoticeReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ZpbOpenConcessionLot]: {
        buildInitialAnswers: buildZpbOpenConcessionLotInitialAnswers,
        buildConcedentOrganizationValues:
            buildZpbOpenConcessionLotConcedentOrganizationValues,
        readOnlyNodeKeys: buildZpbOpenConcessionLotReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ZvOpenConcessionLot]: {
        buildInitialAnswers: buildZvOpenConcessionLotInitialAnswers,
        buildConcedentOrganizationValues:
            buildZvOpenConcessionLotConcedentOrganizationValues,
        readOnlyNodeKeys: buildZvOpenConcessionLotReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ZkAnnex4OpenConcessionLot]: {
        buildInitialAnswers: buildZkAnnex4OpenConcessionLotInitialAnswers,
        buildConcedentOrganizationValues:
            buildZkAnnex4OpenConcessionLotConcedentOrganizationValues,
        readOnlyNodeKeys: buildZkAnnex4OpenConcessionLotReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.ConcessionExecutionInfo]: {
        buildInitialAnswers: buildConcessionExecutionInfoInitialAnswers,
        buildConcedentOrganizationValues:
            buildConcessionExecutionInfoConcedentOrganizationValues,
        readOnlyNodeKeys: buildConcessionExecutionInfoReadOnlyNodeKeys,
    },
    [BgPublicationFormKey.RepeatProcedureNotice]: {
        buildInitialAnswers: buildRepeatProcedureNoticeInitialAnswers,
        buildConcedentOrganizationValues:
            buildRepeatProcedureNoticeConcedentOrganizationValues,
        readOnlyNodeKeys: buildRepeatProcedureNoticeReadOnlyNodeKeys,
        buildCorrigendumChangeAnswers:
            buildRepeatProcedureNoticeCorrigendumChangeAnswers,
    },
};

// The forms that restate an earlier publication of the same subject: the yearly
// execution report carries a few standing facts from the concession's previous
// published report. Keyed per form like the seeds, so a form absent here starts
// from its seed alone.
const carriedOverAnswersByFormKey: Readonly<
    Record<
        string,
        (
            previousAnswers: PublicationFormAnswers,
        ) => PublicationFormInitialAnswers
    >
> = {
    [BgPublicationFormKey.ConcessionExecutionInfo]:
        buildConcessionExecutionInfoCarriedOverAnswers,
};

// The forms whose publication an officer confirms rather than the pipeline.
// Each is announced in Държавен вестник out of band, and the issue that carried
// them cannot be known while the notice is being filled, so the hand-over parks
// at Submitted until the officer reports the issue. Every other Bulgarian form is
// absent from this set and so keeps publishing at submit, which is what makes the
// default the existing behaviour.
const formKeysAwaitingPublicationConfirmation: ReadonlySet<string> = new Set([
    BgPublicationFormKey.ZkConcessionAwardNotice,
    BgPublicationFormKey.ProcedureOpeningNotice,
    BgPublicationFormKey.RepeatProcedureNotice,
]);

// The forms that wait for a Gazette issue under one law only. The concession
// amendment notice serves ЗК and ЗУЧК alike, but only a ЗК amendment is
// announced in Държавен вестник — below the threshold, and above it on every
// ground but чл. 138 and 139, which route to TED instead — so the key cannot
// answer and the concession's law does. A ЗУЧК amendment keeps publishing at
// submit, as its award notice does.
const formKeysAwaitingPublicationConfirmationUnderLaw: Readonly<
    Record<string, ConcessionLaw>
> = {
    [BgPublicationFormKey.ConcessionAmendmentNotice]: ConcessionLaw.Zk,
};

// The corrigenda that wait for a Gazette issue of their own. A correction of the
// national opening notice is itself announced in Държавен вестник, so it is
// published by the issue that carries it rather than by the hand-over — the same
// regime as the notice it corrects, and what makes the amendment it carries apply
// back on confirmation instead of within seconds of submit
// (docs/adr/0022-procedure-amendment-gazette-publication.md). The repeat
// procedure notice's correction is announced the same way
// (docs/adr/0033-repeat-procedure-notice.md).
//
// A corrigendum reuses the key of the notice it corrects, so this is a set of its
// own rather than a flag on the one above: ted:cn-19 corrigenda keep TED's
// confirmation sweep, and the two open-lot Формуляри keep publishing at submit.
const corrigendumFormKeysAwaitingPublicationConfirmation: ReadonlySet<string> =
    new Set([
        BgPublicationFormKey.ProcedureOpeningNotice,
        BgPublicationFormKey.RepeatProcedureNotice,
    ]);

// The Bulgarian notices a corrigendum may be created for. The procedure opening
// notice is corrected exactly as its TED counterpart is, and so is the notice
// that opens a repeat procedure. The ЗК and ЗУЧК
// concession notices have no correction path, and the amendment notice is
// closed for a second reason as well: a contract modification is not a
// correction of a notice but a new notice about a changed contract. The
// open-lot Формуляри are the exception among the concession forms: their
// amendment IS a corrigendum — the whole record filled again, superseding
// without erasing — so their keys are open here.
// See docs/adr/0011-bulgarian-procedure-corrigendum.md,
// docs/adr/0013-concession-amendment-publication-forms.md,
// docs/adr/0014-zpb-zv-concession-lot-forms.md and
// docs/adr/0023-zk-annex4-exception-concessions.md.
const corrigendumFormKeys: ReadonlySet<string> = new Set<string>([
    BgPublicationFormKey.ProcedureOpeningNotice,
    BgPublicationFormKey.RepeatProcedureNotice,
    BgPublicationFormKey.ZpbOpenConcessionLot,
    BgPublicationFormKey.ZvOpenConcessionLot,
    BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
]);

function requireDefinition(formKey: string, version: string): BgFormDefinition {
    const definition = getBgFormDefinition(formKey, version);

    if (!definition) {
        throw new Error(
            `Bulgarian form definition "${formKey}" version "${version}" is not registered.`,
        );
    }

    return definition;
}

// Validation is ours: there is no XSD, no Schematron and no external validation
// service, so the shared declarative evaluator is the whole implementation.
// Publication has no counterparty either, yet this family still walks the same
// status transitions as the eForms one: `submit` records the hand-over without
// transmitting anything, and because there is no publication status to poll the
// shared pipeline completes the attempt as published on the spot.
export const bgProvider: PublicationFormProvider = {
    kind: PublicationFormKind.BgNational,
    formKeyPrefix: bgFormKeyPrefix,

    async listForms(): Promise<PublicationFormCatalogEntry[]> {
        return listLatestBgFormDefinitions().map((definition) => ({
            formKey: definition.formKey,
            kind: PublicationFormKind.BgNational,
            providerVersion: definition.version,
            title: definition.title,
        }));
    },

    async compileSchema(
        formKey: string,
        version: string,
    ): Promise<PublicationFormSchema> {
        return requireDefinition(formKey, version).schema;
    },

    getPageLayout(
        formKey: string,
        version: string,
    ): PublicationFormPageLayout | null {
        return getBgFormDefinition(formKey, version)?.pageLayout ?? null;
    },

    listBindings(formKey: string): readonly PublicationFormFieldBinding[] {
        return getLatestBgFormDefinition(formKey)?.bindings ?? [];
    },

    // The authored definition locks a node wherever it appears; the seed locks
    // the exact answers it wrote.
    listReadOnlyNodeIds(formKey: string): readonly string[] {
        return getLatestBgFormDefinition(formKey)?.readOnlyNodeIds ?? [];
    },

    listReadOnlyNodeKeys(formKey: string): readonly PublicationFormAnswerKey[] {
        return seedsByFormKey[formKey]?.readOnlyNodeKeys() ?? [];
    },

    buildInitialAnswers(
        formKey: string,
        seed: PublicationFormSeed,
    ): PublicationFormInitialAnswers {
        return (
            seedsByFormKey[formKey]?.buildInitialAnswers(seed) ?? {
                values: {},
                repeatableInstances: {},
            }
        );
    },

    // Only a form of the same key carries into a new one: the answer keys are
    // the definition's own node ids, so another form's answers name nothing
    // here.
    buildCarriedOverAnswers(
        formKey: string,
        _version: string,
        previousAnswers: PublicationFormAnswers,
    ): PublicationFormInitialAnswers {
        const build = carriedOverAnswersByFormKey[formKey];

        if (!build || previousAnswers.formKey !== formKey) {
            return { values: {}, repeatableInstances: {} };
        }

        return build(previousAnswers);
    },

    supportsCorrigendum(formKey: string): boolean {
        return corrigendumFormKeys.has(formKey);
    },

    // A Bulgarian corrigendum is the whole corrected notice plus a reference to
    // the publication it corrects, mirroring the eForms mechanism; the reference
    // is the form's own hidden change block.
    buildCorrigendumChangeAnswers(
        formKey: string,
        corrigendum: PublicationFormCorrigendumSeedData,
    ): Record<PublicationFormAnswerKey, string> {
        return (
            seedsByFormKey[formKey]?.buildCorrigendumChangeAnswers?.(
                corrigendum,
            ) ?? {}
        );
    },

    buildConcedentOrganizationValues(
        formKey: string,
        organization: ConcedentOrganizationSeedData,
    ): Record<PublicationFormAnswerKey, string> {
        return (
            seedsByFormKey[formKey]?.buildConcedentOrganizationValues(
                organization,
            ) ?? {}
        );
    },

    async validate(
        answers: PublicationFormAnswers,
        options?: PublicationFormValidationOptions,
    ): Promise<PublicationFormValidationReport> {
        const { schema } = requireDefinition(
            answers.formKey,
            answers.providerVersion,
        );

        return evaluatePublicationFormRules(
            options?.readOnlyRelease
                ? releaseReadOnly(schema, options.readOnlyRelease)
                : schema,
            answers,
        );
    },

    clearHiddenAnswers(
        answers: PublicationFormAnswers,
    ): PublicationFormAnswers {
        return clearHiddenAnswers(
            requireDefinition(answers.formKey, answers.providerVersion).schema,
            answers,
        );
    },

    // A notice whose submission deadline must still be in the future cannot be
    // certified once and submitted whenever: the same answers stop being valid
    // as the days pass, so every submission revalidates.
    validationDependsOnCurrentDate: true,

    // Nothing is transmitted: the registry is the publisher, so recording the
    // accepted hand-over is the whole external step. Being the publisher is also
    // why the identifier is minted here — nobody else registers this notice, and
    // a later corrigendum has to be able to name the publication it corrects.
    async submit(): Promise<PublicationFormSubmissionReceipt> {
        return {
            outcome: "accepted",
            externalId: createNoticeIdentifier(),
            rawResponse: { publishedBy: PublicationFormKind.BgNational },
        };
    },

    // Two cases the form key cannot answer on its own: a corrigendum reuses the
    // key of the notice it corrects, and the concession amendment notice serves
    // laws with different regimes. Which set applies is decided by what the
    // instance is, not by what it is filed on.
    awaitsPublicationConfirmation(
        formKey: string,
        options?: AwaitsPublicationConfirmationOptions,
    ): boolean {
        if (options?.isCorrigendum) {
            return corrigendumFormKeysAwaitingPublicationConfirmation.has(
                formKey,
            );
        }

        const awaitingLaw =
            formKeysAwaitingPublicationConfirmationUnderLaw[formKey];

        if (awaitingLaw) {
            return options?.concessionLaw === awaitingLaw;
        }

        return formKeysAwaitingPublicationConfirmation.has(formKey);
    },
};
