import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import nextEnv from "@next/env";
import {
    defineConfig,
    type TestProjectInlineConfiguration,
} from "vitest/config";

// Vitest runs with NODE_ENV=test, so @next/env loads `.env.test` (plus `.env`,
// skipping `.env.local`). A CI/shell-provided DATABASE_URL must win over the
// committed default.
Reflect.set(process.env, "NODE_ENV", process.env.NODE_ENV ?? "test");

const runtimeDatabaseUrl = process.env.DATABASE_URL;
nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
if (runtimeDatabaseUrl) {
    process.env.DATABASE_URL = runtimeDatabaseUrl;
}

const srcPath = fileURLToPath(new URL("./src", import.meta.url));
const serverOnlyNoop = fileURLToPath(
    new URL(
        "./src/building-blocks/infrastructure/runtime/server-only.noop.ts",
        import.meta.url,
    ),
);

const alias = [
    { find: /^server-only$/, replacement: serverOnlyNoop },
    { find: /^@\//, replacement: `${srcPath}/` },
];

const sourceFiles = readdirSync(srcPath, { recursive: true, encoding: "utf8" });

// Test files share one module graph per worker (`isolate: false`), so a module
// mock declared in one file would leak into, or miss, modules another file
// already loaded. Unit and component files that mock modules run in an
// isolated sibling project instead, found by scanning so a new mock moves its
// file there without config changes. Integration files must route every mock
// through src/tests/integration/mocks.ts, which the check below enforces.
function testFilesDeclaringModuleMocks(suffix: RegExp): string[] {
    return sourceFiles
        .filter(
            (file) =>
                suffix.test(file) &&
                /\bvi\.(mock|doMock|unmock|doUnmock)\(/.test(
                    readFileSync(join(srcPath, file), "utf8"),
                ),
        )
        .map((file) => `src/${file.replaceAll("\\", "/")}`);
}

// Glob metacharacters (Next.js route folders such as `[id]` or `(group)`)
// become single-character wildcards so the exact path still matches on every
// platform.
function asExactPathPattern(file: string): string {
    return file.replace(/[()[\]{}*?!]/g, "?");
}

function splitByModuleMocks(
    project: TestProjectInlineConfiguration & {
        test: { name: string; include: string[]; exclude?: string[] };
    },
    filesDeclaringModuleMocks: string[],
): TestProjectInlineConfiguration[] {
    const isolatedFilePatterns =
        filesDeclaringModuleMocks.map(asExactPathPattern);

    return [
        {
            ...project,
            test: {
                ...project.test,
                exclude: [
                    ...(project.test.exclude ?? []),
                    ...isolatedFilePatterns,
                ],
                isolate: false,
            },
        },
        {
            ...project,
            test: {
                ...project.test,
                name: `${project.test.name}-isolated`,
                include: isolatedFilePatterns,
            },
        },
    ];
}

const integrationTestFilesDeclaringModuleMocks = testFilesDeclaringModuleMocks(
    /\.integration\.test\.ts$/,
);

if (integrationTestFilesDeclaringModuleMocks.length > 0) {
    throw new Error(
        [
            "Integration tests run without per-file isolation and must not mock modules themselves.",
            "Register the mock in src/tests/integration/mocks.ts and drive it through src/tests/integration/module-test-doubles.ts:",
            ...integrationTestFilesDeclaringModuleMocks.map(
                (file) => `  ${file}`,
            ),
        ].join("\n"),
    );
}

export default defineConfig({
    resolve: { alias },
    test: {
        coverage: {
            provider: "v8",
            reporter: ["text-summary", "cobertura"],
            include: ["src/**/*.ts"],
            exclude: ["src/tests/**", "src/**/tests/**", "src/generated/**"],
        },
        projects: [
            ...splitByModuleMocks(
                {
                    resolve: { alias },
                    test: {
                        name: "unit",
                        environment: "node",
                        include: ["src/**/*.test.ts"],
                        exclude: ["src/**/*.integration.test.ts"],
                        setupFiles: ["./src/tests/unit/setup.ts"],
                    },
                },
                testFilesDeclaringModuleMocks(/(?<!\.integration)\.test\.ts$/),
            ),
            ...splitByModuleMocks(
                {
                    // No React plugin: Vite's own Oxc transform handles JSX,
                    // and Fast Refresh is a dev-server concern tests do not
                    // need.
                    oxc: { jsx: { runtime: "automatic" } },
                    resolve: { alias },
                    test: {
                        name: "component",
                        environment: "jsdom",
                        include: ["src/**/*.test.tsx"],
                        setupFiles: ["./src/tests/component/setup.ts"],
                    },
                },
                testFilesDeclaringModuleMocks(/\.test\.tsx$/),
            ),
            {
                resolve: { alias },
                test: {
                    name: "integration",
                    environment: "node",
                    include: ["src/**/*.integration.test.ts"],
                    globalSetup: ["./src/tests/integration/global-setup.ts"],
                    setupFiles: [
                        "./src/tests/integration/mocks.ts",
                        "./src/tests/integration/setup.ts",
                    ],
                    sequence: { setupFiles: "list" },
                    fileParallelism: true,
                    pool: "threads",
                    isolate: false,
                    hookTimeout: 30_000,
                    testTimeout: 20_000,
                },
            },
        ],
    },
});
