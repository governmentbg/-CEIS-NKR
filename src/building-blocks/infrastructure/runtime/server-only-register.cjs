const Module = require("node:module");
const path = require("node:path");

const serverOnlyNoopPath = path.join(__dirname, "server-only.noop.cjs");
const resolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveServerOnly(
    request,
    parent,
    isMain,
    options,
) {
    if (request === "server-only") {
        return serverOnlyNoopPath;
    }

    return resolveFilename.call(this, request, parent, isMain, options);
};
