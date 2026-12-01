import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: vi.fn(),
}));

import { useRouter } from "next/navigation";

import { useFlushBeforeNavigate } from "../../use-flush-before-navigate";

const push = vi.fn();
const router = { push } as unknown as ReturnType<typeof useRouter>;

function preventNavigation(event: MouseEvent) {
    event.preventDefault();
}

function createAnchor(
    href: string,
    attributes: Readonly<Record<string, string>> = {},
): HTMLAnchorElement {
    const anchor = document.createElement("a");
    anchor.href = href;
    for (const [name, value] of Object.entries(attributes)) {
        anchor.setAttribute(name, value);
    }
    anchor.textContent = "Link";
    document.body.append(anchor);

    return anchor;
}

function click(target: Element, init: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        button: 0,
        ...init,
    });
    target.dispatchEvent(event);

    return event;
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRouter).mockReturnValue(router);
    document.addEventListener("click", preventNavigation);
});

afterEach(() => {
    document.removeEventListener("click", preventNavigation);
    document.body.replaceChildren();
});

describe("useFlushBeforeNavigate", () => {
    describe("success", () => {
        it("flushes before pushing the clicked in-app destination", async () => {
            // Arrange
            const destination = "/procedures/42?tab=documents#files";
            const flush = vi.fn(async () => true);
            renderHook(() => useFlushBeforeNavigate({ flush }));
            const anchor = createAnchor(destination);

            // Act
            await act(async () => {
                click(anchor);
            });

            // Assert
            expect(flush).toHaveBeenCalledTimes(1);
            expect(push).toHaveBeenCalledWith(destination);
        });

        it("guards a link that targets the current frame", async () => {
            // Arrange
            const destination = "/concessions";
            const flush = vi.fn(async () => true);
            renderHook(() => useFlushBeforeNavigate({ flush }));
            const anchor = createAnchor(destination, { target: "_self" });

            // Act
            await act(async () => {
                click(anchor);
            });

            // Assert
            expect(flush).toHaveBeenCalledTimes(1);
            expect(push).toHaveBeenCalledWith(destination);
        });

        it.each([
            {
                scenario: "a click that is not on a link",
                createTarget: () => {
                    const button = document.createElement("button");
                    document.body.append(button);
                    return button;
                },
                init: {},
            },
            {
                scenario: "a modified click",
                createTarget: () => createAnchor("/concessions"),
                init: { ctrlKey: true },
            },
            {
                scenario: "a link opening another frame",
                createTarget: () =>
                    createAnchor("/concessions", { target: "_blank" }),
                init: {},
            },
            {
                scenario: "a download link",
                createTarget: () =>
                    createAnchor("/files/report.pdf", { download: "" }),
                init: {},
            },
            {
                scenario: "an external link",
                createTarget: () => createAnchor("https://example.org/page"),
                init: {},
            },
            {
                scenario: "a link to the current page",
                createTarget: () =>
                    createAnchor(
                        `${window.location.pathname}${window.location.search}#section`,
                    ),
                init: {},
            },
        ])(
            "lets $scenario through untouched",
            async ({ createTarget, init }) => {
                // Arrange
                const flush = vi.fn(async () => true);
                renderHook(() => useFlushBeforeNavigate({ flush }));
                const target = createTarget();

                // Act
                await act(async () => {
                    click(target, init);
                });

                // Assert
                expect(flush).not.toHaveBeenCalled();
                expect(push).not.toHaveBeenCalled();
            },
        );

        it("does not intercept links while disabled", async () => {
            // Arrange
            const flush = vi.fn(async () => true);
            renderHook(() => useFlushBeforeNavigate({ flush, enabled: false }));
            const anchor = createAnchor("/concessions");

            // Act
            await act(async () => {
                click(anchor);
            });

            // Assert
            expect(flush).not.toHaveBeenCalled();
            expect(push).not.toHaveBeenCalled();
        });
    });
});
