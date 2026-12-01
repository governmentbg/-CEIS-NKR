import type { AnyExtension } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import {
    TableCellWithBackground,
    TableHeaderWithBackground,
} from "./table-cell-background-extension";

export type RichTextEditorFeature = "fontFamily" | "code" | "codeBlock";

// Shared by the editable RichTextEditor and any read-only renderer of the
// same content, so both stay in sync with whatever tags/marks the base
// editor is able to produce. Image is included here (unlike file
// attachments/embeds) because every consumer uses it unconfigured; the
// image *upload* button/route stays consumer-specific. Consumers needing
// more (file attachments, embeds, ...) layer their own extensions on top via
// the `extraExtensions` prop instead of this factory growing per-consumer.
export function createRichTextEditorExtensions({
    editable,
    disabledFeatures = [],
}: {
    readonly editable: boolean;
    // Disabling the extension (not only its toolbar control) keeps pasted
    // content from producing the feature either.
    readonly disabledFeatures?: ReadonlyArray<RichTextEditorFeature>;
}): AnyExtension[] {
    const isDisabled = (feature: RichTextEditorFeature) =>
        disabledFeatures.includes(feature);

    return [
        StarterKit.configure({
            heading: { levels: [2, 3] },
            link: { openOnClick: !editable },
            ...(isDisabled("code") ? { code: false } : {}),
            ...(isDisabled("codeBlock") ? { codeBlock: false } : {}),
        }),
        TextStyleKit.configure({
            backgroundColor: false,
            lineHeight: false,
            ...(isDisabled("fontFamily") ? { fontFamily: false } : {}),
        }),
        TextAlign.configure({ types: ["heading", "paragraph"] }),
        Highlight.configure({ multicolor: true }),
        Image,
        TableKit.configure({
            table: {
                resizable: true,
                allowTableNodeSelection: true,
                renderWrapper: true,
            },
            tableCell: false,
            tableHeader: false,
        }),
        TableCellWithBackground,
        TableHeaderWithBackground,
    ];
}
