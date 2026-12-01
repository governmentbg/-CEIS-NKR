import { awardAmendmentLayout } from "./layouts/award-amendment";
import { awardNoticeLayout } from "./layouts/award-notice";
import { beachAwardNoticeLayout } from "./layouts/beach-award-notice";
import { corrigendumLayout } from "./layouts/corrigendum";
import { corrigendumConsolidatedLayout } from "./layouts/corrigendum-consolidated";
import { earlyAwardAmendmentLayout } from "./layouts/early-award-amendment";
import { earlyAwardNoticeLayout } from "./layouts/early-award-notice";
import { mineralAndWaterResourcesAmendmentLayout } from "./layouts/mineral-and-water-resources-amendment";
import { mineralAndWaterResourcesAwardNoticeLayout } from "./layouts/mineral-and-water-resources-award-notice";
import { nationalNoticeLayout } from "./layouts/national-notice";
import type { LegacyNoticeLayout } from "./legacy-notice-layout";
import { type LegacyXmlElement, selectElements } from "./legacy-notice-xml";

const mineralAndWaterResourcesSubjects = new Set([
    "Концесия за добив на минерална вода",
    "Концесия за добив на подземни богатства",
]);
const beachSubject = "Концесия за морски плаж";
const earlyAwardDocumentType = "Възлагане на концесия";
const earlyAmendmentDocumentType = "Изменение на възложена концесия";

// `exported` is linked as the form's document; a corrigendum also has its
// correction notice, which the old portal published from the same XML.
export interface LegacyNoticeLayouts {
    readonly exported: LegacyNoticeLayout;
    readonly correctionNotice: LegacyNoticeLayout | null;
}

// A corrigendum's XML can be indistinguishable from a national notice's: one
// that corrects nothing carries the same empty `Corrections` elements some
// national notices do. Whether it is one is therefore the caller's to say.
export function chooseLegacyNoticeLayouts(
    root: LegacyXmlElement,
    isCorrigendum: boolean,
): LegacyNoticeLayouts | null {
    switch (root.name) {
        case "ConcessionaireProcedure":
            return isCorrigendum
                ? {
                      exported: corrigendumConsolidatedLayout,
                      correctionNotice: corrigendumLayout,
                  }
                : { exported: nationalNoticeLayout, correctionNotice: null };
        case "AssignedConcession":
            return {
                exported:
                    selectElements(root, "Corrections").length > 0
                        ? chooseAmendmentLayout(root)
                        : chooseAwardLayout(root),
                correctionNotice: null,
            };
        default:
            return null;
    }
}

// The old portal chose an award notice's preview page by its concession
// subject and document type, whatever the lot's number.
function chooseAwardLayout(root: LegacyXmlElement): LegacyNoticeLayout {
    const subject = firstText(root, "Concession/ConcessionSubject/Name");

    if (mineralAndWaterResourcesSubjects.has(subject)) {
        return mineralAndWaterResourcesAwardNoticeLayout;
    }

    if (subject === beachSubject) {
        return beachAwardNoticeLayout;
    }

    return firstText(root, "DocumentType/Name") === earlyAwardDocumentType
        ? earlyAwardNoticeLayout
        : awardNoticeLayout;
}

// An amendment prints as the old portal's amendment notice page
// (`/Preview/AssignedConcessionCorrection/…`), not its consolidated version of
// the concession; beaches share the page of the other subjects.
function chooseAmendmentLayout(root: LegacyXmlElement): LegacyNoticeLayout {
    if (
        mineralAndWaterResourcesSubjects.has(
            firstText(root, "Concession/ConcessionSubject/Name"),
        )
    ) {
        return mineralAndWaterResourcesAmendmentLayout;
    }

    return firstText(root, "DocumentType/Name") === earlyAmendmentDocumentType
        ? earlyAwardAmendmentLayout
        : awardAmendmentLayout;
}

function firstText(root: LegacyXmlElement, path: string): string {
    return selectElements(root, path)[0]?.text ?? "";
}
