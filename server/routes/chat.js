import { Router } from 'express';
import { validate as isUuid, v4 as uuidv4 } from 'uuid';
import { clearSession, hydrateSession, processQuery } from '../services/chatEngine.js';
import {
  deleteChatHistory,
  getChatHistory,
  getUserStorageKey,
  listChatHistories,
  saveChatExchange,
} from '../services/chatHistoryStore.js';
import { validateQuery } from '../utils/validation.js';
import { createErrorResponse } from '../models.js';

const router = Router();

function validateSessionId(sessionId) {
  return typeof sessionId === 'string' && isUuid(sessionId);
}

function getInternalSessionId(user, sessionId) {
  return `${getUserStorageKey(user)}:${sessionId}`;
}

// GET /api/chat/history - List the authenticated user's stored conversations
router.get('/history', async (req, res) => {
  try {
    const histories = await listChatHistories(req.user);
    res.json({ histories });
  } catch (error) {
    console.error('Error listing chat history:', error.message);
    res.status(503).json(createErrorResponse('Chat history is temporarily unavailable', 'HISTORY_UNAVAILABLE'));
  }
});

// GET /api/chat/history/:sessionId - Load one owned conversation
router.get('/history/:sessionId', async (req, res) => {
  if (!validateSessionId(req.params.sessionId)) {
    return res.status(400).json(createErrorResponse('Invalid session ID', 'VALIDATION_ERROR'));
  }

  try {
    const history = await getChatHistory(req.user, req.params.sessionId);
    if (!history) {
      return res.status(404).json(createErrorResponse('Chat history not found', 'NOT_FOUND'));
    }
    res.json(history);
  } catch (error) {
    console.error('Error loading chat history:', error.message);
    res.status(503).json(createErrorResponse('Chat history is temporarily unavailable', 'HISTORY_UNAVAILABLE'));
  }
});

// DELETE /api/chat/history/:sessionId - Delete one owned conversation
router.delete('/history/:sessionId', async (req, res) => {
  if (!validateSessionId(req.params.sessionId)) {
    return res.status(400).json(createErrorResponse('Invalid session ID', 'VALIDATION_ERROR'));
  }

  try {
    await deleteChatHistory(req.user, req.params.sessionId);
    clearSession(getInternalSessionId(req.user, req.params.sessionId));
    res.json({ success: true, message: 'Chat history deleted' });
  } catch (error) {
    console.error('Error deleting chat history:', error.message);
    res.status(503).json(createErrorResponse('Failed to delete chat history', 'HISTORY_UNAVAILABLE'));
  }
});

// POST /api/chat - Submit a chat query and persist the exchange
router.post('/', async (req, res) => {
  try {
    const { query, sessionId } = req.body;

    const validation = validateQuery(query);
    if (!validation.valid) {
      return res.status(400).json(createErrorResponse(validation.error, 'VALIDATION_ERROR'));
    }
    if (sessionId && !validateSessionId(sessionId)) {
      return res.status(400).json(createErrorResponse('Invalid session ID', 'VALIDATION_ERROR'));
    }

    const externalSessionId = sessionId || uuidv4();
    const internalSessionId = getInternalSessionId(req.user, externalSessionId);

    if (sessionId) {
      try {
        const storedHistory = await getChatHistory(req.user, externalSessionId);
        if (storedHistory) hydrateSession(internalSessionId, storedHistory.messages);
      } catch (error) {
        console.error('Unable to hydrate stored chat context:', error.message);
      }
    }

    const engineResponse = await processQuery(query, internalSessionId);
    const response = {
      ...engineResponse,
      sessionId: externalSessionId,
    };

    try {
      const history = await saveChatExchange(req.user, externalSessionId, query, response);
      res.json({ ...response, historySaved: true, history });
    } catch (error) {
      console.error('Unable to save chat history:', error.message);
      res.json({ ...response, historySaved: false });
    }
  } catch (error) {
    console.error('Error processing chat query:', error);
    res.status(500).json(createErrorResponse('Failed to process query', 'INTERNAL_ERROR'));
  }
});

// DELETE /api/chat/:sessionId - Clear only the in-memory context
router.delete('/:sessionId', (req, res) => {
  if (!validateSessionId(req.params.sessionId)) {
    return res.status(400).json(createErrorResponse('Invalid session ID', 'VALIDATION_ERROR'));
  }

  try {
    clearSession(getInternalSessionId(req.user, req.params.sessionId));
    res.json({ success: true, message: 'Active session cleared' });
  } catch (error) {
    console.error('Error clearing chat session:', error);
    res.status(500).json(createErrorResponse('Failed to clear session', 'INTERNAL_ERROR'));
  }
});

export default router;
