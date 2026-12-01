import "server-only";

import { renderPdfToBuffer } from "../../../pdf";
import { toNoticeDocumentFileName } from "../export/notice-document-naming";
import { chooseLegacyNoticeLayouts } from "./choose-legacy-notice-layout";
import { LegacyNoticeDocumentPdf } from "./legacy-notice-document.pdf";
import type {
    LegacyNoticeCurrency,
    LegacyNoticeLayout,
} from "./legacy-notice-layout";
import {
    buildLegacyNoticePrintModel,
    type LegacyNoticePrintModel,
} from "./legacy-notice-print-model";
import {
    type LegacyXmlElement,
    parseLegacyNoticeXml,
    withRegistryValues,
} from "./legacy-notice-xml";

// What the owning module holds about a migrated corrigendum and its XML does
// not: the procedure's Lot ID and the Държавен вестник issue of its concession
// notice, both printed in the correction notice's Раздел III, and the names the
// module gives its corrigendum's two documents.
export interface LegacyCorrigendumReference {
    readonly publicationFormId: string;
    readonly lotId: string | null;
    readonly noticeStateGazetteIssueNumber: string | null;
    readonly noticeStateGazetteIssueDate: Date | null;
    readonly correctionNoticeFileName: string;
    readonly consolidatedVersionFileName: string;
}

export interface PreparedLegacyNoticeDocument {
    readonly model: LegacyNoticePrintModel;
    readonly fileName: string;
}

export type PreparedLegacyNotice =
    | {
          readonly isPrintable: true;
          readonly exported: PreparedLegacyNoticeDocument;
          readonly correctionNotice: PreparedLegacyNoticeDocument | null;
      }
    | {
          readonly isPrintable: false;
          readonly reason: string;
          readonly unmappedPaths: readonly string[];
      };

interface BuiltLegacyNoticeDocument extends PreparedLegacyNoticeDocument {
    readonly layoutName: string;
    readonly unmappedPaths: readonly string[];
}

// Throws on an XML it cannot read or a value it cannot format; the caller
// records either as the form's failure.
export function prepareLegacyNotice({
    xml,
    currency,
    corrigendum,
}: {
    readonly xml: string;
    readonly currency: LegacyNoticeCurrency;
    readonly corrigendum: LegacyCorrigendumReference | null;
}): PreparedLegacyNotice {
    const root = parseLegacyNoticeXml(xml);
    const layouts = chooseLegacyNoticeLayouts(root, corrigendum !== null);

    if (!layouts) {
        return {
            isPrintable: false,
            reason: `No layout matches the root element "${root.name}".`,
            unmappedPaths: [],
        };
    }

    const exported = buildDocument(
        layouts.exported,
        root,
        currency,
        corrigendum?.consolidatedVersionFileName,
    );
    const correctionNotice =
        layouts.correctionNotice && corrigendum
            ? buildDocument(
                  layouts.correctionNotice,
                  withRegistryValues(
                      root,
                      corrigendumRegistryValues(corrigendum),
                  ),
                  currency,
                  corrigendum.correctionNoticeFileName,
              )
            : null;
    const incomplete = [exported, correctionNotice].filter(
        (document): document is BuiltLegacyNoticeDocument =>
            document !== null && document.unmappedPaths.length > 0,
    );

    if (incomplete.length > 0) {
        const unmappedPaths = [
            ...new Set(
                incomplete.flatMap((document) => document.unmappedPaths),
            ),
        ];

        return {
            isPrintable: false,
            reason: `The ${incomplete.map((document) => document.layoutName).join(" and ")} layout does not account for ${unmappedPaths.length} path(s).`,
            unmappedPaths,
        };
    }

    return {
        isPrintable: true,
        exported: toPrepared(exported),
        correctionNotice: correctionNotice && toPrepared(correctionNotice),
    };
}

function buildDocument(
    layout: LegacyNoticeLayout,
    root: LegacyXmlElement,
    currency: LegacyNoticeCurrency,
    fileName: string | undefined,
): BuiltLegacyNoticeDocument {
    const { model, unmappedPaths } = buildLegacyNoticePrintModel(
        layout,
        root,
        currency,
    );

    return {
        model,
        fileName: fileName ?? toNoticeDocumentFileName(model.title),
        layoutName: layout.name,
        unmappedPaths,
    };
}

function toPrepared({
    model,
    fileName,
}: BuiltLegacyNoticeDocument): PreparedLegacyNoticeDocument {
    return { model, fileName };
}

function corrigendumRegistryValues(
    corrigendum: LegacyCorrigendumReference,
): Record<string, string> {
    return {
        LotId: corrigendum.lotId ?? "",
        NoticeStateGazetteIssueNumber:
            corrigendum.noticeStateGazetteIssueNumber ?? "",
        NoticeStateGazetteIssueDate:
            corrigendum.noticeStateGazetteIssueDate
                ?.toISOString()
                .slice(0, 10) ?? "",
    };
}

export function renderLegacyNoticePdf(
    model: LegacyNoticePrintModel,
): Promise<Buffer> {
    return renderPdfToBuffer(LegacyNoticeDocumentPdf({ model }));
}
