import { StringType } from "./string-type";

// Above the EU threshold, the name is a candidate for TED's eForms BT-21
// ("Title"), which caps at 400 characters (field-metadata/19.json). Below the
// threshold, or under a special law where the threshold does not apply (null),
// only the BG-only national forms ever bind it, and those allow 1000.
export function concessionNameMaxLength(
    isAboveEuropeanThreshold: boolean | null,
): number {
    return isAboveEuropeanThreshold === true
        ? StringType.Text400
        : StringType.Text1000;
}
