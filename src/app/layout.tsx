import type { Metadata } from "next";
import { Geist, Geist_Mono, Sofia_Sans } from "next/font/google";

import {
    getRequestLocale,
    getTranslator,
    loadLanguageCatalogue,
    str,
} from "@/building-blocks/application/localization";
import { LocalizationProvider } from "@/building-blocks/application/localization-client";

import "./globals.css";
import { cn } from "@/components/lib/utils";
import { Toaster } from "@/components/ui/sonner";

const sofiaSans = Sofia_Sans({
    subsets: ["latin", "cyrillic"],
    variable: "--font-sans",
});

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslator();

    return {
        description: t(str.core.productName),
        icons: {
            apple: { sizes: "180x180", url: "/apple-touch-icon.png" },
            icon: [
                {
                    sizes: "32x32",
                    type: "image/png",
                    url: "/favicon-32x32.png",
                },
                {
                    sizes: "16x16",
                    type: "image/png",
                    url: "/favicon-16x16.png",
                },
            ],
        },
        manifest: "/site.webmanifest",
        // Pages set only their own part; the template appends the product name
        // so every document title distinguishes the page before it repeats the
        // site. `default` covers routes that set no title of their own.
        title: {
            default: t(str.core.productName),
            template: `%s — ${t(str.core.productName)}`,
        },
    };
}

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const locale = await getRequestLocale();
    const languageCatalogue = await loadLanguageCatalogue(locale);

    return (
        <html
            lang={locale}
            className={cn(
                "h-full",
                "antialiased",
                geistSans.variable,
                geistMono.variable,
                "font-sans",
                sofiaSans.variable,
            )}
        >
            <body className="min-h-full flex flex-col overflow-y-scroll">
                <LocalizationProvider
                    languageCatalogue={languageCatalogue}
                    locale={locale}
                >
                    {children}
                    <Toaster
                        position="top-center"
                        offset={32}
                        duration={4000}
                    />
                </LocalizationProvider>
            </body>
        </html>
    );
}
