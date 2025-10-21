# bun-react-tailwind-template

To install dependencies:

```bash
bun install
```

To start a development server:

```bash
bun dev
```

To run for production:

```bash
bun start
```

This project was created using `bun init` in bun v1.3.0. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.

## Storage configuration

The collaborative document state can be stored either on the local file system (default) or in an S3-compatible bucket using Bun's built-in S3 storage client.

Set the following environment variables before starting the server:

- `STORAGE_DRIVER`: `file` (default) or `s3`.
- `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: required when `STORAGE_DRIVER=s3`.
- `S3_ENDPOINT` (optional): custom endpoint for S3-compatible services such as MinIO.
- `S3_PREFIX` (optional): key prefix to scope objects inside the bucket.

When using the file storage backend the document data is written to the `docs/` directory next to the source files.
