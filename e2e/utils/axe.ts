import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

type AxeViolation = {
    id: string;
    impact?: string | null;
    help: string;
    helpUrl: string;
    nodes: ReadonlyArray<{ target: unknown }>;
};

function formatViolations(violations: readonly AxeViolation[]): string {
    return violations
        .map((violation) => {
            const targets = violation.nodes
                .map((node) => `      at ${String(node.target)}`)
                .join("\n");

            return [
                `  [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help}`,
                targets,
                `      ${violation.helpUrl}`,
            ].join("\n");
        })
        .join("\n\n");
}

// Unlike the component-level helper, this runs in a real browser: colour
// contrast, target size and focus-order rules are all live here, which is the
// whole reason this layer exists.
export async function expectNoAccessibilityViolations(
    page: Page,
    options?: { readonly include?: string },
): Promise<void> {
    const builder = new AxeBuilder({ page }).withTags(wcagTags);

    if (options?.include) {
        builder.include(options.include);
    }

    const results = await builder.analyze();
    const violations = results.violations as unknown as AxeViolation[];

    expect(
        violations,
        violations.length === 0
            ? undefined
            : `Expected no accessibility violations, found ${violations.length}:\n\n${formatViolations(violations)}`,
    ).toHaveLength(0);
}
