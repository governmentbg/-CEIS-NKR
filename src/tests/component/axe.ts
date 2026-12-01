import axe, { type AxeResults, type RunOptions } from "axe-core";
import { expect } from "vitest";

// Rules that need real layout or a whole document, which jsdom does not
// provide. axe reports them as inapplicable rather than passing, so leaving
// them on would be misleading: a green test would suggest contrast was checked.
// These belong to the browser-level suite.
const rulesRequiringABrowser = [
    "color-contrast",
    "target-size",
    "scrollable-region-focusable",
] as const;

const componentRunOptions: RunOptions = {
    rules: Object.fromEntries(
        rulesRequiringABrowser.map((rule) => [rule, { enabled: false }]),
    ),
    // A fragment rendered in isolation has no landmarks, no <h1> and no
    // page title, so the document-scoped checks would fail every component.
    runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
    },
};

export async function runAxe(
    container: Element,
    options?: RunOptions,
): Promise<AxeResults> {
    return await axe.run(container, { ...componentRunOptions, ...options });
}

function formatViolations(results: AxeResults): string {
    return results.violations
        .map((violation) => {
            const targets = violation.nodes
                .map((node) => `      at ${node.target.join(" ")}`)
                .join("\n");

            return [
                `  [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help}`,
                targets,
                `      ${violation.helpUrl}`,
            ].join("\n");
        })
        .join("\n\n");
}

// Asserts the rendered container has no axe violations. Written here rather
// than taken from `vitest-axe`, which has not published since January 2025.
export async function expectNoAccessibilityViolations(
    container: Element,
    options?: RunOptions,
): Promise<void> {
    const results = await runAxe(container, options);

    expect(
        results.violations,
        results.violations.length === 0
            ? undefined
            : `Expected no accessibility violations, found ${results.violations.length}:\n\n${formatViolations(results)}`,
    ).toHaveLength(0);
}
