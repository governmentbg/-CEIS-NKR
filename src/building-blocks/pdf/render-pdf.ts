import "server-only";

import { renderToBuffer } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { ensurePdfFontsRegistered } from "./pdf-fonts";

type PdfDocumentElement = Parameters<typeof renderToBuffer>[0];

// Callers pass a `<Document>` element authored with @react-pdf primitives;
// the concrete DocumentProps element type is asserted here so feature code
// does not need to import react-pdf's internal prop types.
export async function renderPdfToBuffer(
    document: ReactElement,
): Promise<Buffer> {
    ensurePdfFontsRegistered();

    return renderToBuffer(document as PdfDocumentElement);
}
