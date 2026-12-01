export const featureFlags = {
    canChangeLanguage: process.env.FF_CAN_CHANGE_LANGUAGE === "true",
    canParticipateInMultipleOrganizations:
        process.env.FF_CAN_PARTICIPATE_IN_MULTIPLE_ORGANIZATIONS === "true",
};
