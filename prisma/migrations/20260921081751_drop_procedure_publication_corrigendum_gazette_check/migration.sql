-- A corrigendum of the national opening notice is itself announced in Държавен
-- вестник, so it carries the issue that published it exactly as the notice it
-- corrects does, and its confirmation is what applies the amendment back
-- (docs/adr/0022-procedure-amendment-gazette-publication.md). The check added in
-- 20260826090000_add_procedure_publication_state_gazette forbade that outright.
--
-- Not replaced by a narrower check: which publications wait for an issue is the
-- publication form provider's answer, and the kind alone cannot state it — a
-- ted:cn-19 corrigendum and a bg:bgp001 one are both CORRIGENDUM rows. The
-- invariant now lives where the form family is known, in the confirmation gate.
ALTER TABLE "procedure_publication"
    DROP CONSTRAINT "procedure_publication_state_gazette_check";
