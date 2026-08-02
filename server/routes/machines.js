import { Router } from 'express';
import { getMachines, getMachineById, getRecentLogs, computeKPIs } from '../services/dataService.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/machines - List all machines
router.get('/', (req, res) => {
  try {
    const machines = getMachines();
    res.json(machines);
  } catch (error) {
    console.error('Error fetching machines:', error);
    res.status(500).json(createErrorResponse('Failed to fetch machines', 'INTERNAL_ERROR'));
  }
});

// GET /api/machines/kpis - Get computed KPI values
router.get('/kpis', (req, res) => {
  try {
    const kpis = computeKPIs();
    res.json(kpis);
  } catch (error) {
    console.error('Error computing KPIs:', error);
    res.status(500).json(createErrorResponse('Failed to compute KPIs', 'INTERNAL_ERROR'));
  }
});

// GET /api/machines/:id - Get machine details
router.get('/:id', (req, res) => {
  try {
    const machine = getMachineById(req.params.id);
    if (!machine) {
      return res.status(404).json(createErrorResponse(`Machine not found: ${req.params.id}`, 'NOT_FOUND'));
    }
    res.json(machine);
  } catch (error) {
    console.error('Error fetching machine:', error);
    res.status(500).json(createErrorResponse('Failed to fetch machine', 'INTERNAL_ERROR'));
  }
});

// GET /api/machines/:id/logs - Get maintenance logs for a machine
router.get('/:id/logs', (req, res) => {
  try {
    const machine = getMachineById(req.params.id);
    if (!machine) {
      return res.status(404).json(createErrorResponse(`Machine not found: ${req.params.id}`, 'NOT_FOUND'));
    }

    const logs = getRecentLogs(req.params.id);
    res.json(logs);
  } catch (error) {
    console.error('Error fetching machine logs:', error);
    res.status(500).json(createErrorResponse('Failed to fetch machine logs', 'INTERNAL_ERROR'));
  }
});

export default router;
