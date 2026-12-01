// Centralized regular expressions shared by domain validators and zod schemas.

export const emailRegex = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
export const phoneRegex = /^\+?[\d\s\-()+.]{7,20}$/;
export const phoneMaxLength = 20;
export const postCodeRegex = /^\d{4}$/;
// Mirrors the TED eForms `url` field rule, which requires an explicit scheme or
// a `www.` prefix and restricts the remainder to an ASCII subset. A website
// address saved anywhere in the app is therefore accepted by TED at publication
// time, instead of being rejected there and sending the user back to the
// organisation profile to fix it. Anchored at the end, which TED's own pattern
// is not — stricter than TED is safe, looser is what causes the rejection.
export const websiteUrlRegex =
    /^(?:(?:https?|ftps?|sftp):\/\/|w{3}\d?\.)[\w?!./:;,\-=#+*%@"()&]+$/i;

export const websiteUrlMaxLength = 400;
