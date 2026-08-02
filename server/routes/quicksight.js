import { Router } from 'express';
import { generateEmbedUrl, generateQSearchEmbedUrl, isQuickSightConfigured, isQSearchConfigured, QUICKSIGHT_CONFIG } from '../services/quicksightClient.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/quicksight/embed-url - Get QuickSight dashboard embed URL
router.get('/embed-url', async (req, res) => {
  try {
    if (!isQuickSightConfigured()) {
      return res.json({
        configured: false,
        message: 'QuickSight is not configured. Set QUICKSIGHT_ACCOUNT_ID and QUICKSIGHT_DASHBOARD_ID environment variables.'
      });
    }

    const embedUrl = await generateEmbedUrl();
    res.json({ configured: true, embedUrl });
  } catch (error) {
    console.error('Error generating QuickSight embed URL:', error);
    res.status(500).json(createErrorResponse(
      'Failed to generate QuickSight embed URL',
      'QUICKSIGHT_ERROR',
      { message: error.message }
    ));
  }
});

// GET /api/quicksight/q-embed-url - Get QuickSight Q search bar embed URL (chat agent)
router.get('/q-embed-url', async (req, res) => {
  try {
    if (!isQSearchConfigured()) {
      return res.json({
        configured: false,
        message: 'QuickSight Q is not configured. Set QUICKSIGHT_TOPIC_ID environment variable.'
      });
    }

    const embedUrl = await generateQSearchEmbedUrl();
    res.json({ configured: true, embedUrl });
  } catch (error) {
    console.error('Error generating QuickSight Q embed URL:', error);
    res.status(500).json(createErrorResponse(
      'Failed to generate QuickSight Q embed URL',
      'QUICKSIGHT_ERROR',
      { message: error.message }
    ));
  }
});

// GET /api/quicksight/status - Check QuickSight configuration status
router.get('/status', (req, res) => {
  res.json({
    configured: isQuickSightConfigured(),
    qConfigured: isQSearchConfigured(),
    region: QUICKSIGHT_CONFIG.region,
    dashboardId: QUICKSIGHT_CONFIG.dashboardId ? '***configured***' : 'not set',
    topicId: QUICKSIGHT_CONFIG.topicId ? '***configured***' : 'not set',
    accountId: QUICKSIGHT_CONFIG.accountId ? '***configured***' : 'not set'
  });
});

export default router;
