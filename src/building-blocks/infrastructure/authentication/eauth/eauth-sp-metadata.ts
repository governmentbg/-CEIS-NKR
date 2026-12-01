import "server-only";

import { generateServiceProviderMetadata } from "@node-saml/node-saml";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

import {
    type EauthCredential,
    type EauthSpContact,
    getEauthSpConfiguration,
    toPemCertificate,
} from "./eauth-sp-configuration";
import {
    canonicalizationAlgorithm,
    createXmlSigner,
    digestAlgorithm,
    envelopedSignatureTransform,
} from "./eauth-xml-signing";

type MetadataContactPerson = NonNullable<
    Parameters<
        typeof generateServiceProviderMetadata
    >[0]["metadataContactPerson"]
>[number];

const metadataNamespace = "urn:oasis:names:tc:SAML:2.0:metadata";
const organizationName = "NKR";
const bulgarian = "bg";
const english = "en";
const persistentNameIdFormat =
    "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent";
const validityYears = 10;

// eAuth resolves a signed AuthnRequest's Issuer as an HTTP URL and reads the
// signing certificate out of the SPSSODescriptor it finds there, so this
// document has to be served unauthenticated at the configured entity id.
export function getEauthServiceProviderMetadata(): string {
    const configuration = getEauthSpConfiguration();
    const metadataXml = generateServiceProviderMetadata({
        callbackUrl: configuration.assertionConsumerServiceUrl,
        decryptionCert: configuration.encryption
            ? toPemCertificate(configuration.encryption.certificate)
            : null,
        decryptionPvk: configuration.encryption?.privateKey,
        identifierFormat: persistentNameIdFormat,
        issuer: configuration.spEntityId,
        metadataContactPerson:
            configuration.contacts.length > 0
                ? configuration.contacts.map(toContactPerson)
                : undefined,
        metadataOrganization: {
            OrganizationName: [
                { "#text": organizationName, "@xml:lang": bulgarian },
            ],
            OrganizationDisplayName: [
                { "#text": organizationName, "@xml:lang": english },
            ],
            OrganizationURL: [
                {
                    "#text": configuration.organizationUrl,
                    "@xml:lang": bulgarian,
                },
            ],
        },
        privateKey: configuration.signing?.privateKey,
        publicCerts: configuration.signing
            ? toPemCertificate(configuration.signing.certificate)
            : null,
        wantAssertionsSigned: true,
    });
    const xml = arrangeEntityDescriptor(metadataXml, new Date());
    const signer = configuration.metadataSigning ?? configuration.signing;

    return signer ? signMetadataXml(xml, signer) : xml;
}

// The metadata schema orders ContactPerson children as Company, GivenName,
// SurName, EmailAddress, and the builder emits them in key order.
function toContactPerson(contact: EauthSpContact): MetadataContactPerson {
    const emailAddress: [string] = [contact.email];

    return {
        "@contactType": contact.contactType,
        Company: contact.company,
        GivenName: contact.givenName,
        SurName: contact.surname,
        EmailAddress: emailAddress,
    };
}

// The eAuth standard's example lists the encryption key before the signing
// key; the builder emits them the other way round.
function arrangeEntityDescriptor(metadataXml: string, now: Date): string {
    const document = new DOMParser().parseFromString(
        metadataXml,
        "application/xml",
    );
    const validUntil = new Date(now);
    validUntil.setUTCFullYear(validUntil.getUTCFullYear() + validityYears);
    document.documentElement.setAttribute(
        "validUntil",
        validUntil.toISOString(),
    );

    const keyDescriptors = Array.from(
        document.getElementsByTagNameNS(metadataNamespace, "KeyDescriptor"),
    );
    const signing = keyDescriptors.find(
        (descriptor) => descriptor.getAttribute("use") === "signing",
    );
    const encryption = keyDescriptors.find(
        (descriptor) => descriptor.getAttribute("use") === "encryption",
    );

    if (signing?.parentNode && encryption) {
        const marker = document.createTextNode("");
        signing.parentNode.insertBefore(marker, signing);
        signing.parentNode.insertBefore(signing, encryption);
        signing.parentNode.replaceChild(encryption, marker);
    }

    return new XMLSerializer().serializeToString(document);
}

// The eAuth standard's example places the metadata signature first inside
// EntityDescriptor, referencing the document's ID.
function signMetadataXml(xml: string, credential: EauthCredential): string {
    const signedXml = createXmlSigner(credential);

    signedXml.addReference({
        digestAlgorithm,
        transforms: [envelopedSignatureTransform, canonicalizationAlgorithm],
        xpath: "/*",
    });

    signedXml.computeSignature(xml, {
        location: {
            action: "prepend",
            reference: "/*",
        },
        prefix: "ds",
    });

    return signedXml.getSignedXml();
}
