import {mkdir, readFile, writeFile} from "fs/promises";
import {join} from "path";

type StorageDriver = "file" | "s3";

export interface StorageAdapter {
    fetch(documentName: string): Promise<Uint8Array | null>;

    store(documentName: string, state: Uint8Array): Promise<void>;
}

type CreateStorageOptions = {
    docsDir: string;
};

type BunS3Client = InstanceType<typeof Bun.S3Client>;

class FileStorage implements StorageAdapter {
    private readonly docsDir: string;

    constructor(docsDir: string) {
        this.docsDir = docsDir;
    }

    private pathFor(documentName: string): string {
        return join(this.docsDir, `${documentName}.bin`);
    }

    async ensureReady(): Promise<void> {
        await mkdir(this.docsDir, {recursive: true});
    }

    async fetch(documentName: string): Promise<Uint8Array | null> {
        const filePath = this.pathFor(documentName);

        try {
            const contents = await readFile(filePath);
            return contents;
        } catch (error) {
            if ((error as { code?: string }).code === "ENOENT") {
                return null;
            }
            throw error;
        }
    }

    async store(documentName: string, state: Uint8Array): Promise<void> {
        const filePath = this.pathFor(documentName);
        await writeFile(filePath, state);
    }
}

type S3StorageConfig = {
    client: BunS3Client;
    keyPrefix?: string;
};

class S3Storage implements StorageAdapter {
    private readonly client: BunS3Client;
    private readonly keyPrefix: string;

    constructor({client, keyPrefix = ""}: S3StorageConfig) {
        const trimmedPrefix = keyPrefix.trim();
        this.keyPrefix = trimmedPrefix.length > 0 ? trimmedPrefix.replace(/\/+$/g, "") + "/" : "";
        this.client = client;
    }

    private objectKey(documentName: string): string {
        return `${this.keyPrefix}${documentName}.bin`;
    }

    async fetch(documentName: string): Promise<Uint8Array | null> {
        const key = this.objectKey(documentName);
        const exists = await this.client.exists(key);

        if (!exists) {
            return null;
        }

        const file = this.client.file(key);
        const arrayBuffer = await file.arrayBuffer();
        return new Uint8Array(arrayBuffer);
    }

    async store(documentName: string, state: Uint8Array): Promise<void> {
        const key = this.objectKey(documentName);
        await this.client.write(key, state);
    }
}

const normalizeDriver = (value: string | undefined): StorageDriver => {
    if (value?.toLowerCase() === "s3") {
        return "s3";
    }
    return "file";
};

const createS3Storage = (): S3Storage => {
    // these are the defaults for the local minio in docker-compose.yml!
    const bucket = "my-bucket";
    const region = "us-east-1";
    const accessKeyId = "app";
    const secretAccessKey = "appsecret";
    const endpoint = "http://127.0.0.1:9000";
    const prefix = "";


    if (!bucket || !region || !accessKeyId || !secretAccessKey) {
        throw new Error(
            "Missing S3 configuration. Ensure S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY are set.",
        );
    }

    const client = new Bun.S3Client({
        bucket,
        region,
        endpoint,
        accessKeyId,
        secretAccessKey,
    });

    return new S3Storage({
        client,
        keyPrefix: prefix,
    });
};

export const createStorage = async ({docsDir}: CreateStorageOptions): Promise<StorageAdapter> => {
    const driver = normalizeDriver('s3');

    if (driver === "s3") {
        console.log("Using S3 storage backend");
        return createS3Storage();
    }

    console.log(`Using file storage backend at ${docsDir}`);
    const storage = new FileStorage(docsDir);
    await storage.ensureReady();
    return storage;
};
