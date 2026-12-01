import { redirectLoggedInUserToWorkspace } from "@/modules/core";

export default async function Redirect() {
    await redirectLoggedInUserToWorkspace();
}
