/**
 * End-to-End RAG Test for AI Chat
 * Runs real queries through the full pipeline:
 * Query Understanding → Vector RAG (Titan+FAISS) → Rerank → Compress → Nova synthesis
 *
 * Run: node server/test-rag.js
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Trap any unhandled errors so we can see what crashes
process.on('unhandledRejection', (reason) => {
  console.error('UNHANDLED REJECTION:', reason?.message || reason);
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err?.message || err);
  process.exit(1);
});

const { loadAllData, loadDocumentsAsync } = await import('./services/ingestion.js');
const { initDataService } = await import('./services/dataService.js');
const { initDocumentAssistant, updateDocuments } = await import('./services/documentAssistant.js');
const { initRecommendationEngine, updateDocuments: updateRecommDocs } = await import('./services/recommendationEngine.js');
const { initQueryUnderstanding } = await import('./services/queryUnderstanding/index.js');
const { enrichDocuments } = await import('./services/metadataRetrieval/index.js');
const { initVectorRag, getVectorRagStatus } = await import('./services/vectorRag/index.js');
const { processQuery } = await import('./services/chatEngine.js');

const dataDir = path.join(__dirname, '..', 'data copy');
const docsDir = path.join(dataDir, 'Uploaded Docs');

console.log('=== FactoryAssist AI — End-to-End RAG Test ===\n');

// 1. Load data
console.log('[1/4] Loading data...');
const { machines, logs } = loadAllData(dataDir);
initDataService(machines, logs);
console.log(`      ${machines.length} machines, ${logs.length} logs loaded`);

// 2. Load documents (keyword fallback path)
const docs = await loadDocumentsAsync(dataDir);
const enriched = enrichDocuments(docs);
initDocumentAssistant(enriched);
initRecommendationEngine(machines, logs, enriched);
console.log(`      ${enriched.length} document sections loaded (keyword path)`);

// 3. Init query understanding + vector RAG
console.log('[2/4] Initializing Query Understanding...');
initQueryUnderstanding();

console.log('[3/4] Building Vector RAG index (Titan embeddings + FAISS)...');
await initVectorRag(docsDir);
console.log('      Vector RAG status:', JSON.stringify(getVectorRagStatus()));

// 4. Run test queries
console.log('\n[4/4] Running test queries through full RAG pipeline...\n');
console.log('='.repeat(70));

const TEST_QUERIES = [
  'What is the emergency stop procedure for CNC?',
  'How do I fix a hydraulic oil leak?',
  'What safety precautions are needed for the CNC machine?',
];

let sessionId = null;
for (const query of TEST_QUERIES) {
  console.log(`\n❓ QUERY: ${query}`);
  console.log('-'.repeat(70));
  try {
    const response = await processQuery(query, sessionId);
    sessionId = response.sessionId;
    console.log('💬 ANSWER:');
    console.log(response.answer);
    console.log('\n📎 CITATIONS:');
    if (response.citations && response.citations.length > 0) {
      response.citations.forEach(c => {
        console.log(`   - ${c.friendlyName || c.source} ${c.section ? '→ ' + c.section : ''}`);
      });
    } else {
      console.log('   (none)');
    }
  } catch (err) {
    console.log(`❌ ERROR: ${err.message}`);
  }
  console.log('='.repeat(70));
}

console.log('\n=== RAG Test Complete ===');
process.exit(0);
