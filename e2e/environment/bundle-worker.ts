import { build, type Plugin } from "esbuild";

import { bundledWorkerPath } from "./bundled-worker-path";

// Under tsx the worker resolves thousands of source files one by one at start,
// which takes minutes on Windows; bundled, it starts in seconds. Packages stay
// external so the worker runs the same dependency code as the tsx script.
const workerRuntimePlugin: Plugin = {
    name: "worker-runtime",
    setup(pluginBuild) {
        // The module barrels the worker imports also export UI, which pulls
        // stylesheets into its graph; the worker renders nothing.
        pluginBuild.onResolve({ filter: /\.css$/ }, (args) => ({
            path: args.path,
            namespace: "ignored-css",
        }));
        pluginBuild.onLoad({ filter: /.*/, namespace: "ignored-css" }, () => ({
            contents: "",
            loader: "js",
        }));
        // `next` has no `exports` map, so plain Node ESM needs the file
        // extension tsx would otherwise add.
        pluginBuild.onResolve({ filter: /^next\/[a-z-]+$/ }, (args) => ({
            path: `${args.path}.js`,
            external: true,
        }));
    },
};

export async function bundleWorker(): Promise<void> {
    await build({
        entryPoints: ["src/workers/background-jobs.worker.ts"],
        bundle: true,
        platform: "node",
        format: "esm",
        target: "node24",
        packages: "external",
        tsconfig: "tsconfig.scripts.json",
        outfile: bundledWorkerPath,
        logLevel: "warning",
        plugins: [workerRuntimePlugin],
    });
}
