-- CreateIndex
CREATE INDEX "application_log_entry_createdAt_idx" ON "application_log_entry"("createdAt");

-- CreateIndex
CREATE INDEX "application_log_entry_createdByUserId_idx" ON "application_log_entry"("createdByUserId");

-- CreateIndex
CREATE INDEX "application_log_entry_moduleType_operationType_idx" ON "application_log_entry"("moduleType", "operationType");
