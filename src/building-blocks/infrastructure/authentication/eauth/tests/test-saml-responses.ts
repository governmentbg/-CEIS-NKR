import {
    constants,
    createCipheriv,
    publicEncrypt,
    randomBytes,
    X509Certificate,
} from "node:crypto";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";

import { eauthAttributeNames } from "../eauth-attributes";

// eAuth signs with RSA-SHA1 over a SHA-256 digest, so the fixtures have to as
// well: a fixture signed with anything stronger would not prove the production
// path accepts what eAuth actually sends.
const rsaSha1SignatureAlgorithm = "http://www.w3.org/2000/09/xmldsig#rsa-sha1";
const sha256DigestAlgorithm = "http://www.w3.org/2001/04/xmlenc#sha256";
const exclusiveCanonicalizationAlgorithm =
    "http://www.w3.org/2001/10/xml-exc-c14n#";
const envelopedSignatureTransform =
    "http://www.w3.org/2000/09/xmldsig#enveloped-signature";

const samlSuccessStatusCode = "urn:oasis:names:tc:SAML:2.0:status:Success";
export const samlResponderStatusCode =
    "urn:oasis:names:tc:SAML:2.0:status:Responder";

export type TestSamlResponseOptions = {
    readonly audience: string;
    readonly destination: string;
    readonly email?: string | null;
    readonly encryptionCertificatePem?: string;
    readonly hasAssertion?: boolean;
    readonly idpEntityId: string;
    readonly isSigned?: boolean;
    readonly issueInstant?: Date;
    readonly personIdentifier?: string;
    readonly personName?: string;
    readonly phone?: string | null;
    readonly privateKeyPem: string;
    readonly recipient?: string | null;
    readonly repeatedPersonName?: string;
    readonly requestId: string;
    readonly statusCode?: string;
};

export function createEncodedEauthResponse(
    options: TestSamlResponseOptions,
): string {
    const xml = createEauthResponseXml(options);
    return Buffer.from(
        options.encryptionCertificatePem
            ? encryptAssertion(xml, options.encryptionCertificatePem)
            : xml,
        "utf8",
    ).toString("base64");
}

function encryptAssertion(xml: string, certificate: string): string {
    const document = new DOMParser().parseFromString(xml, "application/xml");
    const assertion = document.getElementsByTagNameNS(
        "urn:oasis:names:tc:SAML:2.0:assertion",
        "Assertion",
    )[0];
    if (!assertion) return xml;
    const serializer = new XMLSerializer();
    const key = randomBytes(16);
    const iv = randomBytes(16);
    const cipher = createCipheriv("aes-128-cbc", key, iv);
    const encryptedData = Buffer.concat([
        iv,
        cipher.update(serializer.serializeToString(assertion), "utf8"),
        cipher.final(),
    ]);
    const encryptedKey = publicEncrypt(
        {
            key: new X509Certificate(certificate).publicKey,
            padding: constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: "sha1",
        },
        key,
    );
    const encrypted = new DOMParser().parseFromString(
        `<saml2:EncryptedAssertion xmlns:saml2="urn:oasis:names:tc:SAML:2.0:assertion" xmlns:xenc="http://www.w3.org/2001/04/xmlenc#" xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><xenc:EncryptedData Type="http://www.w3.org/2001/04/xmlenc#Element"><xenc:EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/><ds:KeyInfo><xenc:EncryptedKey><xenc:EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#rsa-oaep-mgf1p"/><xenc:CipherData><xenc:CipherValue>${encryptedKey.toString("base64")}</xenc:CipherValue></xenc:CipherData></xenc:EncryptedKey></ds:KeyInfo><xenc:CipherData><xenc:CipherValue>${encryptedData.toString("base64")}</xenc:CipherValue></xenc:CipherData></xenc:EncryptedData></saml2:EncryptedAssertion>`,
        "application/xml",
    );
    assertion.parentNode?.replaceChild(
        document.importNode(encrypted.documentElement, true),
        assertion,
    );
    return serializer.serializeToString(document);
}

function createEauthResponseXml({
    audience,
    destination,
    email = "ivan@example.invalid",
    hasAssertion = true,
    idpEntityId,
    isSigned = true,
    issueInstant = new Date(),
    personIdentifier = "PNOBG-1010101010",
    personName = "Иван Иванов Петров",
    phone = null,
    privateKeyPem,
    recipient,
    repeatedPersonName,
    requestId,
    statusCode = samlSuccessStatusCode,
}: TestSamlResponseOptions): string {
    const instant = toSamlInstant(issueInstant);
    const notBefore = toSamlInstant(
        new Date(issueInstant.getTime() - 3 * 60 * 1000),
    );
    const notOnOrAfter = toSamlInstant(
        new Date(issueInstant.getTime() + 3 * 60 * 1000),
    );
    const attributes: (readonly [string, readonly string[]])[] = [
        [eauthAttributeNames.personIdentifier, [personIdentifier]],
        [
            eauthAttributeNames.personName,
            repeatedPersonName
                ? [personName, repeatedPersonName]
                : [personName],
        ],
        ...(email ? [[eauthAttributeNames.email, [email]] as const] : []),
        ...(phone ? [[eauthAttributeNames.phone, [phone]] as const] : []),
    ];

    const assertionXml = [
        '<saml2:Assertion ID="ASS00000000000000000000000000000001"',
        ' Version="2.0"',
        ` IssueInstant="${instant}">`,
        `<saml2:Issuer>${idpEntityId}</saml2:Issuer>`,
        "<saml2:Subject>",
        '<saml2:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified">test_provider</saml2:NameID>',
        '<saml2:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">',
        `<saml2:SubjectConfirmationData InResponseTo="${requestId}"`,
        recipient === null ? "" : ` Recipient="${recipient ?? destination}"`,
        ` NotOnOrAfter="${notOnOrAfter}"/>`,
        "</saml2:SubjectConfirmation>",
        "</saml2:Subject>",
        `<saml2:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}">`,
        "<saml2:AudienceRestriction>",
        `<saml2:Audience>${audience}</saml2:Audience>`,
        "</saml2:AudienceRestriction>",
        "</saml2:Conditions>",
        `<saml2:AuthnStatement AuthnInstant="${instant}" SessionIndex="ASS00000000000000000000000000000001">`,
        "<saml2:AuthnContext>",
        "<saml2:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml2:AuthnContextClassRef>",
        "</saml2:AuthnContext>",
        "</saml2:AuthnStatement>",
        "<saml2:AttributeStatement>",
        ...attributes.map(([name, values]) =>
            [
                `<saml2:Attribute Name="${name}"`,
                ' NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:uri">',
                ...values.map(
                    (value) =>
                        `<saml2:AttributeValue>${value}</saml2:AttributeValue>`,
                ),
                "</saml2:Attribute>",
            ].join(""),
        ),
        "</saml2:AttributeStatement>",
        "</saml2:Assertion>",
    ].join("");

    const responseXml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<saml2p:Response xmlns:saml2p="urn:oasis:names:tc:SAML:2.0:protocol"',
        ' xmlns:saml2="urn:oasis:names:tc:SAML:2.0:assertion"',
        ' ID="RES00000000000000000000000000000001"',
        ' Version="2.0"',
        ` IssueInstant="${instant}"`,
        ` Destination="${destination}"`,
        ` InResponseTo="${requestId}">`,
        `<saml2:Issuer>${idpEntityId}</saml2:Issuer>`,
        "<saml2p:Status>",
        `<saml2p:StatusCode Value="${statusCode}"/>`,
        "</saml2p:Status>",
        ...(hasAssertion ? [assertionXml] : []),
        "</saml2p:Response>",
    ].join("");

    return isSigned && hasAssertion
        ? signAssertion(responseXml, privateKeyPem)
        : responseXml;
}

function signAssertion(responseXml: string, privateKeyPem: string): string {
    const signedXml = new SignedXml({
        canonicalizationAlgorithm: exclusiveCanonicalizationAlgorithm,
        idAttribute: "ID",
        privateKey: privateKeyPem,
        signatureAlgorithm: rsaSha1SignatureAlgorithm,
    });

    signedXml.addReference({
        digestAlgorithm: sha256DigestAlgorithm,
        transforms: [
            envelopedSignatureTransform,
            exclusiveCanonicalizationAlgorithm,
        ],
        xpath: "//*[local-name()='Assertion']",
    });

    signedXml.computeSignature(responseXml, {
        location: {
            action: "after",
            reference: "//*[local-name()='Assertion']/*[local-name()='Issuer']",
        },
        prefix: "ds",
    });

    return signedXml.getSignedXml();
}

function toSamlInstant(value: Date): string {
    return `${value.toISOString().slice(0, 19)}Z`;
}
