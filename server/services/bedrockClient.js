import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

// Configuration — model-agnostic via the Converse API
const BEDROCK_CONFIG = {
  region: process.env.AWS_REGION || 'us-east-1',
  modelId: process.env.BEDROCK_MODEL_ID || 'amazon.nova-lite-v1:0',
  maxTokens: parseInt(process.env.BEDROCK_MAX_TOKENS || '2048', 10),
};

let client = null;

/**
 * Initialize Bedrock client
 * Uses credentials from environment variables loaded by dotenv
 */
function getClient() {
  // Always create fresh client to use latest credentials (handles token refresh)
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = process.env.AWS_SESSION_TOKEN;

  if (!accessKeyId || !secretAccessKey) {
    throw new Error('AWS credentials not found in environment variables');
  }

  client = new BedrockRuntimeClient({
    region: BEDROCK_CONFIG.region,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(sessionToken && { sessionToken })
    }
  });

  return client;
}

/**
 * Invoke Bedrock model via the unified Converse API.
 * Works with Amazon Nova, Titan, Anthropic Claude, Meta Llama, etc.
 * without changing request/response format per model.
 *
 * @param {string} systemPrompt - System instructions
 * @param {string} userMessage - User query
 * @param {Array} conversationHistory - Previous exchanges for context
 * @returns {Promise<string>} Model response text
 */
export async function invokeModel(systemPrompt, userMessage, conversationHistory = []) {
  const bedrock = getClient();

  // Build Converse-format messages with conversation history
  const messages = [];
  const recentHistory = conversationHistory.slice(-10);
  for (const exchange of recentHistory) {
    messages.push({ role: 'user', content: [{ text: exchange.query }] });
    messages.push({ role: 'assistant', content: [{ text: exchange.answer }] });
  }

  // Current user message
  messages.push({ role: 'user', content: [{ text: userMessage }] });

  const command = new ConverseCommand({
    modelId: BEDROCK_CONFIG.modelId,
    system: systemPrompt ? [{ text: systemPrompt }] : undefined,
    messages,
    inferenceConfig: {
      maxTokens: BEDROCK_CONFIG.maxTokens,
      temperature: 0.3
    }
  });

  const response = await bedrock.send(command);

  // Converse API response structure
  return response.output.message.content[0].text;
}

export { BEDROCK_CONFIG };
