-- Companion to 20260831105652_backfill_nationality_country_codes: that
-- backfill mapped the Latin "bg" shorthand to BGR but missed the Cyrillic
-- "бг" spelling, which authors type just as readily in a Bulgarian registry.

UPDATE "concession"
SET "concessionaireNationality" = 'BGR'
WHERE lower(btrim("concessionaireNationality")) = 'бг';

UPDATE "concessionaire_selection_decision"
SET "awardedParticipantNationality" = 'BGR'
WHERE lower(btrim("awardedParticipantNationality")) = 'бг';

DO $$
DECLARE
    remaining integer;
BEGIN
    SELECT count(*) INTO remaining
    FROM (
        SELECT "concessionaireNationality" AS value FROM "concession"
        UNION ALL
        SELECT "awardedParticipantNationality" FROM "concessionaire_selection_decision"
    ) AS nationality_values
    WHERE lower(btrim(nationality_values.value)) = 'бг';

    IF remaining > 0 THEN
        RAISE EXCEPTION 'nationality backfill left % row(s) holding the Cyrillic bg shorthand', remaining;
    END IF;
END
$$;
