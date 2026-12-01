import "server-only";

import { X509Certificate } from "node:crypto";
import { DOMParser } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";
import {
    EnvironmentConfigurationError,
    environmentVariableNames,
} from "../../environment";
import {
    toBase64Certificate,
    toPemCertificate,
} from "./eauth-sp-configuration";

type IdpMetadata = {
    readonly idpEntityId: string;
    readonly idpSigningCertificates: readonly string[];
    readonly singleSignOnServiceUrl: string;
};
type CachedMetadata = {
    readonly metadata: IdpMetadata;
    readonly expiresAt: number;
};

const metadataNamespace = "urn:oasis:names:tc:SAML:2.0:metadata";
const protocolNamespace = "urn:oasis:names:tc:SAML:2.0:protocol";
const signatureNamespace = "http://www.w3.org/2000/09/xmldsig#";
const postBinding = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST";
const maximumCacheMilliseconds = 5 * 60 * 1000;
const maximumMetadataBytes = 1024 * 1024;
const fetchTimeoutMilliseconds = 5000;
const metadataCache = new Map<string, CachedMetadata>();
const pendingRequests = new Map<string, Promise<IdpMetadata>>();

export function validateEauthMetadataUrl(value: string): string {
    try {
        return validateTransportUrl(value);
    } catch {
        throw new EnvironmentConfigurationError(
            environmentVariableNames.eauthIdpMetadataUrl,
            "Expected a trusted HTTPS metadata URL without credentials or a fragment. HTTP is allowed only for local development and automated tests on loopback hosts.",
        );
    }
}

export function validateEauthIdpMetadataSigningCertificates(
    value: string,
): readonly string[] {
    const invalidList = () =>
        new EnvironmentConfigurationError(
            environmentVariableNames.eauthIdpMetadataSigningCertificates,
            "Expected a comma-separated list of X.509 certificates, each a PEM block or its base64 body.",
        );
    const certificates = value
        .split(",")
        .map((entry) => toBase64Certificate(entry))
        .filter((entry) => entry !== "");
    if (certificates.length === 0) throw invalidList();
    try {
        return [
            ...new Set(
                certificates.map((certificate) =>
                    new X509Certificate(
                        toPemCertificate(certificate),
                    ).raw.toString("base64"),
                ),
            ),
        ];
    } catch {
        throw invalidList();
    }
}

export async function getEauthIdpMetadata(
    value: string,
    trustedSigningCertificates: readonly string[],
): Promise<IdpMetadata> {
    const url = validateEauthMetadataUrl(value);
    const cached = metadataCache.get(url);
    if (cached && cached.expiresAt > Date.now()) return cached.metadata;
    const pending = pendingRequests.get(url);
    if (pending) return pending;

    const request = loadMetadata(url, trustedSigningCertificates)
        .then((result) => {
            metadataCache.set(url, result);
            return result.metadata;
        })
        .finally(() => {
            pendingRequests.delete(url);
        });
    pendingRequests.set(url, request);
    return request;
}

async function loadMetadata(
    url: string,
    trustedSigningCertificates: readonly string[],
): Promise<CachedMetadata> {
    const fetchedAt = Date.now();
    const response = await fetch(url, {
        headers: { Accept: "application/xml" },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(fetchTimeoutMilliseconds),
    });
    if (!response.ok) throw new Error("Unable to retrieve eAuth IdP metadata.");
    const contentType = response.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase();
    if (
        !contentType ||
        ![
            "application/xml",
            "text/xml",
            "application/samlmetadata+xml",
        ].includes(contentType)
    ) {
        throw new Error("Expected XML eAuth IdP metadata.");
    }
    const xml = await readLimitedResponse(response);
    const root =
        trustedSigningCertificates.length > 0
            ? verifyMetadataSignature(xml, trustedSigningCertificates)
            : parseEntityDescriptor(xml);
    const idp = readIdpDescriptor(root);
    const idpEntityId = root.getAttribute("entityID")?.trim();
    if (
        !idpEntityId ||
        idpEntityId.length > 1024 ||
        !/^[a-z][a-z0-9+.-]*:/i.test(idpEntityId)
    ) {
        throw new Error(
            "Expected an absolute IdP entity identifier in metadata.",
        );
    }
    const endpoints = children(
        idp,
        metadataNamespace,
        "SingleSignOnService",
    ).filter((element) => element.getAttribute("Binding") === postBinding);
    if (endpoints.length !== 1)
        throw new Error(
            "Expected exactly one HTTP-POST SSO endpoint in IdP metadata.",
        );
    const singleSignOnServiceUrl = validateTransportUrl(
        endpoints[0].getAttribute("Location") ?? "",
    );
    const expiresAt = Math.min(
        readExpiry(root, fetchedAt),
        readExpiry(idp, fetchedAt),
    );
    if (expiresAt <= Date.now()) throw new Error("Expired eAuth IdP metadata.");

    return {
        expiresAt,
        metadata: Object.freeze({
            idpEntityId,
            singleSignOnServiceUrl,
            idpSigningCertificates: Object.freeze(readSigningCertificates(idp)),
        }),
    };
}

function validateTransportUrl(value: string): string {
    const url = new URL(value);
    const localDevelopment =
        (process.env.NODE_ENV === "development" ||
            process.env.NODE_ENV === "test") &&
        ["localhost", "127.0.0.1", "[::1]", "host.docker.internal"].includes(
            url.hostname,
        );
    if (
        url.username ||
        url.password ||
        url.hash ||
        (url.protocol !== "https:" &&
            !(url.protocol === "http:" && localDevelopment))
    ) {
        throw new Error("Untrusted eAuth endpoint transport.");
    }
    return url.toString();
}

async function readLimitedResponse(response: Response): Promise<string> {
    if (Number(response.headers.get("content-length")) > maximumMetadataBytes) {
        await response.body?.cancel();
        throw new Error("eAuth metadata exceeds the size limit.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Empty eAuth metadata response.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > maximumMetadataBytes) {
                await reader.cancel();
                throw new Error("eAuth metadata exceeds the size limit.");
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(
        Buffer.concat(chunks),
    );
}

function parseEntityDescriptor(xml: string): Element {
    if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml))
        throw new Error(
            "DTD and entity declarations are forbidden in eAuth metadata.",
        );
    let hasParseError = false;
    const onError = () => {
        hasParseError = true;
    };
    const document = new DOMParser({
        errorHandler: { warning: onError, error: onError, fatalError: onError },
    }).parseFromString(xml, "application/xml");
    const root = document.documentElement;
    if (
        hasParseError ||
        root?.namespaceURI !== metadataNamespace ||
        root.localName !== "EntityDescriptor" ||
        document.getElementsByTagNameNS(metadataNamespace, "EntityDescriptor")
            .length !== 1
    ) {
        throw new Error("Expected one well-formed SAML EntityDescriptor.");
    }
    return root;
}

function readIdpDescriptor(root: Element): Element {
    const descriptors = children(root, metadataNamespace, "IDPSSODescriptor");
    if (
        descriptors.length !== 1 ||
        !descriptors[0]
            .getAttribute("protocolSupportEnumeration")
            ?.split(/\s+/)
            .includes(protocolNamespace)
    ) {
        throw new Error("Expected exactly one SAML 2.0 IdP descriptor.");
    }
    return descriptors[0];
}

function readSigningCertificates(idp: Element): string[] {
    const certificates = children(idp, metadataNamespace, "KeyDescriptor")
        .filter(
            (key) =>
                !key.hasAttribute("use") ||
                key.getAttribute("use") === "signing",
        )
        .flatMap((key) => children(key, signatureNamespace, "KeyInfo"))
        .flatMap((key) => children(key, signatureNamespace, "X509Data"))
        .flatMap((data) =>
            children(data, signatureNamespace, "X509Certificate"),
        )
        .map((element) => {
            const value = element.textContent?.replaceAll(/\s+/g, "") ?? "";
            if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value))
                throw new Error("Invalid metadata signing certificate.");
            return new X509Certificate(toPemCertificate(value)).raw.toString(
                "base64",
            );
        });
    if (certificates.length === 0)
        throw new Error("IdP metadata contains no signing certificates.");
    return [...new Set(certificates)];
}

function verifyMetadataSignature(
    xml: string,
    trustedCertificates: readonly string[],
): Element {
    const root = parseEntityDescriptor(xml);
    const signatures = children(root, signatureNamespace, "Signature");
    if (signatures.length === 0)
        throw new Error("Expected signed eAuth IdP metadata.");
    const id = root.getAttribute("ID");
    if (
        !id ||
        signatures.length > 1 ||
        root.getElementsByTagNameNS(signatureNamespace, "Signature").length !==
            1
    ) {
        throw new Error(
            "Expected one metadata signature covering the EntityDescriptor.",
        );
    }
    for (const certificate of trustedCertificates) {
        const verifier = new SignedXml({
            publicCert: toPemCertificate(certificate),
            getCertFromKeyInfo: () => null,
        });
        verifier.loadSignature(signatures[0]);
        const references = verifier.getReferences();
        if (references.length !== 1 || references[0].uri !== `#${id}`) {
            throw new Error(
                "The metadata signature must cover the EntityDescriptor.",
            );
        }
        try {
            if (verifier.checkSignature(xml)) {
                const verifiedXml = verifier.getSignedReferences();
                if (verifiedXml.length === 1)
                    return parseEntityDescriptor(verifiedXml[0]);
            }
        } catch {}
    }
    throw new Error("Invalid eAuth metadata signature.");
}

function readExpiry(element: Element, fetchedAt: number): number {
    let expiresAt = fetchedAt + maximumCacheMilliseconds;
    const validUntil = element.getAttribute("validUntil");
    if (validUntil) {
        const expiration = Date.parse(validUntil);
        if (
            !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(validUntil) ||
            !Number.isFinite(expiration)
        ) {
            throw new Error("Invalid metadata validUntil.");
        }
        expiresAt = Math.min(expiresAt, expiration);
    }
    const cacheDuration = element.getAttribute("cacheDuration");
    if (cacheDuration) {
        const match =
            /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(
                cacheDuration,
            );
        if (!match?.slice(1).some((part) => part !== undefined))
            throw new Error("Invalid metadata cacheDuration.");
        const milliseconds =
            Number(match[1] ?? 0) > 0 || Number(match[2] ?? 0) > 0
                ? maximumCacheMilliseconds
                : ((Number(match[3] ?? 0) * 24 + Number(match[4] ?? 0)) *
                      60 *
                      60 +
                      Number(match[5] ?? 0) * 60 +
                      Number(match[6] ?? 0)) *
                  1000;
        if (!Number.isFinite(milliseconds) || milliseconds <= 0)
            throw new Error("Invalid metadata cacheDuration.");
        expiresAt = Math.min(expiresAt, fetchedAt + milliseconds);
    }
    return expiresAt;
}

function children(
    parent: Element,
    namespace: string,
    localName: string,
): Element[] {
    return Array.from(parent.childNodes).filter(
        (node): node is Element =>
            node.nodeType === 1 &&
            (node as Element).namespaceURI === namespace &&
            (node as Element).localName === localName,
    );
}
