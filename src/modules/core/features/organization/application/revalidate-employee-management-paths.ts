import "server-only";

import { revalidatePath } from "next/cache";

// The employees and invitations of one organization are listed in three places:
// the system administrator's own workspace, the concedent's own workspace, and
// the concedent tabs a system administrator manages the concedent through. The
// admin concedent routes are keyed by concedent id rather than organization id,
// so the whole segment is revalidated instead of a single detail path.
export function revalidateEmployeeManagementPaths(organizationId: string) {
    revalidatePath("/admin/employees");
    revalidatePath("/admin/invitations");
    revalidatePath(`/concedent/${organizationId}/employees`);
    revalidatePath(`/concedent/${organizationId}/invitations`);
    revalidatePath("/admin/concedents", "layout");
}
