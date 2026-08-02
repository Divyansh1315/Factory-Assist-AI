import { Router } from 'express';
import { getOperationsData, getMachineOperationsDetail } from '../services/operationsService.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/operations - Full operations command center data
router.get('/', (req, res) => {
  try {
    const data = getOperationsData();
    res.json(data);
  } catch (error) {
    console.error('Error fetching operations data:', error);
    res.status(500).json(createErrorResponse('Failed to fetch operations data', 'INTERNAL_ERROR'));
  }
});

// GET /api/operations/machine/:id - Detailed machine data for drawer
router.get('/machine/:id', (req, res) => {
  try {
    const data = getMachineOperationsDetail(req.params.id);
    if (!data) {
      return res.status(404).json(createErrorResponse(`Machine not found: ${req.params.id}`, 'NOT_FOUND'));
    }
    res.json(data);
  } catch (error) {
    console.error('Error fetching machine operations detail:', error);
    res.status(500).json(createErrorResponse('Failed to fetch machine detail', 'INTERNAL_ERROR'));
  }
});

export default router;
