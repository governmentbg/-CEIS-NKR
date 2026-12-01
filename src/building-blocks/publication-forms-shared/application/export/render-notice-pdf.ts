import "server-only";

import type { Translator } from "../../../application/localization";
import type { CultureType } from "../../../domain/culture-type";
import { renderPdfToBuffer } from "../../../pdf";
import { PublicationFormDocumentPdf } from "../../documents/publication-form-document.pdf";
import { buildPublicationFormPrintModel } from "../../documents/publication-form-print-model";
import type { PublicationFormAnswers } from "../../domain";
import { getFormSchema } from "../catalog/get-form-schema";
import { getProviderForFormKey } from "../providers/provider-registry";

export interface RenderNoticePdfInput {
    readonly answers: PublicationFormAnswers;
    readonly title: string;
    readonly translate: Translator;
    readonly locale: CultureType;
    // The notice artifact to render, when the notice already has one: the exact
    // XML a published notice was submitted as. Absent for a preview, which
    // serializes the current answers on the fly instead.
    readonly serializedOutput?: string | null;
    // The schema version to lay the document out against. A published notice
    // passes the version its submission recorded; a preview omits it and follows
    // the version the answers were last edited under.
    readonly providerVersion?: string;
}

// Produces the PDF bytes of one notice. A provider that renders its own notices
// wins over the registry's template — TED's rendering is how a published eForms
// notice reads — and everything else is rendered from the schema and answers.
export async function renderNoticePdf({
    answers,
    title,
    translate,
    locale,
    serializedOutput,
    providerVersion,
}: RenderNoticePdfInput): Promise<Buffer> {
    const provider = getProviderForFormKey(answers.formKey);

    if (provider?.renderPdf) {
        if (serializedOutput) {
            return provider.renderPdf(serializedOutput);
        }

        if (!provider.serializeOutput) {
            throw new Error(
                `Provider for form key "${answers.formKey}" renders notices but serializes none.`,
            );
        }

        const { content } = await provider.serializeOutput(answers);

        return provider.renderPdf(content);
    }

    const schema = await getFormSchema(
        answers.formKey,
        providerVersion ?? answers.providerVersion,
    );

    return renderPdfToBuffer(
        PublicationFormDocumentPdf({
            model: buildPublicationFormPrintModel({
                title,
                schema,
                answers,
                translate,
                locale,
            }),
        }),
    );
}
