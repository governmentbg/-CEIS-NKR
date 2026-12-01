export const eauthAttributeNames = {
    canonicalResidenceAddress:
        "urn:egov:bg:eauth:2.0:attributes:canonicalResidenceAddress",
    email: "urn:egov:bg:eauth:2.0:attributes:email",
    latinName: "urn:egov:bg:eauth:2.0:attributes:latinName",
    personIdentifier: "urn:egov:bg:eauth:2.0:attributes:personIdentifier",
    personName: "urn:egov:bg:eauth:2.0:attributes:personName",
    phone: "urn:egov:bg:eauth:2.0:attributes:phone",
} as const;

export const eauthAttributeNameFormat =
    "urn:oasis:names:tc:SAML:2.0:attrname-format:uri";

export const eauthPersonIdentifierPrefixes = {
    identityCard: "IDCBG-",
    passport: "PASBG-",
    taxIdentificationNumber: "TINBG-",
    uniqueIdentificationNumber: "PNOBG-",
} as const;

export type EauthRequestedAttribute = {
    readonly friendlyName: string;
    readonly isRequired: boolean;
    readonly name: string;
};

// The two mandatory attributes (personIdentifier, personName) are always
// returned; everything else arrives only when the AuthnRequest asks for it.
export const eauthRequestedAttributes: readonly EauthRequestedAttribute[] = [
    {
        friendlyName: "email",
        isRequired: true,
        name: eauthAttributeNames.email,
    },
    {
        friendlyName: "phone",
        isRequired: false,
        name: eauthAttributeNames.phone,
    },
];

export type EauthPersonName = {
    readonly firstName: string;
    readonly lastName: string | null;
    readonly middleName: string | null;
};

const uniqueIdentificationNumberPattern = /^\d{10}$/;

export function parseEauthUniqueIdentificationNumber(
    personIdentifier: string,
): string | null {
    const trimmedIdentifier = personIdentifier.trim();

    if (
        !trimmedIdentifier.startsWith(
            eauthPersonIdentifierPrefixes.uniqueIdentificationNumber,
        )
    ) {
        return null;
    }

    const uniqueIdentificationNumber = trimmedIdentifier.slice(
        eauthPersonIdentifierPrefixes.uniqueIdentificationNumber.length,
    );

    return uniqueIdentificationNumberPattern.test(uniqueIdentificationNumber)
        ? uniqueIdentificationNumber
        : null;
}

export function parseEauthPersonName(personName: string): EauthPersonName {
    const nameParts = personName
        .split(/\s+/)
        .map((namePart) => namePart.trim())
        .filter((namePart) => namePart.length > 0);

    const [firstName = "", middleName, ...remainingNameParts] = nameParts;

    if (middleName === undefined) {
        return { firstName, lastName: null, middleName: null };
    }

    if (remainingNameParts.length === 0) {
        return { firstName, lastName: middleName, middleName: null };
    }

    return {
        firstName,
        lastName: remainingNameParts.join(" "),
        middleName,
    };
}
