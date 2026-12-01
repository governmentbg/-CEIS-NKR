import "server-only";

import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormCorrigendumSeedData,
    PublicationFormFieldBinding,
    PublicationFormInitialAnswers,
    PublicationFormSchema,
    PublicationFormSection,
    PublicationFormSeed,
    PublicationFormValidationIssue,
    PublicationFormValidationReport,
    VisibilityPredicate,
} from "../../../domain";
import { answerKey } from "../../../domain/publication-form-answers";
import { PublicationFormKind } from "../../../domain/publication-form-kind";
import { TedPublicationFormKey } from "../../../domain/ted-form-keys";
import {
    getTedENoticeClient,
    TedSubmissionOutcomeUnknownError,
} from "../../../infrastructure/eforms/ted-enotice-client";
import { createNoticeIdentifier } from "../notice-identifier";
import type {
    PublicationFormCatalogEntry,
    PublicationFormProvider,
    PublicationFormPublicationStatus,
    PublicationFormSubmissionReceipt,
    SerializedOutput,
} from "../publication-form-provider";
import { buildCarriedOverAnswers } from "./carried-over-answers";
import {
    compileNoticeSchema,
    listSubtypeHiddenNodeIds,
} from "./compile-notice-schema";
import { isCvsErrorBody, parseCvsXsdErrorIssues } from "./cvs-error-report";
import { extractNoticeIdentifier } from "./notice-identifier";
import { noticeLanguage } from "./notice-language";
import { parseNoticeStatusResponse } from "./parse-notice-status-response";
import { parseNoticeSubmitResponse } from "./parse-submit-response";
import { currentEformsSdkVersion } from "./sdk/current-sdk-version";
import { type EformsNoticeType, loadNoticeType } from "./sdk/load-notice-type";
import {
    type EformsSerializationModel,
    loadSerializationModel,
} from "./sdk/load-serialization-model";
import { buildCorrigendumChangeValues } from "./seeds/corrigendum.seed";
import type { EformsPresetField } from "./serialization/build-conceptual-model";
import {
    formatEformsDate,
    formatEformsTime,
} from "./serialization/date-format";
import { serializeAnswersToUbl } from "./serialization/serialize-ubl";
import type { EformsSubtypeDescriptor } from "./subtypes/eforms-subtype";
import { findEformsSubtype, listEformsSubtypes } from "./subtypes/registry";
import { mapSvrlAssertionsToIssues } from "./svrl/map-svrl-to-nodes";
import { parseSvrl } from "./svrl/parse-svrl";

// ISO 639-1 language for the human-readable messages in the CVS report.
// Bulgarian for this registry's authors; TED falls back to English for the
// rules it has not translated, and XSD/lexical failures are English regardless.
const validationReportLanguage = "bg";

// ISO 639-1 language for the labels in a TED rendering of the notice. Bulgarian,
// matching the export locale: the notice is a Bulgarian legal artifact and the
// document never follows the reader's interface language.
const renderLanguage = "bg";

export const eformsTedFormKeyPrefix = "ted:";

// The subtypes a corrigendum may be created for: the two opening notices, each
// corrected on its own subtype, since TED requires a change notice to keep the
// notice type of the notice it changes. The award notices have no correction
// path, and a contract modification is a new notice about a changed contract
// rather than a correction of an earlier one, so those stay closed by
// construction rather than by circumstance.
const corrigendumFormKeys: ReadonlySet<string> = new Set<string>([
    TedPublicationFormKey.ConcessionNotice,
    TedPublicationFormKey.PriorInformationNotice,
]);

export const eformsProvider: PublicationFormProvider = {
    kind: PublicationFormKind.EformsTed,
    formKeyPrefix: eformsTedFormKeyPrefix,

    async listForms(): Promise<PublicationFormCatalogEntry[]> {
        return listEformsSubtypes().map((subtype) => ({
            formKey: subtype.formKey,
            kind: PublicationFormKind.EformsTed,
            providerVersion: currentEformsSdkVersion,
            title: subtype.title,
        }));
    },

    async compileSchema(
        formKey: string,
        version: string,
    ): Promise<PublicationFormSchema> {
        return compileFormSchema(formKey, version);
    },

    listBindings(formKey: string): readonly PublicationFormFieldBinding[] {
        return findEformsSubtype(formKey)?.bindings ?? [];
    },

    listReadOnlyNodeKeys(formKey: string): readonly PublicationFormAnswerKey[] {
        return findEformsSubtype(formKey)?.buildReadOnlyNodeKeys() ?? [];
    },

    buildInitialAnswers(
        formKey: string,
        seed: PublicationFormSeed,
    ): PublicationFormInitialAnswers {
        return (
            findEformsSubtype(formKey)?.buildInitialAnswers(seed) ?? {
                values: {},
                repeatableInstances: {},
            }
        );
    },

    // Only an eForms notice can be carried into another: the answer keys are
    // the SDK's node ids, so a Bulgarian form's answers name nothing here.
    buildCarriedOverAnswers(
        formKey: string,
        version: string,
        previousAnswers: PublicationFormAnswers,
    ): PublicationFormInitialAnswers {
        if (!findEformsSubtype(previousAnswers.formKey)) {
            return { values: {}, repeatableInstances: {} };
        }

        return buildCarriedOverAnswers(
            previousAnswers,
            compileFormSchema(formKey, version),
            requireSubtype(formKey).buildReadOnlyNodeKeys(),
        );
    },

    supportsCorrigendum(formKey: string): boolean {
        return corrigendumFormKeys.has(formKey);
    },

    // The Change section is notice-level and shared by every eForms subtype, so
    // the same overlay turns any subtype into a corrigendum.
    buildCorrigendumChangeAnswers(
        _formKey: string,
        corrigendum: PublicationFormCorrigendumSeedData,
    ): Record<PublicationFormAnswerKey, string> {
        return buildCorrigendumChangeValues(corrigendum);
    },

    buildConcedentOrganizationValues(
        formKey: string,
        organization: ConcedentOrganizationSeedData,
    ): Record<PublicationFormAnswerKey, string> {
        return (
            findEformsSubtype(formKey)?.buildConcedentOrganizationValues(
                organization,
            ) ?? {}
        );
    },

    async validate(
        answers: PublicationFormAnswers,
    ): Promise<PublicationFormValidationReport> {
        const model = loadRequiredSerializationModel(answers.providerVersion);
        const noticeXml = serializeNotice(answers, model);

        const { contentType, body } = await getTedENoticeClient().validate({
            noticeXml,
            language: validationReportLanguage,
            validationMode: "DYNAMIC",
        });

        const issues = isCvsErrorBody(contentType, body)
            ? parseCvsXsdErrorIssues(body)
            : mapReportIssues(body, model, answers);

        return {
            passed: issues.every((issue) => issue.severity !== "error"),
            issues,
            checkedAt: new Date().toISOString(),
        };
    },

    async serializeOutput(
        answers: PublicationFormAnswers,
    ): Promise<SerializedOutput> {
        const model = loadRequiredSerializationModel(answers.providerVersion);

        return {
            contentType: "application/xml",
            content: serializeNotice(answers, model),
        };
    },

    // TED renders the notice itself, which is what gives the document the
    // section numbering and layout of a published eForms notice — the SDK
    // notice type carries no point numbers of its own. Rendering is not a
    // submission attempt: nothing is stored and no identifier is handed to TED.
    async renderPdf(serializedOutput: string): Promise<Buffer> {
        const { content } = await getTedENoticeClient().renderNotice({
            noticeXml: serializedOutput,
            language: renderLanguage,
        });

        return content;
    },

    // Submits the exact stored notice XML of an attempt (never a
    // re-serialization, which would mint fresh notice identifiers). TED's
    // response carries no notice id, so the businessId every later lifecycle
    // query needs is read back from the submitted XML.
    async submit(
        noticeXml: string,
        noticeAuthorEmail: string,
    ): Promise<PublicationFormSubmissionReceipt> {
        const externalId = extractNoticeIdentifier(noticeXml);
        let body: string;

        try {
            ({ body } = await getTedENoticeClient().submit({
                noticeXml,
                noticeAuthorEmail,
            }));
        } catch (error) {
            if (!(error instanceof TedSubmissionOutcomeUnknownError)) {
                throw error;
            }

            return {
                outcome: "unknown",
                externalId,
                rawResponse: {
                    submissionOutcomeUnknown: true,
                    reason: error.message,
                    cause:
                        error.cause instanceof Error
                            ? error.cause.message
                            : String(error.cause),
                },
            };
        }

        const { accepted, rawResponse } = parseNoticeSubmitResponse(body);

        // An accepted notice without a BT-701 identifier cannot be polled, but
        // TED holds it, so the attempt must still be recorded as submitted —
        // throwing would reopen the form and a resubmission would publish a
        // duplicate. The status polling reports the missing identifier.
        return {
            outcome: accepted ? "accepted" : "rejected",
            externalId,
            rawResponse,
        };
    },

    // Polls the lifecycle of a submitted notice by the identifier the submit
    // receipt recorded (BT-701), translating TED's notice statuses into the
    // neutral published/pending/notPublished outcome.
    async checkPublicationStatus(
        externalId: string,
    ): Promise<PublicationFormPublicationStatus> {
        const { body } = await getTedENoticeClient().getNoticeStatus({
            noticeId: externalId,
        });

        return parseNoticeStatusResponse(body);
    },
};

// Parses an SVRL (Schematron-stage) report and maps its failed assertions back
// to answer keys. A body that is neither a JSON error nor a recognisable SVRL
// report is unexpected and surfaces as a service failure.
function mapReportIssues(
    body: string,
    model: EformsSerializationModel,
    answers: PublicationFormAnswers,
): PublicationFormValidationIssue[] {
    const { isReport, assertions } = parseSvrl(body);

    if (!isReport) {
        throw new Error(
            "TED CVS returned a response that is neither an SVRL report nor a known error body.",
        );
    }

    return mapSvrlAssertionsToIssues(assertions, model, answers);
}

function loadRequiredSerializationModel(
    providerVersion: string,
): EformsSerializationModel {
    const model = loadSerializationModel(providerVersion);

    if (!model) {
        throw new Error(
            `eForms serialization model for SDK ${providerVersion} is not vendored.`,
        );
    }

    return model;
}

// Serializes answers into the exact UBL notice used for both validation and
// submission: notice-header fields filled in, hidden values pruned by the same
// visibility predicates the editor uses, and SDK preset values emitted for the
// group instances the answers materialize, so what CVS validates is what would
// be submitted.
function serializeNotice(
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
): string {
    const prepared = withNoticeHeader(answers);
    const schema = compileFormSchema(
        prepared.formKey,
        prepared.providerVersion,
    );

    return serializeAnswersToUbl(
        prepared,
        model,
        buildVisibilityMap(schema),
        buildSerializationPresets(schema),
        buildHiddenNodeIds(schema, requireSubtype(prepared.formKey).noticeId),
    );
}

function compileFormSchema(
    formKey: string,
    version: string,
): PublicationFormSchema {
    const { noticeId, structuralInstanceCounts } = requireSubtype(formKey);

    return compileNoticeSchema(
        formKey,
        loadRequiredNoticeType(noticeId, version),
        structuralInstanceCounts,
    );
}

function loadRequiredNoticeType(
    noticeId: string,
    version: string,
): EformsNoticeType {
    const noticeType = loadNoticeType(version, noticeId);

    if (!noticeType) {
        throw new Error(
            `eForms notice type ${noticeId} for SDK ${version} is not vendored.`,
        );
    }

    return noticeType;
}

function requireSubtype(formKey: string): EformsSubtypeDescriptor {
    const subtype = findEformsSubtype(formKey);

    if (!subtype) {
        throw new Error(`Unknown eForms form key "${formKey}".`);
    }

    return subtype;
}

// Values left in nodes the SDK `forbidden` rules hide must not reach the notice
// (CVS would reject them), so serialization is gated by the same compiled
// `visibleWhen` predicates the editor uses.
function buildVisibilityMap(
    schema: PublicationFormSchema,
): Readonly<Record<string, VisibilityPredicate>> {
    const map: Record<string, VisibilityPredicate> = {};

    for (const [id, node] of Object.entries(schema.nodes)) {
        if (node.constraints?.visibleWhen) {
            map[id] = node.constraints.visibleWhen;
        }
    }

    return map;
}

// Pairs every preset-carrying node with the other nodes of its own form group:
// an answer on any of those siblings materializes the group in the notice, at
// which point the preset must be emitted alongside it.
function buildSerializationPresets(
    schema: PublicationFormSchema,
): readonly EformsPresetField[] {
    const presets: EformsPresetField[] = [];

    const walk = (section: PublicationFormSection): void => {
        if (section.hidden) {
            return;
        }

        const nodeIds = section.children
            .filter((child) => child.kind === "node")
            .map((child) => child.nodeId);

        for (const nodeId of nodeIds) {
            const presetValue = schema.nodes[nodeId]?.presetValue;

            if (presetValue == null) {
                continue;
            }

            presets.push({
                fieldId: nodeId,
                value: presetValue,
                siblingFieldIds: nodeIds.filter((id) => id !== nodeId),
            });
        }

        for (const child of section.children) {
            if (child.kind === "section") {
                walk(child.section);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section);
    }

    return presets;
}

// Every node under a section this registry hides (e.g. GR-Procedure-LotDistribution),
// plus the fields the subtype itself forbids (e.g. OPT-170-Tenderer on subtypes 32 and 40).
// Neither has a wizard step, so stale answers left in them by an earlier draft
// carry no `visibleWhen` gate and would otherwise reach the notice — they must
// be dropped at serialization regardless of any predicate. Nodes hidden for
// carrying a technical identifier scheme are deliberately not collected: hidden
// from the author, they still must serialize.
function buildHiddenNodeIds(
    schema: PublicationFormSchema,
    noticeId: string,
): ReadonlySet<string> {
    const hidden = new Set<string>(listSubtypeHiddenNodeIds(noticeId));

    const walk = (
        section: PublicationFormSection,
        underHidden: boolean,
    ): void => {
        const sectionHidden = underHidden || Boolean(section.hidden);

        for (const child of section.children) {
            if (child.kind === "node") {
                if (sectionHidden) {
                    hidden.add(child.nodeId);
                }
            } else {
                walk(child.section, sectionHidden);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section, false);
    }

    return hidden;
}

// The notice-header values that identify the notice to TED and make it a valid
// UBL document. Some are generated per notice, the rest are fixed by the subtype
// and come from its descriptor — TED reads BT-01/BT-02/BT-03 and the SubTypeCode
// to select the notice type, so an empty header fails with an "XML notice type
// selection error". The author never enters any of them, so the provider
// supplies them at serialization time.
function buildNoticeHeaderValues(
    subtype: EformsSubtypeDescriptor,
    providerVersion: string,
): Record<PublicationFormAnswerKey, string> {
    const now = new Date();
    const header: Record<PublicationFormAnswerKey, string> = {
        "OPT-001-notice#0": "2.3",
        "OPT-002-notice#0": customizationId(providerVersion),
        "BT-701-notice#0": createNoticeIdentifier(),
        "BT-702(a)-notice#0": noticeLanguage,
        "BT-04-notice#0": createNoticeIdentifier(),
        "BT-757-notice#0": "01",
        "BT-05(a)-notice#0": formatEformsDate(now),
        "BT-05(b)-notice#0": formatEformsTime(now),
    };

    for (const [nodeId, value] of Object.entries(subtype.noticeHeader)) {
        header[answerKey(nodeId)] = value;
    }

    return header;
}

// The values the SDK notice type itself prefills into its notice-level metadata
// fields. Those fields sit outside every form group, so nothing else in the
// pipeline emits them — and subtype 32 and 40 need one: their ContractAwardNotice
// root makes `cac:TenderResult` mandatory in the UBL schema while eForms reports
// the award in its own extension instead, so the SDK fills the element through
// OPT-999 ("Dummy Tender Award Date"). Without it every award and amendment
// notice fails the CVS lexical stage before a single rule runs. A `{…}`
// placeholder (BT-05's `{NOW}`) is generated in the header above instead and is
// skipped here.
function buildMetadataPresetValues(
    noticeType: EformsNoticeType,
): Record<PublicationFormAnswerKey, string> {
    const values: Record<PublicationFormAnswerKey, string> = {};

    for (const field of noticeType.metadata ?? []) {
        if (
            field.contentType !== "field" ||
            typeof field._presetValue !== "string" ||
            field._presetValue.startsWith("{")
        ) {
            continue;
        }

        values[answerKey(field.id)] = field._presetValue;
    }

    return values;
}

// Fills the notice-header keys the author cannot set, leaving any already-present
// value untouched so an explicit answer always wins.
function withNoticeHeader(
    answers: PublicationFormAnswers,
): PublicationFormAnswers {
    const subtype = requireSubtype(answers.formKey);
    const header = {
        ...buildMetadataPresetValues(
            loadRequiredNoticeType(subtype.noticeId, answers.providerVersion),
        ),
        ...buildNoticeHeaderValues(subtype, answers.providerVersion),
    };

    const values = { ...answers.values };
    for (const [key, value] of Object.entries(header) as [
        PublicationFormAnswerKey,
        string,
    ][]) {
        if (values[key] == null || values[key] === "") {
            values[key] = value;
        }
    }

    return { ...answers, values };
}

// eForms CustomizationID is the SDK's major.minor line, e.g. "1.14.0" →
// "eforms-sdk-1.14".
function customizationId(providerVersion: string): string {
    const [major, minor] = providerVersion.split(".");

    return `eforms-sdk-${major}.${minor}`;
}

export function getCurrentEformsSdkVersion(): string {
    return currentEformsSdkVersion;
}
