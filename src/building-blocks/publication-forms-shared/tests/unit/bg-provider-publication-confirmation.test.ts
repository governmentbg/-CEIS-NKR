import { describe, expect, it } from "vitest";
import { ConcessionLaw } from "../../../domain/concession-law";
import { bgProvider } from "../../application/providers/bg/bg-provider";
import { publicationFormService } from "../../application/publication-form-service";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";

// The whole one-step/two-step divergence rests on this answer: a form that opts
// in parks at Submitted and waits for an officer, and a form that does not
// publishes the moment the hand-over is accepted. A further key joining the set
// silently would change a published concession's or procedure's lifecycle, so
// every key the provider serves is asserted by name rather than by a rule that
// could drift.
const formKeysAwaitingConfirmation: readonly string[] = [
    BgPublicationFormKey.ZkConcessionAwardNotice,
    BgPublicationFormKey.ProcedureOpeningNotice,
    BgPublicationFormKey.RepeatProcedureNotice,
];

const corrigendumFormKeysAwaitingConfirmation: readonly string[] = [
    BgPublicationFormKey.ProcedureOpeningNotice,
    BgPublicationFormKey.RepeatProcedureNotice,
];

describe("bgProvider.awaitsPublicationConfirmation", () => {
    describe("success", () => {
        it("returns true for the ЗК award notice, which Държавен вестник announces out of band", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ZkConcessionAwardNotice,
            );

            // Assert
            expect(awaits).toBe(true);
        });

        it("returns true for the procedure opening notice, which Държавен вестник announces out of band", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );

            // Assert
            expect(awaits).toBe(true);
        });

        // A corrigendum reuses the opening notice's own key, so the key alone
        // cannot answer this: only the instance can. A correction of the
        // national notice is announced in the Gazette exactly as the notice was,
        // so it waits for an issue of its own, and that confirmation is what
        // applies its amendment back.
        it("returns true for the procedure opening notice when the instance is a corrigendum", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ProcedureOpeningNotice,
                { isCorrigendum: true },
            );

            // Assert
            expect(awaits).toBe(true);
        });

        it("returns true for the repeat procedure notice, which Държавен вестник announces out of band", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.RepeatProcedureNotice,
            );

            // Assert
            expect(awaits).toBe(true);
        });

        it("returns true for the repeat procedure notice when the instance is a corrigendum", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.RepeatProcedureNotice,
                { isCorrigendum: true },
            );

            // Assert
            expect(awaits).toBe(true);
        });

        // The amendment notice serves ЗК and ЗУЧК alike, so the key alone cannot
        // answer this either: only a ЗК amendment is announced in Държавен
        // вестник, and that confirmation is what applies it back.
        it("returns true for the concession amendment notice under ЗК", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ConcessionAmendmentNotice,
                { concessionLaw: ConcessionLaw.Zk },
            );

            // Assert
            expect(awaits).toBe(true);
        });

        it("returns false for the concession amendment notice under ЗУЧК", () => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ConcessionAmendmentNotice,
                { concessionLaw: ConcessionLaw.Zuchk },
            );

            // Assert
            expect(awaits).toBe(false);
        });

        it.each(
            Object.values(BgPublicationFormKey).filter(
                (formKey) => !formKeysAwaitingConfirmation.includes(formKey),
            ),
        )("returns false for %s", (formKey) => {
            // Act
            const awaits = bgProvider.awaitsPublicationConfirmation?.(formKey);

            // Assert
            expect(awaits).toBe(false);
        });

        // The corrigendum set is its own, so a key waiting as a notice does not
        // thereby wait as a correction: the ЗК award notice has no correction
        // path at all, and the two open-lot Формуляри are corrected without any
        // Gazette issue of their own. Asserted per key so neither set can widen
        // into the other unnoticed.
        it.each(
            Object.values(BgPublicationFormKey).filter(
                (formKey) =>
                    !corrigendumFormKeysAwaitingConfirmation.includes(formKey),
            ),
        )(
            "returns false for %s when the instance is a corrigendum",
            (formKey) => {
                // Act
                const awaits = bgProvider.awaitsPublicationConfirmation?.(
                    formKey,
                    {
                        isCorrigendum: true,
                    },
                );

                // Assert
                expect(awaits).toBe(false);
            },
        );

        it("returns false for a form key the provider does not serve", () => {
            // Arrange
            const unknownFormKey = "bg:not-a-real-form";

            // Act
            const awaits =
                bgProvider.awaitsPublicationConfirmation?.(unknownFormKey);

            // Assert
            expect(awaits).toBe(false);
        });
    });
});

// The Gazette step is the Bulgarian family's alone. A TED corrigendum is
// confirmed by the publication sweep, so it must not park waiting for an
// officer — which is also what keeps a published TED amendment redirecting to
// the original it has already merged into.
describe("publicationFormService.awaitsPublicationConfirmation for an eForms notice", () => {
    describe("success", () => {
        it("returns false for the TED concession notice", () => {
            // Act
            const awaits =
                publicationFormService.awaitsPublicationConfirmation(
                    "ted:cn-19",
                );

            // Assert
            expect(awaits).toBe(false);
        });

        it("returns false for the TED concession notice when the instance is a corrigendum", () => {
            // Act
            const awaits = publicationFormService.awaitsPublicationConfirmation(
                "ted:cn-19",
                { isCorrigendum: true },
            );

            // Assert
            expect(awaits).toBe(false);
        });
    });
});
