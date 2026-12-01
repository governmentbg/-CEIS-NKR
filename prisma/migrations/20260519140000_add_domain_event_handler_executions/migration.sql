CREATE TABLE "domain_event_handler_execution" (
    "id" UUID NOT NULL,
    "queueJobId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "handlerName" TEXT NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "domain_event_handler_execution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "domain_event_handler_execution_queueJobId_handlerName_key" ON "domain_event_handler_execution"("queueJobId", "handlerName");

CREATE INDEX "domain_event_handler_execution_eventType_idx" ON "domain_event_handler_execution"("eventType");
