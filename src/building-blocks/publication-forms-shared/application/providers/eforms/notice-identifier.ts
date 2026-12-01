// The TED submit response carries no notice identifier, so the id TED
// registered the notice under (BT-701, the businessId used by every later
// lifecycle query) is read back from the submitted XML itself. Our own
// serializer emits the element in this exact shape.
export function extractNoticeIdentifier(noticeXml: string): string | null {
    const match = noticeXml.match(
        /<cbc:ID schemeName="notice-id">([^<]+)<\/cbc:ID>/,
    );

    return match?.[1] ?? null;
}
