// The concession root opens no form. A required catch-all cannot match the
// root itself, and an optional one would clash with the root page's
// specificity, so the slot names the root explicitly.
export default function ConcessionFormNavRootRoute() {
    return null;
}
