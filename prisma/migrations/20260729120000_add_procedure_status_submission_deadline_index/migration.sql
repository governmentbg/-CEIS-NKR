-- Backs the submission-deadline sweep, which runs on a short cron cadence and
-- looks up the procedures still open for submission whose deadline has passed.

-- CreateIndex
CREATE INDEX "procedure_status_submissionDeadline_idx" ON "procedure"("status", "submissionDeadline");
