import { toSafeReturnUrl } from "@/building-blocks/infrastructure/authentication";

export function resolveLoginReturnUrl(
    value: FormDataEntryValue | string | null | undefined,
) {
    return toSafeReturnUrl(typeof value === "string" ? value : null);
}
