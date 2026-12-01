import { DocumentNameMaxLength } from "@/building-blocks/document";

const extension = ".pdf";
const pathSeparatorPattern = /[/\\]/g;

// «{document type} - {control name} - версия {N}.pdf», truncated before the
// extension so the stored name fits the document name column. `Document`
// refuses path separators, which a free-text control name may contain.
export function buildPreliminaryControlDocumentFileName({
    documentTypeName,
    controlName,
    versionLabel,
}: {
    readonly documentTypeName: string;
    readonly controlName: string;
    readonly versionLabel: string;
}): string {
    const baseName = `${documentTypeName} - ${controlName} - ${versionLabel}`
        .replace(pathSeparatorPattern, "-")
        .slice(0, DocumentNameMaxLength - extension.length)
        .trimEnd();

    return `${baseName}${extension}`;
}
