import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createConcessionAmendmentAction } from "../../modules/concessions/features/concession/application/create-concession-amendment/create-concession-amendment.action";
import { Concession } from "../../modules/concessions/features/concession/domain/concession";
import { ConcessionStatus } from "../../modules/concessions/features/concession/domain/concession-status";
import { ConcessionSubjectType } from "../../modules/concessions/features/concession/domain/concession-subject-type";
import { concessionRepository } from "../../modules/concessions/features/concession/infrastructure/concession-repository";
import { createProcedureAmendmentAction } from "../../modules/procedures/features/procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { ProcedureStatus } from "../../modules/procedures/features/procedure/domain/procedure-status";
import { createProcedureForOfficer } from "../../modules/procedures/features/procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../modules/procedures/features/procedure/tests/integration/procedure-testing-repository";
import { publicProcedureTestingRepository } from "../../modules/procedures/features/procedure/tests/integration/public-procedure-testing-repository";
import { TerminationDecisionType } from "../../modules/procedures/features/termination-decision/domain/termination-decision-type";

// Fixtures for the public procedures register, which reads across the
// procedures, core and concessions modules at once. They live outside
// `src/modules` because they span modules that may not import each other — the
// same reason completed-procedure-initial-data-factory does.

export {
    createConcedentOfficer,
    createProcedureForOfficer,
    createPublishedProcedureForOfficer,
} from "../../modules/procedures/features/procedure/tests/integration/procedure-initial-data-factory";
export {
    createConcessionAmendmentAction,
    createProcedureAmendmentAction,
    procedureTestingRepository,
    publicProcedureTestingRepository,
};

/**
 * A concession born from the given procedure and driven to Open, which is where
 * it first receives a publication number and becomes citable by the register.
 * The move out of Draft is stamped directly rather than run through
 * `beginPublication`, whose completeness gate needs the whole contract filled
 * in — that gate has its own specs.
 */
export async function createOpenedConcessionForProcedure(options: {
    readonly procedureId: string;
    readonly concedentOrganizationId: string;
    readonly concessionName?: string;
    readonly sequence?: number;
}): Promise<{
    readonly concessionId: string;
    readonly publicationNumber: string;
}> {
    const { concessionId } = await createConcessionForProcedure(options);

    await prisma.concession.update({
        where: { id: concessionId },
        data: { status: ConcessionStatus.PendingPublication },
    });

    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    expectSuccessResult(
        concession.open({
            concedentType: ConcedentType.Municipal,
            sequence: options.sequence ?? 1,
            publishedAt: new Date(),
        }),
    );
    await executeInTransaction(() => concessionRepository.update(concession));

    const publicationNumber = concession.publicationNumber;
    if (!publicationNumber) {
        throw new Error("Expected the opened concession to be numbered.");
    }

    return { concessionId, publicationNumber };
}

/** A concession born from the given procedure and left in Draft, so it carries
 * no publication number and must stay invisible to the register. */
export async function createConcessionForProcedure(options: {
    readonly procedureId: string;
    readonly concedentOrganizationId: string;
    readonly concessionName?: string;
}): Promise<{ readonly concessionId: string }> {
    const procedure = await prisma.procedure.findUniqueOrThrow({
        where: { id: options.procedureId },
        select: { concedentName: true },
    });

    const createResult = Concession.createFromProcedure({
        concedentOrganizationId: options.concedentOrganizationId,
        procedureId: options.procedureId,
        procedurePublicationNumber: null,
        concessionName: options.concessionName ?? `Концесия ${createUuid()}`,
        concedentName: procedure.concedentName,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        placesOfPerformance: [],
        businessActivities: [],
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        services: [],
        euFundedProject: null,
        euProjectInformation: null,
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: "Концесионер ЕООД",
        concessionaireRegistrationData: "ЕИК 205123456",
        concessionaireNationality: "BGR",
        concessionaireIsGroup: false,
        concessionaireGroupMembers: [],
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractDurationMonths: null,
        jointConcedents: [],
    });
    expectSuccessResult(createResult);

    const { concession } = createResult.value;
    await executeInTransaction(() => concessionRepository.create(concession));

    return { concessionId: concession.id };
}

/**
 * A repeat entered in the registry file of the given published original, after
 * a signed decision terminated the original and opened the repeat. Reaching it
 * through the Server Actions needs the whole termination decision flow, which
 * the procedure feature's specs cover, so the outcome is stamped directly. The
 * repeat is published when a notice date is given and left a draft otherwise.
 */
export async function createRepeatOfPublishedProcedure(options: {
    readonly originalProcedureId: string;
    readonly concessionName: string;
    readonly terminationDecisionDate: Date;
    readonly noticePublishedAt: Date | null;
}): Promise<{
    readonly procedureId: string;
    readonly terminationDecisionId: string;
}> {
    const { decisionId } =
        await publicProcedureTestingRepository.createSignedTerminationDecision(
            options.originalProcedureId,
            options.terminationDecisionDate,
            createUuid(),
            TerminationDecisionType.TerminateAndRepeatProcedure,
        );
    const { procedureId } = await createProcedureForOfficer({
        concessionName: options.concessionName,
    });
    await procedureTestingRepository.stampRepeatOf(
        procedureId,
        options.originalProcedureId,
    );

    if (options.noticePublishedAt) {
        await publicProcedureTestingRepository.createPublishedNoticeForProcedure(
            procedureId,
            options.noticePublishedAt,
        );
        await procedureTestingRepository.setStatusAndSubmissionDeadline(
            procedureId,
            ProcedureStatus.Open,
            null,
        );
    }

    return { procedureId, terminationDecisionId: decisionId };
}
