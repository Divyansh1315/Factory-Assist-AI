import { Router } from 'express';
import { getMaintenanceLogs } from '../services/dataService.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/logs - Get all logs with optional filters
// Query params: machineId, startDate, endDate
router.get('/', (req, res) => {
  try {
    const { machineId, startDate, endDate } = req.query;
    const filters = {};

    if (machineId) filters.machineId = machineId;
    if (startDate) filters.startDate = startDate;
    if (endDate) filters.endDate = endDate;

    const logs = getMaintenanceLogs(filters);
    res.json(logs);
  } catch (error) {
    console.error('Error fetching logs:', error);
    res.status(500).json(createErrorResponse('Failed to fetch logs', 'INTERNAL_ERROR'));
  }
});

export default router;
