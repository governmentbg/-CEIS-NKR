// The concedent fixtures live in the shared factory (other modules'
// integration specs consume them too) and are re-exported here so concedent
// specs have a single source.
export {
    blockOrganization,
    buildContactDetailsInput,
    type ConcedentContactDetailsInput as ContactDetailsInput,
    type CreateConcedentOptions,
    type CreatedConcedent,
    createConcedent,
    fillConcedentContactDetails,
    validAddress,
    validDistrictId,
    validEmail,
    validMunicipalityId,
    validNutsCode,
    validPhoneNumber,
    validPostCode,
    validServiceName,
    validSettlementId,
    validWebsiteUrl,
} from "@/tests/integration/shared-initial-data-factory";
