import "server-only";

import { getProcedureBasicData, type Procedure } from "../../../procedure";

// The Lot ID belongs to the registry file the procedure is entered in, which
// the basic-data read model flattens. An amendment is never in a file of its
// own, so the id is read off the original whose publications it works on.
export async function getProcedureOfficialId(
    procedure: Procedure,
): Promise<string | null> {
    const publicationOwner = await getProcedureBasicData(
        procedure.publicationOwningProcedureId,
    );

    return publicationOwner?.publicationNumber ?? null;
}
