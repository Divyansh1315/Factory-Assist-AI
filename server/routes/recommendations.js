import { Router } from 'express';
import { getRankedMachines } from '../services/recommendationEngine.js';
import { getEnhancedRecommendations } from '../services/predictiveIntelligence.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/recommendations - Get risk-ranked machines with recommendations
router.get('/', (req, res) => {
  try {
    const recommendations = getRankedMachines();
    res.json(recommendations);
  } catch (error) {
    console.error('Error computing recommendations:', error);
    res.status(500).json(createErrorResponse('Failed to compute recommendations', 'INTERNAL_ERROR'));
  }
});

// GET /api/recommendations/enhanced - Get AI-enhanced predictive maintenance data
router.get('/enhanced', (req, res) => {
  try {
    const data = getEnhancedRecommendations();
    res.json(data);
  } catch (error) {
    console.error('Error computing enhanced recommendations:', error);
    res.status(500).json(createErrorResponse('Failed to compute enhanced recommendations', 'INTERNAL_ERROR'));
  }
});

export default router;
