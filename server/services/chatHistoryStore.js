import { createHash } from 'crypto';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutBucketEncryptionCommand,
  PutBucketLifecycleConfigurationCommand,
  PutBucketOwnershipControlsCommand,
  PutObjectCommand,
  PutPublicAccessBlockCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const BUCKET = process.env.CHAT_HISTORY_BUCKET || 'factoryassist-chat-history-816625018767-ap-south-1';
const REGION = process.env.CHAT_HISTORY_REGION || 'ap-south-1';
const RETENTION_DAYS = 90;
const MAX_HISTORY_ITEMS = 50;

// In-memory fallback store (used when S3 is unavailable)
let useInMemory = false;
const memoryStore = new Map(); // key: "userHash/sessionId" -> history object

function getClient() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = process.env.AWS_SESSION_TOKEN;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('AWS credentials are required for chat history storage');
  }

  return new S3Client({
    region: REGION,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(sessionToken && { sessionToken }),
    },
  });
}

export function getUserStorageKey(user) {
  const email = user?.email?.trim().toLowerCase();
  if (!email) throw new Error('Authenticated user email is required');
  return createHash('sha256').update(email).digest('hex');
}

function getObjectKey(user, sessionId) {
  return `users/${getUserStorageKey(user)}/sessions/${sessionId}.json`;
}

function getMemoryKey(user, sessionId) {
  return `${getUserStorageKey(user)}/${sessionId}`;
}

function getUserPrefix(user) {
  return `users/${getUserStorageKey(user)}/sessions/`;
}

async function bodyToString(body) {
  if (!body) return '';
  if (typeof body.transformToString === 'function') return body.transformToString();

  const chunks = [];
  for await (const chunk of body) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

function isMissingObject(error) {
  return error?.name === 'NoSuchKey' || error?.$metadata?.httpStatusCode === 404;
}

function summarizeHistory(history) {
  return {
    sessionId: history.sessionId,
    title: history.title,
    createdAt: history.createdAt,
    updatedAt: history.updatedAt,
    messageCount: history.messages.length,
  };
}

export async function initializeChatHistoryStore() {
  try {
    const s3 = getClient();

    try {
      await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    } catch (error) {
      if (error?.$metadata?.httpStatusCode !== 404 && error?.name !== 'NotFound') throw error;

      await s3.send(new CreateBucketCommand({
        Bucket: BUCKET,
        ObjectOwnership: 'BucketOwnerEnforced',
        CreateBucketConfiguration: { LocationConstraint: REGION },
      }));
    }

    await Promise.all([
      s3.send(new PutBucketOwnershipControlsCommand({
        Bucket: BUCKET,
        OwnershipControls: { Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }] },
      })),
      s3.send(new PutPublicAccessBlockCommand({
        Bucket: BUCKET,
        PublicAccessBlockConfiguration: {
          BlockPublicAcls: true,
          IgnorePublicAcls: true,
          BlockPublicPolicy: true,
          RestrictPublicBuckets: true,
        },
      })),
      s3.send(new PutBucketEncryptionCommand({
        Bucket: BUCKET,
        ServerSideEncryptionConfiguration: {
          Rules: [{ ApplyServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }],
        },
      })),
      s3.send(new PutBucketLifecycleConfigurationCommand({
        Bucket: BUCKET,
        LifecycleConfiguration: {
          Rules: [{
            ID: 'ExpireChatHistoryAfter90Days',
            Status: 'Enabled',
            Filter: { Prefix: 'users/' },
            Expiration: { Days: RETENTION_DAYS },
          }],
        },
      })),
    ]);

    useInMemory = false;
    console.log(`[Chat History] S3 ready: s3://${BUCKET} (${REGION}, ${RETENTION_DAYS}-day retention)`);
  } catch (error) {
    useInMemory = true;
    console.log(`[Chat History] S3 unavailable (${error.message}). Using in-memory fallback.`);
  }
}

export async function getChatHistory(user, sessionId) {
  if (useInMemory) {
    return memoryStore.get(getMemoryKey(user, sessionId)) || null;
  }

  const s3 = getClient();

  try {
    const response = await s3.send(new GetObjectCommand({
      Bucket: BUCKET,
      Key: getObjectKey(user, sessionId),
    }));
    return JSON.parse(await bodyToString(response.Body));
  } catch (error) {
    if (isMissingObject(error)) return null;
    throw error;
  }
}

export async function saveChatExchange(user, sessionId, query, response) {
  const now = new Date().toISOString();
  const existing = await getChatHistory(user, sessionId);
  const history = existing || {
    version: 1,
    sessionId,
    title: query.trim().slice(0, 100),
    createdAt: now,
    updatedAt: now,
    messages: [],
  };

  const lastUser = history.messages.at(-2);
  const lastAssistant = history.messages.at(-1);
  const duplicate = lastUser?.role === 'user'
    && lastUser.content === query
    && lastAssistant?.role === 'assistant'
    && lastAssistant.content === response.answer;

  if (!duplicate) {
    history.messages.push(
      { role: 'user', content: query, timestamp: now },
      {
        role: 'assistant',
        content: response.answer,
        citations: response.citations || [],
        timestamp: new Date().toISOString(),
      },
    );
  }

  history.updatedAt = new Date().toISOString();

  if (useInMemory) {
    memoryStore.set(getMemoryKey(user, sessionId), history);
  } else {
    await getClient().send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: getObjectKey(user, sessionId),
      Body: JSON.stringify(history),
      ContentType: 'application/json',
      ServerSideEncryption: 'AES256',
    }));
  }

  return summarizeHistory(history);
}

export async function listChatHistories(user) {
  if (useInMemory) {
    const userHash = getUserStorageKey(user);
    const histories = [];
    for (const [key, history] of memoryStore) {
      if (key.startsWith(`${userHash}/`)) {
        histories.push(summarizeHistory(history));
      }
    }
    return histories
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, MAX_HISTORY_ITEMS);
  }

  const s3 = getClient();
  const listed = await s3.send(new ListObjectsV2Command({
    Bucket: BUCKET,
    Prefix: getUserPrefix(user),
    MaxKeys: MAX_HISTORY_ITEMS,
  }));

  const histories = await Promise.all((listed.Contents || []).map(async object => {
    const sessionId = object.Key?.split('/').at(-1)?.replace(/\.json$/, '');
    if (!sessionId) return null;
    const history = await getChatHistory(user, sessionId);
    return history ? summarizeHistory(history) : null;
  }));

  return histories
    .filter(Boolean)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function deleteChatHistory(user, sessionId) {
  if (useInMemory) {
    memoryStore.delete(getMemoryKey(user, sessionId));
    return;
  }

  await getClient().send(new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: getObjectKey(user, sessionId),
  }));
}
