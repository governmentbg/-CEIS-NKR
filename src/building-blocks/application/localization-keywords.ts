// The pure keyword ID tree, split out from `./localization` (server:
// next/headers) and `./localization-client` ("use client") so a value that
// needs to be readable from both a Server and a Client Component — such as a
// status-to-label map read by both a public page and a client badge — has an
// entry point that carries neither taint. Importing `str` from either of
// those two instead would make Next.js replace it with an empty client
// reference (or fail the build) the moment the other kind of component reads it.
export type { Keyword } from "./localization/keywords";
export { str } from "./localization/keywords";
