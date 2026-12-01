export const languageCookieName = "nkr_language";

export const languageCookieOptions = {
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
    sameSite: "lax",
} as const;
