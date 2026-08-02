/**
 * Bedrock Connection Test
 * Run: node server/test-bedrock.js
 * Verifies both the embedding model and the LLM model work with your credentials.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { BedrockRuntimeClient, InvokeModelCommand, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const region = process.env.AWS_REGION || 'us-east-1';
const embedModel = process.env.BEDROCK_EMBED_MODEL_ID || 'amazon.titan-embed-text-v2:0';
const llmModel = process.env.BEDROCK_MODEL_ID || 'us.anthropic.claude-opus-4-7';

console.log('=== Bedrock Connection Test ===');
console.log(`Region: ${region}`);
console.log(`Access Key: ${process.env.AWS_ACCESS_KEY_ID ? process.env.AWS_ACCESS_KEY_ID.substring(0, 8) + '...' : 'MISSING'}`);
console.log(`Session Token: ${process.env.AWS_SESSION_TOKEN ? 'present' : 'MISSING'}`);
console.log('');

const client = new BedrockRuntimeClient({
  region,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    ...(process.env.AWS_SESSION_TOKEN && { sessionToken: process.env.AWS_SESSION_TOKEN })
  }
});

// Test 1: Embedding model
async function testEmbedding() {
  console.log(`[TEST 1] Embedding model: ${embedModel}`);
  try {
    const command = new InvokeModelCommand({
      modelId: embedModel,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({ inputText: 'CNC machine emergency stop procedure' })
    });
    const response = await client.send(command);
    const body = JSON.parse(new TextDecoder().decode(response.body));
    console.log(`  ✓ SUCCESS — embedding vector length: ${body.embedding.length}`);
    return true;
  } catch (err) {
    console.log(`  ✗ FAILED — ${err.name}: ${err.message}`);
    return false;
  }
}

// Test 2: LLM model via Converse API (model-agnostic)
async function testLLM() {
  console.log(`[TEST 2] LLM model (Converse API): ${llmModel}`);
  try {
    const command = new ConverseCommand({
      modelId: llmModel,
      messages: [{ role: 'user', content: [{ text: 'Say "Bedrock is working" and nothing else.' }] }],
      inferenceConfig: { maxTokens: 50, temperature: 0.3 }
    });
    const response = await client.send(command);
    const text = response.output.message.content[0].text.trim();
    console.log(`  ✓ SUCCESS — response: "${text}"`);
    return true;
  } catch (err) {
    console.log(`  ✗ FAILED — ${err.name}: ${err.message}`);
    return false;
  }
}

const embedOk = await testEmbedding();
const llmOk = await testLLM();

console.log('');
console.log('=== RESULT ===');
console.log(`Embeddings: ${embedOk ? '✓ WORKING' : '✗ FAILED'}`);
console.log(`LLM:        ${llmOk ? '✓ WORKING' : '✗ FAILED'}`);
if (embedOk && llmOk) {
  console.log('\n🎉 Both models work! Your vector RAG pipeline is ready.');
} else {
  console.log('\n⚠️  Fix the failures above before the vector RAG will work.');
  console.log('Common issues: expired credentials, model access not enabled in Bedrock console.');
}
