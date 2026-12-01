import { pixelBasedPreset, type TailwindConfig } from "react-email";

/**
 * Email-scoped Tailwind theme. Email clients do not support `oklch()` or `rem`
 * units reliably, so the brand palette from `globals.css` is mirrored here as
 * hex values and the `pixelBasedPreset` converts spacing/sizing to `px`.
 */
export const emailTailwindConfig: TailwindConfig = {
    presets: [pixelBasedPreset],
    theme: {
        extend: {
            colors: {
                blacks: {
                    50: "#f2f3f4",
                    200: "#ccd1d3",
                    600: "#66747c",
                    700: "#4d5d66",
                },
                blue: {
                    50: "#e9eef2",
                    100: "#cbd6e0",
                    200: "#a2b5c7",
                    300: "#7693ac",
                    400: "#4d7394",
                    500: "#26547c",
                    600: "#204769",
                    700: "#1b3c58",
                    800: "#163047",
                    900: "#112638",
                },
                orange: {
                    50: "#fff8e7",
                    100: "#ffeec6",
                    200: "#ffe199",
                    300: "#fed36a",
                    400: "#fec63d",
                    500: "#feb912",
                    600: "#d89d0f",
                    700: "#b4830d",
                    800: "#91690a",
                    900: "#725308",
                },
                success: {
                    900: "#4e7a00",
                },
            },
            fontFamily: {
                // Native system UI font per platform (San Francisco on Apple,
                // Segoe UI on Windows, Roboto on Android), with web-safe
                // fallbacks for older email clients. No custom/web fonts, since
                // clients like Outlook and Gmail do not load them reliably.
                sans: [
                    "-apple-system",
                    "BlinkMacSystemFont",
                    '"Segoe UI"',
                    "Roboto",
                    "Helvetica",
                    "Arial",
                    "sans-serif",
                ],
            },
        },
    },
};
