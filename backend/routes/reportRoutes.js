const express = require('express');
const { requireAuth, resolveAccessiblePatient } = require('../middleware/auth');
const { generateReportData, buildReportPdfBuffer } = require('../services/reportService');

const router = express.Router();

router.get('/daily', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewReports', true);
    const report = await generateReportData(patientId, 'daily');
    return res.json(report);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to generate daily report.' });
  }
});

router.get('/weekly', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewReports', true);
    const report = await generateReportData(patientId, 'weekly');
    return res.json(report);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to generate weekly report.' });
  }
});

router.get('/monthly', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewReports', true);
    const report = await generateReportData(patientId, 'monthly');
    return res.json(report);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to generate monthly report.' });
  }
});

router.get('/export/pdf', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewReports', true);
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'weekly';

    const report = await generateReportData(patientId, period);
    const pdfBuffer = await buildReportPdfBuffer(report);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="DiaCare-${period}-report-${report.endDate}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to export PDF report.' });
  }
});

module.exports = router;
