import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: vi.fn(),
}));

import { useRouter } from "next/navigation";

import { useUnsavedChangesGuard } from "../../use-unsaved-changes-guard";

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

function click(target: Element, init: MouseEventInit = {}): void {
    target.dispatchEvent(
        new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            button: 0,
            ...init,
        }),
    );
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

describe("useUnsavedChangesGuard", () => {
    describe("success", () => {
        it("runs a guarded action at once when the form is clean", () => {
            // Arrange
            const action = vi.fn();
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: false }),
            );

            // Act
            act(() => {
                result.current.guard(action);
            });

            // Assert
            expect(action).toHaveBeenCalledTimes(1);
            expect(result.current.isDialogOpen).toBe(false);
        });

        it("holds a guarded action behind the dialog until the discard is confirmed", () => {
            // Arrange
            const action = vi.fn();
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: true }),
            );

            // Act
            act(() => {
                result.current.guard(action);
            });
            const actionCallsBeforeConfirm = action.mock.calls.length;
            const isDialogOpenBeforeConfirm = result.current.isDialogOpen;
            act(() => {
                result.current.confirmDiscard();
            });

            // Assert
            expect(actionCallsBeforeConfirm).toBe(0);
            expect(isDialogOpenBeforeConfirm).toBe(true);
            expect(action).toHaveBeenCalledTimes(1);
            expect(result.current.isDialogOpen).toBe(false);
        });

        it("drops the held action when the user keeps editing", () => {
            // Arrange
            const action = vi.fn();
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: true }),
            );
            act(() => {
                result.current.guard(action);
            });

            // Act
            act(() => {
                result.current.keepEditing();
            });
            act(() => {
                result.current.confirmDiscard();
            });

            // Assert
            expect(action).not.toHaveBeenCalled();
            expect(result.current.isDialogOpen).toBe(false);
        });

        it("opens the dialog for an in-app link and navigates there once the discard is confirmed", () => {
            // Arrange
            const destination = "/procedures/42?tab=documents#files";
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: true }),
            );
            const anchor = createAnchor(destination);

            // Act
            act(() => {
                click(anchor);
            });
            const isDialogOpenAfterClick = result.current.isDialogOpen;
            const pushCallsBeforeConfirm = push.mock.calls.length;
            act(() => {
                result.current.confirmDiscard();
            });

            // Assert
            expect(isDialogOpenAfterClick).toBe(true);
            expect(pushCallsBeforeConfirm).toBe(0);
            expect(push).toHaveBeenCalledWith(destination);
        });

        it("guards a link that targets the current frame", () => {
            // Arrange
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: true }),
            );
            const anchor = createAnchor("/concessions", { target: "_self" });

            // Act
            act(() => {
                click(anchor);
            });

            // Assert
            expect(result.current.isDialogOpen).toBe(true);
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
                init: { metaKey: true },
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
        ])("lets $scenario through untouched", ({ createTarget, init }) => {
            // Arrange
            const { result } = renderHook(() =>
                useUnsavedChangesGuard({ isDirty: true }),
            );
            const target = createTarget();

            // Act
            act(() => {
                click(target, init);
            });

            // Assert
            expect(result.current.isDialogOpen).toBe(false);
            expect(push).not.toHaveBeenCalled();
        });

        it("asks the browser to confirm a page unload while dirty", () => {
            // Arrange
            renderHook(() => useUnsavedChangesGuard({ isDirty: true }));
            const event = new Event("beforeunload", { cancelable: true });

            // Act
            window.dispatchEvent(event);

            // Assert
            expect(event.defaultPrevented).toBe(true);
        });

        it("leaves a page unload alone while clean", () => {
            // Arrange
            renderHook(() => useUnsavedChangesGuard({ isDirty: false }));
            const event = new Event("beforeunload", { cancelable: true });

            // Act
            window.dispatchEvent(event);

            // Assert
            expect(event.defaultPrevented).toBe(false);
        });
    });
});
