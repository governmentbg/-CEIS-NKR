import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

import { toast } from "sonner";
import { defaultCulture } from "../../../../domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    type ResultError,
    success,
} from "../../../../domain/result";
import type { LanguageCatalogue } from "../../../localization/language-catalogue";
import { LocalizationProvider, str } from "../../../localization-client";
import { useAutosaveDraft } from "../../use-autosave-draft";

type DraftInput = { readonly title: string };

const successMessage = str.concessions.documents.upload.created;
const translatedSuccessMessage = "Draft saved";
const stateErrorKeyword = str.procedures.errors.notFound;
const translatedStateError = "The draft cannot be saved";
const debounceMs = 300;
const languageCatalogue = {
    [successMessage]: translatedSuccessMessage,
    [stateErrorKeyword]: translatedStateError,
} as LanguageCatalogue;

const toastSuccess = vi.mocked(toast.success);
const toastError = vi.mocked(toast.error);

function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
        <LocalizationProvider
            languageCatalogue={languageCatalogue}
            locale={defaultCulture}
        >
            {children}
        </LocalizationProvider>
    );
}

function renderAutosaveDraft(action: (input: DraftInput) => Promise<Result>) {
    return renderHook(
        () => useAutosaveDraft({ action, successMessage, debounceMs }),
        { wrapper: Wrapper },
    );
}

function createDeferredResult() {
    let resolve: (result: Result) => void = () => {};
    const promise = new Promise<Result>((resolvePromise) => {
        resolve = resolvePromise;
    });

    return { promise, resolve };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("useAutosaveDraft", () => {
    describe("success", () => {
        it("saves only the newest input once the debounce elapses", async () => {
            // Arrange
            const firstInput = { title: "First" };
            const latestInput = { title: "Latest" };
            const action = vi.fn(async (_input: DraftInput) => success());
            const { result } = renderAutosaveDraft(action);

            // Act
            act(() => {
                result.current.scheduleSave(firstInput);
                result.current.scheduleSave(latestInput);
            });
            await act(async () => {
                await vi.advanceTimersByTimeAsync(debounceMs);
            });

            // Assert
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(latestInput);
            expect(toastSuccess).toHaveBeenCalledWith(translatedSuccessMessage);
            expect(result.current.error).toBeNull();
        });

        it("skips the save when the debounced input is null", async () => {
            // Arrange
            const action = vi.fn(async (_input: DraftInput | null) =>
                success(),
            );
            const { result } = renderHook(
                () =>
                    useAutosaveDraft<DraftInput | null>({
                        action,
                        successMessage,
                        debounceMs,
                    }),
                { wrapper: Wrapper },
            );

            // Act
            act(() => {
                result.current.scheduleSave(null);
            });
            await act(async () => {
                await vi.advanceTimersByTimeAsync(debounceMs);
            });

            // Assert
            expect(action).not.toHaveBeenCalled();
        });

        it("saves a pending input immediately on flush and resolves true", async () => {
            // Arrange
            const input = { title: "Pending" };
            const action = vi.fn(async (_input: DraftInput) => success());
            const { result } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave(input);
            });

            // Act
            let flushed = false;
            await act(async () => {
                flushed = await result.current.flush();
            });
            await act(async () => {
                await vi.advanceTimersByTimeAsync(debounceMs);
            });

            // Assert
            expect(flushed).toBe(true);
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(input);
        });

        it("resolves a flush with nothing pending without saving", async () => {
            // Arrange
            const action = vi.fn(async (_input: DraftInput) => success());
            const { result } = renderAutosaveDraft(action);

            // Act
            let flushed = false;
            await act(async () => {
                flushed = await result.current.flush();
            });

            // Assert
            expect(flushed).toBe(true);
            expect(action).not.toHaveBeenCalled();
        });

        it("queues an edit made during an in-flight save and writes it after that save settles", async () => {
            // Arrange
            const firstInput = { title: "First" };
            const secondInput = { title: "Second" };
            const firstSave = createDeferredResult();
            const action = vi
                .fn<(input: DraftInput) => Promise<Result>>()
                .mockReturnValueOnce(firstSave.promise)
                .mockResolvedValue(success());
            const { result } = renderAutosaveDraft(action);
            let firstFlush: Promise<boolean> = Promise.resolve(false);
            act(() => {
                result.current.scheduleSave(firstInput);
                firstFlush = result.current.flush();
            });

            // Act
            let secondFlush: Promise<boolean> = Promise.resolve(false);
            act(() => {
                result.current.scheduleSave(secondInput);
                secondFlush = result.current.flush();
            });
            const callsWhileFirstSaveInFlight = action.mock.calls.length;
            let flushed: boolean[] = [];
            await act(async () => {
                firstSave.resolve(success());
                flushed = await Promise.all([firstFlush, secondFlush]);
            });

            // Assert
            expect(callsWhileFirstSaveInFlight).toBe(1);
            expect(action.mock.calls).toEqual([[firstInput], [secondInput]]);
            expect(flushed).toEqual([true, true]);
        });

        it("starts a save that arrives right after the previous save finishes", async () => {
            // Arrange
            const firstInput = { title: "First" };
            const secondInput = { title: "Second" };
            const firstSave = createDeferredResult();
            const secondSave = createDeferredResult();
            const action = vi
                .fn<(input: DraftInput) => Promise<Result>>()
                .mockReturnValueOnce(firstSave.promise)
                .mockReturnValueOnce(secondSave.promise);
            const { result } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave(firstInput);
                void result.current.flush();
                result.current.scheduleSave(secondInput);
            });

            // Act
            await act(async () => {
                firstSave.resolve(success());
                queueMicrotask(() => {
                    void result.current.flush();
                });
                await vi.advanceTimersByTimeAsync(0);
            });
            await act(async () => {
                secondSave.resolve(success());
                await vi.advanceTimersByTimeAsync(0);
            });

            // Assert
            expect(action.mock.calls).toEqual([[firstInput], [secondInput]]);
            expect(toastSuccess).toHaveBeenCalledTimes(2);
        });

        it("exposes a failed save as the error, toasts it, and resolves flush false", async () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.state,
                messageKeyword: stateErrorKeyword,
            };
            const action = vi.fn(async (_input: DraftInput) => failure(error));
            const { result } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave({ title: "Invalid" });
            });

            // Act
            let flushed = true;
            await act(async () => {
                flushed = await result.current.flush();
            });

            // Assert
            expect(flushed).toBe(false);
            expect(result.current.error).toEqual(error);
            expect(toastError).toHaveBeenCalledWith(translatedStateError);
            expect(toastSuccess).not.toHaveBeenCalled();
        });

        it("keeps validation failures inline without a toast", async () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.validation,
                messageKeyword: stateErrorKeyword,
                issues: [
                    { path: ["title"], messageKeyword: stateErrorKeyword },
                ],
            };
            const action = vi.fn(async (_input: DraftInput) => failure(error));
            const { result } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave({ title: "" });
            });

            // Act
            await act(async () => {
                await result.current.flush();
            });

            // Assert
            expect(result.current.error).toEqual(error);
            expect(toastError).not.toHaveBeenCalled();
        });

        it("writes the pending edit directly on unmount and cancels the debounce", async () => {
            // Arrange
            const input = { title: "Unsaved" };
            const action = vi.fn(async (_input: DraftInput) => success());
            const { result, unmount } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave(input);
            });

            // Act
            unmount();
            await vi.advanceTimersByTimeAsync(debounceMs);

            // Assert
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(input);
            expect(toastSuccess).not.toHaveBeenCalled();
        });

        it("leaves the pending edit to the in-flight save on unmount", async () => {
            // Arrange
            const firstInput = { title: "First" };
            const firstSave = createDeferredResult();
            const action = vi
                .fn<(input: DraftInput) => Promise<Result>>()
                .mockReturnValueOnce(firstSave.promise);
            const { result, unmount } = renderAutosaveDraft(action);
            act(() => {
                result.current.scheduleSave(firstInput);
                void result.current.flush();
                result.current.scheduleSave({ title: "Second" });
            });

            // Act
            unmount();

            // Assert
            expect(action).toHaveBeenCalledTimes(1);
            expect(action).toHaveBeenCalledWith(firstInput);
        });
    });
});
