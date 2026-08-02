import { Router } from 'express';
import {
  generateReport,
  generatePDF,
  getReportById,
  getReportOptions,
  REPORT_TYPES
} from '../services/reportGenerator.js';
import { validateDateRange } from '../utils/validation.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// GET /api/reports/options - Describe the currently uploaded reporting data
router.get('/options', (req, res) => {
  try {
    res.json(getReportOptions());
  } catch (error) {
    console.error('Error loading report options:', error);
    res.status(500).json(createErrorResponse('Failed to load report options', 'INTERNAL_ERROR'));
  }
});

// POST /api/reports/generate - Generate a maintenance report
router.post('/generate', (req, res) => {
  try {
    const { startDate, endDate, reportType = 'weekly' } = req.body;

    // Validate date range
    const validation = validateDateRange(startDate, endDate);
    if (!validation.valid) {
      return res.status(400).json(createErrorResponse(validation.error, 'INVALID_DATE_RANGE'));
    }
    if (!REPORT_TYPES.includes(reportType)) {
      return res.status(400).json(createErrorResponse(
        `reportType must be one of: ${REPORT_TYPES.join(', ')}`,
        'INVALID_REPORT_TYPE'
      ));
    }

    const report = generateReport(startDate, endDate, reportType);
    res.json(report);
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json(createErrorResponse('Failed to generate report', 'INTERNAL_ERROR'));
  }
});

// GET /api/reports/:id/pdf - Download report as PDF
router.get('/:id/pdf', async (req, res) => {
  try {
    const report = getReportById(req.params.id);
    if (!report) {
      return res.status(404).json(createErrorResponse(`Report not found: ${req.params.id}`, 'NOT_FOUND'));
    }

    const pdfBuffer = await generatePDF(report);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=maintenance-report-${report.startDate}-to-${report.endDate}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).json(createErrorResponse('Failed to generate PDF', 'INTERNAL_ERROR'));
  }
});

export default router;
