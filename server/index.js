import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import os from 'node:os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

console.log(`[ENV] Loaded .env from: ${path.join(__dirname, '..', '.env')}`);
console.log(`[ENV] AWS_ACCESS_KEY_ID: ${process.env.AWS_ACCESS_KEY_ID ? process.env.AWS_ACCESS_KEY_ID.substring(0, 8) + '...' : 'NOT SET'}`);

import { loadAllData, loadDocumentsAsync } from './services/ingestion.js';
import { initDataService } from './services/dataService.js';
import { initDocumentAssistant, updateDocuments } from './services/documentAssistant.js';
import { initRecommendationEngine, updateDocuments as updateRecommDocs } from './services/recommendationEngine.js';
import { initQueryUnderstanding } from './services/queryUnderstanding/index.js';
import { enrichDocuments } from './services/metadataRetrieval/index.js';
import { initVectorRag } from './services/vectorRag/index.js';
import { initializeChatHistoryStore } from './services/chatHistoryStore.js';
import machinesRouter from './routes/machines.js';
import logsRouter from './routes/logs.js';
import chatRouter from './routes/chat.js';
import documentsRouter from './routes/documents.js';
import reportsRouter from './routes/reports.js';
import recommendationsRouter from './routes/recommendations.js';
import quicksightRouter from './routes/quicksight.js';
import operationsRouter from './routes/operations.js';
import authRouter from './routes/auth.js';
import { authMiddleware } from './middleware/auth.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Data directory path
const dataDir = path.join(__dirname, '..', 'data copy');

// Initialize data at startup (sync: Excel files)
console.log('Loading data files...');
const { machines, logs } = loadAllData(dataDir);
console.log(`Loaded: ${machines.length} machines, ${logs.length} logs`);

// Initialize services with loaded data
initDataService(machines, logs);
initDocumentAssistant([]);
initRecommendationEngine(machines, logs, []);
initQueryUnderstanding();

// Ensure the private, encrypted S3 chat-history store is available.
// Chat remains usable if history storage is temporarily unavailable.
initializeChatHistoryStore().catch(error => {
  console.error('[Chat History] Initialization failed:', error.message);
});

// Async: Load DOCX files in background (keyword search fallback path)
loadDocumentsAsync(dataDir).then(documents => {
  // Enrich with metadata for filtered retrieval (Phase 4)
  const enrichedDocs = enrichDocuments(documents);
  console.log(`Loaded ${enrichedDocs.length} document sections from DOCX files`);
  updateDocuments(enrichedDocs);
  updateRecommDocs(enrichedDocs);
}).catch(err => {
  console.error('Error loading DOCX files:', err.message);
});

// Async: Initialize Vector RAG pipeline (LangChain + Titan + FAISS)
// This is the PRIMARY retrieval path. Requires working Bedrock credentials for embeddings.
// If it fails, the app automatically uses the keyword search fallback above.
const docsDir = path.join(dataDir, 'Uploaded Docs');
initVectorRag(docsDir).catch(err => {
  console.error('[VectorRAG] Init error (keyword fallback active):', err.message);
});

// API Routes
// Auth routes (public — no middleware)
app.use('/api/auth', authRouter);

// Protected routes (require JWT)
app.use('/api/machines', authMiddleware, machinesRouter);
app.use('/api/logs', authMiddleware, logsRouter);
app.use('/api/chat', authMiddleware, chatRouter);
app.use('/api/documents', authMiddleware, documentsRouter);
app.use('/api/reports', authMiddleware, reportsRouter);
app.use('/api/recommendations', authMiddleware, recommendationsRouter);
app.use('/api/quicksight', authMiddleware, quicksightRouter);
app.use('/api/operations', authMiddleware, operationsRouter);

// Serve React frontend in production
if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack || err.message);
  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

app.listen(PORT, () => {
  console.log(`FactoryAssist API server running on http://localhost:${PORT}`);
});

export default app;
