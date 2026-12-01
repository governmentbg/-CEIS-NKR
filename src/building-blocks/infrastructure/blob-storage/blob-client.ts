import "server-only";

import { Readable } from "node:stream";
import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadBucketCommand,
    PutObjectCommand,
    S3Client,
    type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
    environmentVariableNames,
    getBooleanEnvironmentValue,
    getOptionalEnvironmentValue,
    getRequiredEnvironmentValue,
} from "../environment";

const presignedUrlExpiresInSeconds = 120;

export const blobBuckets = {
    private: "private",
    public: "public",
} as const;

export type BlobBucket =
    | (typeof blobBuckets)[keyof typeof blobBuckets]
    | BlobBucketReference;

export type BlobBucketReference = {
    readonly name: string;
};

export type BlobBody = string | Uint8Array | Buffer | Readable;

export type BlobClientConfiguration = {
    readonly accessKeyId: string;
    readonly endpoint: string;
    readonly internalEndpoint: string;
    readonly forcePathStyle?: boolean;
    readonly privateBucketName: string;
    readonly publicBucketName: string;
    readonly region: string;
    readonly secretAccessKey: string;
};

export type PutBlobObjectInput = {
    readonly body: BlobBody;
    readonly bucket: BlobBucket;
    readonly cacheControl?: string;
    readonly contentDisposition?: string;
    readonly contentLength?: number;
    readonly contentType?: string;
    readonly key: string;
    readonly metadata?: Readonly<Record<string, string>>;
};

export type PutBlobObjectResult = {
    readonly bucketName: string;
    readonly checksumSha256: string;
    readonly size: number;
};

export type DeleteBlobObjectInput = {
    readonly bucket: BlobBucket;
    readonly key: string;
};

export type GetBlobObjectInput = {
    readonly bucket: BlobBucket;
    readonly key: string;
};

export type GetBlobObjectResult = {
    readonly body: Readable;
};

export type CreatePresignedBlobUploadUrlInput = {
    readonly bucket: BlobBucket;
    readonly cacheControl?: string;
    readonly checksumSha256?: string;
    readonly contentDisposition?: string;
    readonly contentType?: string;
    readonly key: string;
    readonly metadata?: Readonly<Record<string, string>>;
};

export type CreatePresignedBlobUploadUrlResult = {
    readonly bucketName: string;
    readonly url: string;
};

export type CreatePresignedBlobDownloadUrlInput = {
    readonly bucket: BlobBucket;
    readonly key: string;
    readonly responseContentDisposition?: string;
    readonly responseContentType?: string;
};

export type GetPublicBlobObjectUrlInput = {
    readonly key: string;
};

export type BlobClient = {
    putObject(input: PutBlobObjectInput): Promise<PutBlobObjectResult>;
    deleteObject(input: DeleteBlobObjectInput): Promise<void>;
    getObject(input: GetBlobObjectInput): Promise<GetBlobObjectResult>;
    createPresignedDownloadUrl(
        input: CreatePresignedBlobDownloadUrlInput,
    ): Promise<string>;
    createPresignedUploadUrl(
        input: CreatePresignedBlobUploadUrlInput,
    ): Promise<CreatePresignedBlobUploadUrlResult>;
    getPublicObjectUrl(input: GetPublicBlobObjectUrlInput): string;
    checkAvailability(): Promise<void>;
};

const globalForBlobClient = globalThis as unknown as {
    blobClient?: BlobClient;
};

export function getBlobClient(): BlobClient {
    globalForBlobClient.blobClient ??= createBlobClient(
        createBlobClientConfigurationFromEnvironment(),
    );

    return globalForBlobClient.blobClient;
}

function createBlobClient(configuration: BlobClientConfiguration): BlobClient {
    // Direct object operations run server-to-storage, so they use the internal
    // endpoint (reachable from wherever the server runs). Presigned URLs are
    // handed to the browser and their signature covers the host, so they must
    // be built against the public endpoint the browser can reach. The two
    // endpoints differ only where the server and browser reach storage at
    // different hosts (e.g. the local docker image); everywhere else they are
    // identical and a single client is reused.
    const client = new S3Client(
        createS3ClientConfiguration(
            configuration,
            configuration.internalEndpoint,
        ),
    );
    const presignClient =
        configuration.endpoint === configuration.internalEndpoint
            ? client
            : new S3Client(
                  createS3ClientConfiguration(
                      configuration,
                      configuration.endpoint,
                  ),
              );

    return {
        async putObject(
            input: PutBlobObjectInput,
        ): Promise<PutBlobObjectResult> {
            const bucketName = resolveBucketName(configuration, input.bucket);
            const size = resolveBlobBodySize(input);
            const result = await client.send(
                new PutObjectCommand({
                    Body: input.body,
                    Bucket: bucketName,
                    CacheControl: input.cacheControl,
                    ChecksumAlgorithm: "SHA256",
                    ContentDisposition: input.contentDisposition,
                    ContentLength: size,
                    ContentType: input.contentType,
                    Key: input.key,
                    Metadata: input.metadata,
                }),
            );

            if (!result.ChecksumSHA256) {
                throw new Error(
                    "Blob storage provider did not return a SHA-256 checksum for the uploaded object.",
                );
            }

            return {
                bucketName,
                checksumSha256: result.ChecksumSHA256,
                size,
            };
        },

        async deleteObject(input: DeleteBlobObjectInput): Promise<void> {
            const bucketName = resolveBucketName(configuration, input.bucket);
            await client.send(
                new DeleteObjectCommand({
                    Bucket: bucketName,
                    Key: input.key,
                }),
            );
        },

        async getObject(
            input: GetBlobObjectInput,
        ): Promise<GetBlobObjectResult> {
            const bucketName = resolveBucketName(configuration, input.bucket);
            const result = await client.send(
                new GetObjectCommand({
                    Bucket: bucketName,
                    Key: input.key,
                }),
            );

            if (!(result.Body instanceof Readable)) {
                throw new Error(
                    "Blob storage provider did not return a readable body for the requested object.",
                );
            }

            return { body: result.Body };
        },

        async createPresignedDownloadUrl(input): Promise<string> {
            const bucketName = resolveBucketName(configuration, input.bucket);
            const command = new GetObjectCommand({
                Bucket: bucketName,
                Key: input.key,
                ResponseContentDisposition: input.responseContentDisposition,
                ResponseContentType: input.responseContentType,
            });

            return getSignedUrl(presignClient, command, {
                expiresIn: presignedUrlExpiresInSeconds,
            });
        },

        async createPresignedUploadUrl(
            input,
        ): Promise<CreatePresignedBlobUploadUrlResult> {
            const bucketName = resolveBucketName(configuration, input.bucket);
            const command = new PutObjectCommand({
                Bucket: bucketName,
                CacheControl: input.cacheControl,
                ChecksumSHA256: input.checksumSha256,
                ContentDisposition: input.contentDisposition,
                ContentType: input.contentType,
                Key: input.key,
                Metadata: input.metadata,
            });

            return {
                bucketName,
                url: await getSignedUrl(presignClient, command, {
                    expiresIn: presignedUrlExpiresInSeconds,
                }),
            };
        },

        getPublicObjectUrl(input): string {
            return createPublicObjectUrl(configuration, input.key);
        },

        async checkAvailability(): Promise<void> {
            await Promise.all(
                [
                    configuration.privateBucketName,
                    configuration.publicBucketName,
                ].map((bucketName) =>
                    client.send(new HeadBucketCommand({ Bucket: bucketName })),
                ),
            );
        },
    };
}

function createBlobClientConfigurationFromEnvironment(): BlobClientConfiguration {
    const endpoint = getRequiredEnvironmentValue(
        environmentVariableNames.blobStorageEndpoint,
    );

    return {
        accessKeyId: getRequiredEnvironmentValue(
            environmentVariableNames.blobStorageAccessKeyId,
        ),
        endpoint,
        internalEndpoint:
            getOptionalEnvironmentValue(
                environmentVariableNames.blobStorageInternalEndpoint,
            ) ?? endpoint,
        forcePathStyle: getBooleanEnvironmentValue(
            environmentVariableNames.blobStorageForcePathStyle,
        ),
        privateBucketName: getRequiredEnvironmentValue(
            environmentVariableNames.blobStoragePrivateBucket,
        ),
        publicBucketName: getRequiredEnvironmentValue(
            environmentVariableNames.blobStoragePublicBucket,
        ),
        region: getRequiredEnvironmentValue(
            environmentVariableNames.blobStorageRegion,
        ),
        secretAccessKey: getRequiredEnvironmentValue(
            environmentVariableNames.blobStorageSecretAccessKey,
        ),
    };
}

function createS3ClientConfiguration(
    configuration: BlobClientConfiguration,
    endpoint: string,
): S3ClientConfig {
    return {
        credentials: {
            accessKeyId: configuration.accessKeyId,
            secretAccessKey: configuration.secretAccessKey,
        },
        endpoint,
        forcePathStyle: configuration.forcePathStyle,
        region: configuration.region,
        requestChecksumCalculation: "WHEN_REQUIRED",
    };
}

function resolveBucketName(
    configuration: BlobClientConfiguration,
    bucket: BlobBucket,
): string {
    if (bucket === blobBuckets.public) {
        return configuration.publicBucketName;
    }

    if (bucket === blobBuckets.private) {
        return configuration.privateBucketName;
    }

    return bucket.name;
}

function resolveBlobBodySize(input: PutBlobObjectInput): number {
    if (input.contentLength !== undefined) {
        return input.contentLength;
    }

    if (typeof input.body === "string") {
        return Buffer.byteLength(input.body);
    }

    if (input.body instanceof Uint8Array) {
        return input.body.byteLength;
    }

    throw new Error(
        "Blob contentLength must be provided when uploading a stream body.",
    );
}

function createPublicObjectUrl(
    configuration: BlobClientConfiguration,
    key: string,
): string {
    const endpoint = new URL(configuration.endpoint);

    if (configuration.forcePathStyle) {
        return `${trimTrailingSlash(endpoint.toString())}/${configuration.publicBucketName}/${encodeObjectKey(key)}`;
    }

    endpoint.hostname = `${configuration.publicBucketName}.${endpoint.hostname}`;
    endpoint.pathname = `${trimTrailingSlash(endpoint.pathname)}/${encodeObjectKey(key)}`;

    return endpoint.toString();
}

function encodeObjectKey(key: string): string {
    return key.split("/").map(encodeURIComponent).join("/");
}

function trimTrailingSlash(value: string): string {
    let end = value.length;
    while (end > 0 && value[end - 1] === "/") {
        end--;
    }
    return value.slice(0, end);
}
