import { S3Client } from '@aws-sdk/client-s3';

let client;

export const getStorageBucket = () => process.env.S3_BUCKET;

export function getObjectStorage() {
  if (!getStorageBucket()) {
    throw Object.assign(new Error('Portfolio PDF storage is not configured'), {
      status: 503,
      publicMessage: 'Portfolio PDF storage is not configured. Please contact support.'
    });
  }
  if (!client) {
    client = new S3Client({
      region: process.env.S3_REGION || 'us-east-1',
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      credentials: process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY ? {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
      } : undefined
    });
  }
  return client;
}

export function portfolioStorageUnavailable(error, bucket = getStorageBucket()) {
  if (!bucket) {
    return Object.assign(new Error('Portfolio PDF storage is not configured', { cause: error }), {
      status: 503,
      publicMessage: 'Portfolio PDF storage is not configured. Please contact support.'
    });
  }
  return Object.assign(new Error('Portfolio PDF storage request failed', { cause: error }), {
    status: 503,
    publicMessage: 'Portfolio PDF storage is temporarily unavailable. Please try again later.'
  });
}