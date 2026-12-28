import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";

export function records(pool) {
  return {
    async init() {
      await pool.query(
        "CREATE TABLE IF NOT EXISTS lunethorn_records (id text PRIMARY KEY, rev integer NOT NULL, value jsonb NOT NULL)",
      );
    },
    async get(id) {
      const { rows } = await pool.query(
        "SELECT rev,value FROM lunethorn_records WHERE id=$1",
        [id],
      );
      return rows[0] ?? null;
    },
    async put(id, value, rev) {
      const result = rev
        ? await pool.query(
            "UPDATE lunethorn_records SET value=$2,rev=rev+1 WHERE id=$1 AND rev=$3",
            [id, JSON.stringify(value), rev],
          )
        : await pool.query(
            "INSERT INTO lunethorn_records (id,rev,value) VALUES ($1,1,$2) ON CONFLICT DO NOTHING",
            [id, JSON.stringify(value)],
          );
      return result.rowCount === 1;
    },
    async list(prefix) {
      const { rows } = await pool.query(
        "SELECT rev,value FROM lunethorn_records WHERE starts_with(id,$1) ORDER BY id",
        [prefix],
      );
      return rows;
    },
  };
}

export function audioBucket(env) {
  const Bucket = env.MEDIA_BUCKET;
  const client = new S3Client({
    region: env.MEDIA_REGION,
    endpoint: env.MEDIA_ENDPOINT,
    credentials: {
      accessKeyId: env.MEDIA_ACCESS_KEY_ID,
      secretAccessKey: env.MEDIA_SECRET_ACCESS_KEY,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return {
    async check() {
      await client.send(new HeadBucketCommand({ Bucket }));
    },
    async put(Key, Body) {
      await client.send(
        new PutObjectCommand({
          Bucket,
          Key,
          Body,
          ContentType: "application/octet-stream",
        }),
      );
    },
    async get(Key) {
      try {
        const response = await client.send(
          new GetObjectCommand({ Bucket, Key }),
        );
        return await response.Body.transformToByteArray();
      } catch (error) {
        if (error.$metadata?.httpStatusCode === 404) return null;
        throw error;
      }
    },
  };
}
