import "server-only";

import { randomBytes } from "node:crypto";

import {
    eauthAttributeNameFormat,
    eauthRequestedAttributes,
} from "./eauth-attributes";
import type { EauthConfiguration } from "./eauth-configuration";
import { escapeXml } from "./eauth-xml";
import {
    canonicalizationAlgorithm,
    createXmlSigner,
    digestAlgorithm,
    envelopedSignatureTransform,
} from "./eauth-xml-signing";

const protocolNamespace = "urn:oasis:names:tc:SAML:2.0:protocol";
const assertionNamespace = "urn:oasis:names:tc:SAML:2.0:assertion";
const extensionNamespace = "urn:bg:egov:eauth:2.0:saml:ext";
const httpPostBinding = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST";

export type EauthAuthnRequest = {
    readonly encodedValue: string;
    readonly id: string;
    readonly xml: string;
};

export function createEauthAuthnRequest({
    configuration,
    issueInstant,
}: {
    readonly configuration: EauthConfiguration;
    readonly issueInstant: Date;
}): EauthAuthnRequest {
    const id = createAuthnRequestId();
    const unsignedXml = buildAuthnRequestXml({
        configuration,
        id,
        issueInstant,
    });
    const xml = configuration.signing
        ? signAuthnRequestXml(unsignedXml, configuration.signing)
        : unsignedXml;

    return {
        encodedValue: Buffer.from(xml, "utf8").toString("base64"),
        id,
        xml,
    };
}

// XML ids must be NCNames, so the random part carries a non-numeric prefix.
function createAuthnRequestId(): string {
    return `ARQ${randomBytes(16).toString("hex")}`;
}

function buildAuthnRequestXml({
    configuration,
    id,
    issueInstant,
}: {
    readonly configuration: EauthConfiguration;
    readonly id: string;
    readonly issueInstant: Date;
}): string {
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<samlp:AuthnRequest xmlns:samlp="${protocolNamespace}"`,
        ` xmlns:saml2="${assertionNamespace}"`,
        ` xmlns:egovbga="${extensionNamespace}"`,
        ` ID="${id}"`,
        ' Version="2.0"',
        ` IssueInstant="${toSamlInstant(issueInstant)}"`,
        ` Destination="${escapeXml(configuration.singleSignOnServiceUrl)}"`,
        ' ForceAuthn="true"',
        ' IsPassive="false"',
        ` ProtocolBinding="${httpPostBinding}"`,
        ` AssertionConsumerServiceURL="${escapeXml(configuration.assertionConsumerServiceUrl)}">`,
        `<saml2:Issuer>${escapeXml(configuration.spEntityId)}</saml2:Issuer>`,
        "<samlp:Extensions>",
        buildRequestedServiceXml(configuration),
        buildRequestedAttributesXml(),
        "</samlp:Extensions>",
        '<samlp:NameIDPolicy AllowCreate="true"/>',
        "</samlp:AuthnRequest>",
    ].join("");
}

// eAuth reads the requested service by position, so it has to be the first
// child of Extensions, and it expects the bare level-of-assurance enum name
// rather than the URI the extension schema declares.
function buildRequestedServiceXml(configuration: EauthConfiguration): string {
    return [
        "<egovbga:RequestedService>",
        `<egovbga:Service>${escapeXml(configuration.serviceOid)}</egovbga:Service>`,
        `<egovbga:Provider>${escapeXml(configuration.providerOid)}</egovbga:Provider>`,
        `<egovbga:LevelOfAssurance>${configuration.levelOfAssurance}</egovbga:LevelOfAssurance>`,
        "</egovbga:RequestedService>",
    ].join("");
}

function buildRequestedAttributesXml(): string {
    return [
        "<egovbga:RequestedAttributes>",
        ...eauthRequestedAttributes.map((attribute) =>
            [
                `<egovbga:RequestedAttribute Name="${escapeXml(attribute.name)}"`,
                ` NameFormat="${eauthAttributeNameFormat}"`,
                ` FriendlyName="${escapeXml(attribute.friendlyName)}"`,
                ` isRequired="${attribute.isRequired}">`,
                `<egovbga:AttributeValue>${escapeXml(attribute.name)}</egovbga:AttributeValue>`,
                "</egovbga:RequestedAttribute>",
            ].join(""),
        ),
        "</egovbga:RequestedAttributes>",
    ].join("");
}

// The signature must sit between Issuer and Extensions to keep the element
// order the SAML protocol schema requires.
function signAuthnRequestXml(
    xml: string,
    signing: { readonly certificate: string; readonly privateKey: string },
): string {
    const signedXml = createXmlSigner(signing);

    signedXml.addReference({
        digestAlgorithm,
        transforms: [envelopedSignatureTransform, canonicalizationAlgorithm],
        xpath: "//*[local-name()='AuthnRequest']",
    });

    signedXml.computeSignature(xml, {
        location: {
            action: "after",
            reference: "/*/*[local-name()='Issuer']",
        },
        prefix: "ds",
    });

    return signedXml.getSignedXml();
}

function toSamlInstant(value: Date): string {
    return `${value.toISOString().slice(0, 19)}Z`;
}
