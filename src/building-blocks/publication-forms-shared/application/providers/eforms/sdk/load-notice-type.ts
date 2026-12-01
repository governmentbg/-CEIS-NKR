import "server-only";

import { vendoredNoticeTypes } from "./generated/notice-types.generated";

export interface EformsContentNode {
    readonly id: string;
    readonly contentType: "group" | "field";
    readonly displayType: string;
    readonly description?: string;
    readonly _label?: string;
    readonly readOnly?: boolean;
    readonly hidden?: boolean;
    // The fixed value TED prefills into a hidden field of this subtype (e.g.
    // BT-09(a) "CrossBorderLaw"). Untyped in the SDK schema, so validated at use.
    readonly _presetValue?: unknown;
    readonly _repeatable?: unknown;
    readonly nodeId?: string;
    // Identifier-scheme metadata on entity groups (e.g. Organisations): the
    // scheme, the field holding the technical id, and the field holding the caption.
    readonly _idScheme?: string;
    readonly _identifierFieldId?: string;
    readonly _captionFieldId?: string;
    readonly content?: readonly EformsContentNode[];
}

export interface EformsNoticeType {
    readonly sdkVersion: string;
    readonly noticeId: string;
    readonly content: readonly EformsContentNode[];
    // The notice-level fields the subtype carries outside its form groups. They
    // are laid out in no section, so a preset value declared here is the only
    // source for the element it fills.
    readonly metadata?: readonly EformsContentNode[];
}

export function loadNoticeType(
    sdkVersion: string,
    noticeId: string,
): EformsNoticeType | null {
    const notice = vendoredNoticeTypes[sdkVersion]?.[noticeId];

    return notice ? (notice as EformsNoticeType) : null;
}
