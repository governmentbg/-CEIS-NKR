import { Readable } from "node:stream";
import type { S3ClientConfig } from "@aws-sdk/client-s3";
import {
    DeleteObjectCommand,
    GetObjectCommand,
    PutObjectCommand,
} from "@aws-sdk/client-s3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EnvironmentConfigurationError } from "../../../environment/environment-configuration-error";
import { environmentVariableNames } from "../../../environment/environment-variable-names";
import { getBlobClient } from "../../blob-client";

const { s3ClientInstances, sendMock, getSignedUrlMock } = vi.hoisted(() => ({
    s3ClientInstances: [] as { readonly config: S3ClientConfig }[],
    sendMock: vi.fn(),
    getSignedUrlMock: vi.fn(),
}));

vi.mock("@aws-sdk/client-s3", async (importOriginal) => ({
    ...(await importOriginal()),
    S3Client: class {
        readonly config: S3ClientConfig;

        constructor(config: S3ClientConfig) {
            this.config = config;
            s3ClientInstances.push(this);
        }

        send(command: unknown): unknown {
            return sendMock(command);
        }
    },
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
    getSignedUrl: getSignedUrlMock,
}));

const endpoint = "https://storage.example.test";
const internalEndpoint = "http://storage.internal:9000";
const privateBucketName = "registry-private";
const publicBucketName = "registry-public";
const region = "eu-central-1";
const accessKeyId = "test-access-key-id";
const secretAccessKey = "test-secret-access-key";
const presignedUrlExpiresInSeconds = 120;
const checksumSha256 = "checksum-sha256-value";
const objectKey = "concessions/notice file.pdf";
const presignedUrl = "https://signed.example.test/object";

const blobStorageEnvironment: Record<string, string> = {
    [environmentVariableNames.blobStorageAccessKeyId]: accessKeyId,
    [environmentVariableNames.blobStorageEndpoint]: endpoint,
    [environmentVariableNames.blobStorageInternalEndpoint]: internalEndpoint,
    [environmentVariableNames.blobStorageForcePathStyle]: "false",
    [environmentVariableNames.blobStoragePrivateBucket]: privateBucketName,
    [environmentVariableNames.blobStoragePublicBucket]: publicBucketName,
    [environmentVariableNames.blobStorageRegion]: region,
    [environmentVariableNames.blobStorageSecretAccessKey]: secretAccessKey,
};

const originalEnvironment = Object.fromEntries(
    Object.keys(blobStorageEnvironment).map((name) => [
        name,
        process.env[name],
    ]),
);

function setEnvironment(values: Record<string, string | undefined>): void {
    for (const [name, value] of Object.entries(values)) {
        if (value === undefined) {
            delete process.env[name];
            continue;
        }

        process.env[name] = value;
    }
}

function configureEnvironment(
    overrides: Record<string, string | undefined> = {},
): void {
    setEnvironment({ ...blobStorageEnvironment, ...overrides });
}

function clearCachedBlobClient(): void {
    Reflect.deleteProperty(globalThis, "blobClient");
}

beforeEach(() => {
    vi.clearAllMocks();
    s3ClientInstances.length = 0;
    sendMock.mockResolvedValue({ ChecksumSHA256: checksumSha256 });
    getSignedUrlMock.mockResolvedValue(presignedUrl);
    clearCachedBlobClient();
    configureEnvironment();
});

afterEach(() => {
    clearCachedBlobClient();
    setEnvironment(originalEnvironment);
});

describe("getBlobClient", () => {
    describe("success", () => {
        it("builds one client from the environment and reuses it on later calls", () => {
            // Arrange
            const firstCall = getBlobClient();

            // Act
            const secondCall = getBlobClient();

            // Assert
            expect(secondCall).toBe(firstCall);
            expect(s3ClientInstances).toHaveLength(2);
        });

        it("sends direct operations to the internal endpoint and signs URLs against the public endpoint", async () => {
            // Arrange
            const blobClient = getBlobClient();

            // Act
            await blobClient.createPresignedDownloadUrl({
                bucket: "private",
                key: objectKey,
            });
            await blobClient.deleteObject({
                bucket: "private",
                key: objectKey,
            });

            // Assert
            const [directClient, presignClient] = s3ClientInstances;
            expect(directClient.config.endpoint).toBe(internalEndpoint);
            expect(presignClient.config.endpoint).toBe(endpoint);
            expect(getSignedUrlMock.mock.calls[0][0]).toBe(presignClient);
            expect(sendMock.mock.calls[0][0]).toBeInstanceOf(
                DeleteObjectCommand,
            );
        });

        it("reuses the direct client for presigned URLs when no separate internal endpoint is configured", async () => {
            // Arrange
            configureEnvironment({
                [environmentVariableNames.blobStorageInternalEndpoint]:
                    undefined,
            });
            const blobClient = getBlobClient();

            // Act
            await blobClient.createPresignedUploadUrl({
                bucket: "public",
                key: objectKey,
            });

            // Assert
            expect(s3ClientInstances).toHaveLength(1);
            expect(s3ClientInstances[0].config.endpoint).toBe(endpoint);
            expect(getSignedUrlMock.mock.calls[0][0]).toBe(
                s3ClientInstances[0],
            );
        });

        it("passes the configured credentials, region and path-style flag to the client", () => {
            // Arrange
            configureEnvironment({
                [environmentVariableNames.blobStorageForcePathStyle]: "TRUE",
            });

            // Act
            getBlobClient();

            // Assert
            expect(s3ClientInstances[0].config).toMatchObject({
                credentials: { accessKeyId, secretAccessKey },
                forcePathStyle: true,
                region,
                requestChecksumCalculation: "WHEN_REQUIRED",
            });
        });
    });

    describe("failure", () => {
        it("throws a configuration error naming a missing required variable", () => {
            // Arrange
            configureEnvironment({
                [environmentVariableNames.blobStoragePrivateBucket]: undefined,
            });

            // Act
            const read = () => getBlobClient();

            // Assert
            expect(read).toThrow(EnvironmentConfigurationError);
            expect(read).toThrow(
                `${environmentVariableNames.blobStoragePrivateBucket} must be configured.`,
            );
        });
    });
});

describe("blob client", () => {
    describe("success", () => {
        it("puts a string body, sizing it by its byte length, and returns the bucket, checksum and size", async () => {
            // Arrange
            const body = "héllo registry";
            const expectedSize = Buffer.byteLength(body);
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.putObject({
                body,
                bucket: "private",
                cacheControl: "no-store",
                contentDisposition: "attachment",
                contentType: "application/pdf",
                key: objectKey,
                metadata: { owner: "concedent" },
            });

            // Assert
            expect(result).toEqual({
                bucketName: privateBucketName,
                checksumSha256,
                size: expectedSize,
            });
            const command = sendMock.mock.calls[0][0] as PutObjectCommand;
            expect(command).toBeInstanceOf(PutObjectCommand);
            expect(command.input).toEqual({
                Body: body,
                Bucket: privateBucketName,
                CacheControl: "no-store",
                ChecksumAlgorithm: "SHA256",
                ContentDisposition: "attachment",
                ContentLength: expectedSize,
                ContentType: "application/pdf",
                Key: objectKey,
                Metadata: { owner: "concedent" },
            });
        });

        it("puts a byte array body, sizing it by its byte length", async () => {
            // Arrange
            const body = new Uint8Array([1, 2, 3, 4]);
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.putObject({
                body,
                bucket: "public",
                key: objectKey,
            });

            // Assert
            expect(result).toEqual({
                bucketName: publicBucketName,
                checksumSha256,
                size: body.byteLength,
            });
        });

        it("uses the declared content length for a stream body", async () => {
            // Arrange
            const body = Readable.from(["stream"]);
            const contentLength = 6;
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.putObject({
                body,
                bucket: { name: "custom-bucket" },
                contentLength,
                key: objectKey,
            });

            // Assert
            expect(result).toEqual({
                bucketName: "custom-bucket",
                checksumSha256,
                size: contentLength,
            });
        });

        it("deletes an object from the bucket it names", async () => {
            // Arrange
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.deleteObject({
                bucket: "public",
                key: objectKey,
            });

            // Assert
            expect(result).toBeUndefined();
            const command = sendMock.mock.calls[0][0] as DeleteObjectCommand;
            expect(command.input).toEqual({
                Bucket: publicBucketName,
                Key: objectKey,
            });
        });

        it("returns the readable body of a fetched object", async () => {
            // Arrange
            const body = Readable.from(["object content"]);
            sendMock.mockResolvedValue({ Body: body });
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.getObject({
                bucket: "private",
                key: objectKey,
            });

            // Assert
            expect(result.body).toBe(body);
            const command = sendMock.mock.calls[0][0] as GetObjectCommand;
            expect(command.input).toEqual({
                Bucket: privateBucketName,
                Key: objectKey,
            });
        });

        it("signs a download URL with the response overrides and a two-minute expiry", async () => {
            // Arrange
            const responseContentDisposition = 'attachment; filename="a.pdf"';
            const responseContentType = "application/pdf";
            const blobClient = getBlobClient();

            // Act
            const url = await blobClient.createPresignedDownloadUrl({
                bucket: "public",
                key: objectKey,
                responseContentDisposition,
                responseContentType,
            });

            // Assert
            expect(url).toBe(presignedUrl);
            const [, command, options] = getSignedUrlMock.mock.calls[0];
            expect(command).toBeInstanceOf(GetObjectCommand);
            expect(command.input).toEqual({
                Bucket: publicBucketName,
                Key: objectKey,
                ResponseContentDisposition: responseContentDisposition,
                ResponseContentType: responseContentType,
            });
            expect(options).toEqual({
                expiresIn: presignedUrlExpiresInSeconds,
            });
        });

        it("signs an upload URL and returns the bucket name with it", async () => {
            // Arrange
            const blobClient = getBlobClient();

            // Act
            const result = await blobClient.createPresignedUploadUrl({
                bucket: "private",
                cacheControl: "no-store",
                checksumSha256,
                contentDisposition: "attachment",
                contentType: "application/pdf",
                key: objectKey,
                metadata: { owner: "concedent" },
            });

            // Assert
            expect(result).toEqual({
                bucketName: privateBucketName,
                url: presignedUrl,
            });
            const [, command, options] = getSignedUrlMock.mock.calls[0];
            expect(command).toBeInstanceOf(PutObjectCommand);
            expect(command.input).toEqual({
                Bucket: privateBucketName,
                CacheControl: "no-store",
                ChecksumSHA256: checksumSha256,
                ContentDisposition: "attachment",
                ContentType: "application/pdf",
                Key: objectKey,
                Metadata: { owner: "concedent" },
            });
            expect(options).toEqual({
                expiresIn: presignedUrlExpiresInSeconds,
            });
        });

        it("builds a virtual-host public URL with each key segment encoded", () => {
            // Arrange
            const blobClient = getBlobClient();

            // Act
            const url = blobClient.getPublicObjectUrl({ key: objectKey });

            // Assert
            expect(url).toBe(
                `https://${publicBucketName}.storage.example.test/concessions/notice%20file.pdf`,
            );
        });

        it("builds a path-style public URL without a doubled slash when the endpoint ends in one", () => {
            // Arrange
            configureEnvironment({
                [environmentVariableNames.blobStorageEndpoint]: `${endpoint}/`,
                [environmentVariableNames.blobStorageForcePathStyle]: "true",
            });
            const blobClient = getBlobClient();

            // Act
            const url = blobClient.getPublicObjectUrl({ key: objectKey });

            // Assert
            expect(url).toBe(
                `${endpoint}/${publicBucketName}/concessions/notice%20file.pdf`,
            );
        });
    });

    describe("failure", () => {
        it("throws when the provider returns no SHA-256 checksum for the upload", async () => {
            // Arrange
            sendMock.mockResolvedValue({});
            const blobClient = getBlobClient();

            // Act
            const put = blobClient.putObject({
                body: "content",
                bucket: "private",
                key: objectKey,
            });

            // Assert
            await expect(put).rejects.toThrow(
                "Blob storage provider did not return a SHA-256 checksum for the uploaded object.",
            );
        });

        it("throws when a stream body is uploaded without a content length", async () => {
            // Arrange
            const blobClient = getBlobClient();

            // Act
            const put = blobClient.putObject({
                body: Readable.from(["stream"]),
                bucket: "private",
                key: objectKey,
            });

            // Assert
            await expect(put).rejects.toThrow(
                "Blob contentLength must be provided when uploading a stream body.",
            );
            expect(sendMock).not.toHaveBeenCalled();
        });

        it("throws when the provider returns a body that is not a readable stream", async () => {
            // Arrange
            sendMock.mockResolvedValue({ Body: "not a stream" });
            const blobClient = getBlobClient();

            // Act
            const get = blobClient.getObject({
                bucket: "private",
                key: objectKey,
            });

            // Assert
            await expect(get).rejects.toThrow(
                "Blob storage provider did not return a readable body for the requested object.",
            );
        });
    });
});
