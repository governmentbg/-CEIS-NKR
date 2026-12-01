import "server-only";

import { pretty, render, toPlainText } from "@react-email/render";
import type { ReactElement } from "react";

export type RenderEmailTemplateInput = {
    readonly prettyHtml?: boolean;
    readonly template: ReactElement;
};

export type RenderedEmailTemplate = {
    readonly html: string;
    readonly text: string;
};

export async function renderEmailTemplate({
    prettyHtml = false,
    template,
}: RenderEmailTemplateInput): Promise<RenderedEmailTemplate> {
    const renderedHtml = await render(template);
    const html = prettyHtml ? await pretty(renderedHtml) : renderedHtml;

    return {
        html,
        text: toPlainText(renderedHtml),
    };
}
