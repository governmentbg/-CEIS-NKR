const tedPublicationNumberPattern = /^\d{1,8}-(19|20)\d{2}$/;
const ojsCitationPattern = /^((19|20)\d{2})\/S \d{1,3}-(\d{1,8})$/;

// eForms accepts a pre-eForms TED notice only by its publication number
// ("<number>-<year>"), never by its OJ S citation ("<year>/S <issue>-<number>").
export function toTedPublicationNumber(
    ojsNumber: string | null,
): string | null {
    const value = ojsNumber?.trim() ?? "";

    if (tedPublicationNumberPattern.test(value)) {
        return value;
    }

    const citation = ojsCitationPattern.exec(value);

    if (!citation) {
        return null;
    }

    const [, year, , number] = citation;

    return `${number}-${year}`;
}
