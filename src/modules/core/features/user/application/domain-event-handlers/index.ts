import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { UserProfileImageUpdatedDeleteOldImage as userProfileImageUpdatedDeleteOldImage } from "./user-profile-image-updated-delete-old-image";

export const userDomainEventHandlers = [
    userProfileImageUpdatedDeleteOldImage,
] satisfies readonly DomainEventHandler[];
