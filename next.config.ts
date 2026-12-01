import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Emit a self-contained server bundle in `.next/standalone` so the runtime
    // image only needs Node plus the traced dependencies, not the full toolchain.
    output: "standalone",
    // The CI/production image (docker/Dockerfile.ci) is built once, without
    // this value, and reused unchanged for every environment. Falling back to
    // a placeholder here — instead of at each `process.env.NEXT_PUBLIC_*`
    // read site — bakes the placeholder into every occurrence in the client
    // bundle in one place, for docker/substitute-public-env.cjs to rewrite to
    // the real value at container startup. Keep this token in sync with
    // `PUBLIC_ENV_PLACEHOLDERS` there.
    env: {
        NEXT_PUBLIC_MAPTILER_API_KEY:
            process.env.NEXT_PUBLIC_MAPTILER_API_KEY ??
            "__RUNTIME_NEXT_PUBLIC_MAPTILER_API_KEY__",
    },
    // Keep the PDF renderer out of the bundler: it relies on pdfkit/fontkit
    // Node internals and must run as a plain external dependency on the server.
    serverExternalPackages: ["@react-pdf/renderer", "systeminformation"],
    // The PDF templates read the PT Serif and Lora font files from
    // node_modules at runtime, by a path file tracing cannot follow statically.
    // Include the woff files so they ship in the standalone output, each with
    // the licence text the SIL Open Font License requires to travel with them.
    outputFileTracingIncludes: {
        "/**": [
            "./node_modules/@fontsource/pt-serif/files/*.woff",
            "./node_modules/@fontsource/pt-serif/LICENSE",
            "./node_modules/@fontsource/lora/files/*.woff",
            "./node_modules/@fontsource/lora/LICENSE",
        ],
    },
    // Since 16.3 `next dev` upserts a managed block into AGENTS.md and
    // CLAUDE.md whenever it detects a coding agent. Those files are
    // project-owned instructions that must not change without review.
    agentRules: false,
    experimental: {
        authInterrupts: true,
        // Defaults to true in Next 16 — must be set explicitly, omitting the key
        // leaves it on. Its persistent cache went stale across dev-server
        // restarts and served 404s for routes that resolve fine on a clean
        // cache, which cost a `rm -rf .next` every time. The faster cold start
        // is not worth that; re-evaluate on a future Next.
        turbopackFileSystemCacheForDev: false,
        // Build-time caching is a separate flag and is unaffected.
        turbopackFileSystemCacheForBuild: true,
    },
    // Narrowly scoped to what the rich text editor's page/external embeds
    // need: same-origin iframes plus each registered embed provider's host
    // (see src/building-blocks/domain/external-embed.ts), and stopping this
    // app's own pages from being framed elsewhere. Not a full CSP (no
    // script-src/style-src/etc.) — that's separate follow-up work,
    // deliberately kept out of this change.
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    {
                        key: "Content-Security-Policy",
                        value: "frame-src 'self' https://www.youtube-nocookie.com https://nkrspravki.government.bg https://nkr-metabase.uslugi.io; frame-ancestors 'self'",
                    },
                ],
            },
        ];
    },
};

export default nextConfig;
