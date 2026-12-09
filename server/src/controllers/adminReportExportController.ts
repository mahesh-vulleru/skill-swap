import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import { isInMemoryMode } from '../config/db';
import { CreditTransaction } from '../models/CreditTransaction';
import {
  REPORT_DATASETS,
  REPORT_FORMATS,
  ReportDataset,
  ReportExport,
  ReportFormat,
} from '../models/ReportExport';
import { Report } from '../models/Report';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

const MAX_RECORDS = 5000;
const MAX_CONTENT_BYTES = 5 * 1024 * 1024;

interface ExportRow {
  [key: string]: string | number | boolean | null;
}

const escapeCsvCell = (value: ExportRow[string]): string => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const serializeReportCsv = (rows: ExportRow[]): string => {
  if (rows.length === 0) return '';
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  return [
    headers.join(','),
    ...rows.map((row) => headers.map((header) => escapeCsvCell(row[header])).join(',')),
  ].join('\r\n');
};

const serializeReport = (
  rows: ExportRow[],
  format: ReportFormat,
  metadata: {
    reportName: string;
    datasetType: ReportDataset;
    startDate: string;
    endDate: string;
  }
) =>
  format === 'CSV'
    ? serializeReportCsv(rows)
    : JSON.stringify(
        {
          ...metadata,
          generatedAt: new Date().toISOString(),
          recordCount: rows.length,
          records: rows,
        },
        null,
        2
      );

const parseExportRequest = (body: unknown):
  | {
      ok: true;
      value: {
        reportName: string;
        datasetType: ReportDataset;
        format: ReportFormat;
        startDate: Date;
        endDate: Date;
      };
    }
  | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid request payload.' };
  }

  const input = body as Record<string, unknown>;
  const reportName =
    typeof input.reportName === 'string' ? input.reportName.trim() : '';
  if (reportName.length < 2 || reportName.length > 120) {
    return { ok: false, message: 'Report name must contain 2 to 120 characters.' };
  }
  if (
    typeof input.datasetType !== 'string' ||
    !REPORT_DATASETS.includes(input.datasetType as ReportDataset)
  ) {
    return {
      ok: false,
      message: `Invalid datasetType. Must be one of: ${REPORT_DATASETS.join(', ')}.`,
    };
  }
  if (
    typeof input.format !== 'string' ||
    !REPORT_FORMATS.includes(input.format as ReportFormat)
  ) {
    return { ok: false, message: 'Format must be CSV or JSON.' };
  }

  const startDate = new Date(String(input.startDate || ''));
  const endDate = new Date(String(input.endDate || ''));
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    startDate > endDate
  ) {
    return { ok: false, message: 'Start date must be valid and not after end date.' };
  }
  const maxRangeMs = 366 * 24 * 60 * 60 * 1000;
  if (endDate.getTime() - startDate.getTime() > maxRangeMs) {
    return { ok: false, message: 'Report date range cannot exceed 366 days.' };
  }

  return {
    ok: true,
    value: {
      reportName,
      datasetType: input.datasetType as ReportDataset,
      format: input.format as ReportFormat,
      startDate,
      endDate,
    },
  };
};

const buildRows = async (
  datasetType: ReportDataset,
  startDate: Date,
  endDate: Date
): Promise<ExportRow[]> => {
  const filter = { createdAt: { $gte: startDate, $lte: endDate } };

  if (datasetType === 'User Growth & Retention') {
    const users = await User.find(filter)
      .select('name email role status credits rating sessionsCompleted createdAt')
      .sort({ createdAt: 1 })
      .limit(MAX_RECORDS)
      .lean();
    return users.map((user) => ({
      userId: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      credits: user.credits,
      rating: user.rating,
      sessionsCompleted: user.sessionsCompleted,
      createdAt: user.createdAt.toISOString(),
    }));
  }

  if (datasetType === 'Completed Skill Exchanges') {
    const sessions = await Session.find({
      status: 'completed',
      updatedAt: { $gte: startDate, $lte: endDate },
    })
      .populate('mentor', 'name email')
      .populate('learner', 'name email')
      .sort({ createdAt: 1 })
      .limit(MAX_RECORDS)
      .lean();
    return sessions.map((session: any) => ({
      sessionId: String(session._id),
      exchangeId: session.exchangeId ? String(session.exchangeId) : '',
      skill: session.skill,
      topic: session.topic,
      mentorName: session.mentor?.name || '',
      mentorEmail: session.mentor?.email || '',
      learnerName: session.learner?.name || '',
      learnerEmail: session.learner?.email || '',
      durationMinutes: session.durationMinutes,
      mode: session.mode,
      completedAt: session.updatedAt?.toISOString() || session.createdAt.toISOString(),
    }));
  }

  if (datasetType === 'Credit Circulation & Escrow') {
    const transactions = await CreditTransaction.find(filter)
      .populate('user', 'name email role')
      .sort({ createdAt: 1 })
      .limit(MAX_RECORDS)
      .lean();
    return transactions.map((tx: any) => ({
      transactionId: String(tx._id),
      userId: String(tx.user?._id || tx.user || ''),
      userName: tx.user?.name || '',
      userEmail: tx.user?.email || '',
      userRole: tx.user?.role || '',
      amount: tx.amount,
      type: tx.type,
      description: tx.description,
      referenceId: tx.referenceId || '',
      createdAt: tx.createdAt.toISOString(),
    }));
  }

  const reports = await Report.find(filter)
    .populate('reporter', 'name email')
    .populate('reportedUser', 'name email')
    .populate('reviewedBy', 'name email')
    .sort({ createdAt: 1 })
    .limit(MAX_RECORDS)
    .lean();
  return reports.map((report: any) => ({
    reportId: String(report._id),
    targetType: report.targetType,
    targetId: String(report.targetId),
    reporterName: report.reporter?.name || '',
    reporterEmail: report.reporter?.email || '',
    reportedUserName: report.reportedUser?.name || '',
    reportedUserEmail: report.reportedUser?.email || '',
    reason: report.reason,
    details: report.details,
    status: report.status,
    resolutionNotes: report.resolutionNotes,
    reviewedByName: report.reviewedBy?.name || '',
    reviewedByEmail: report.reviewedBy?.email || '',
    createdAt: report.createdAt.toISOString(),
    resolvedAt: report.resolvedAt?.toISOString() || '',
  }));
};

export const createAdminReportExport = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (isInMemoryMode()) {
      res.status(503).json({
        success: false,
        message: 'Report exports require a connected database.',
      });
      return;
    }

    const parsed = parseExportRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }

    const { reportName, datasetType, format, startDate, endDate } = parsed.value;
    const rows = await buildRows(datasetType, startDate, endDate);
    const content = serializeReport(rows, format, {
      reportName,
      datasetType,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
    if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) {
      res.status(413).json({
        success: false,
        message: 'Export exceeds the 5 MB limit. Narrow the date range.',
      });
      return;
    }

    const exportRecord = await ReportExport.create({
      reportName,
      datasetType,
      startDate,
      endDate,
      format,
      generatedBy: req.user?._id,
      fileSize: `${Math.max(1, Math.round(Buffer.byteLength(content, 'utf8') / 1024))} KB`,
      recordCount: rows.length,
      content,
    });

    await recordAuditEvent({
      action: 'REPORT_EXPORT_GENERATED',
      category: 'system',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'ReportExport',
      targetId: exportRecord._id.toString(),
      targetLabel: reportName,
      status: 'SUCCESS',
      details: { datasetType, format, startDate, endDate, recordCount: rows.length },
      ipAddress: extractRequestIp(req),
    });

    res.status(201).json({
      success: true,
      export: {
        id: exportRecord._id.toString(),
        reportName,
        datasetType,
        dateRange: `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`,
        format,
        generatedBy: req.user?.email || 'admin',
        fileSize: exportRecord.fileSize,
        recordCount: rows.length,
        status: 'Ready',
      },
      content,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error generating report export.',
    });
  }
};

export const listAdminReportExports = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (isInMemoryMode()) {
      res.status(503).json({
        success: false,
        message: 'Report exports require a connected database.',
      });
      return;
    }

    const exports = await ReportExport.find({ generatedBy: req.user?._id })
      .populate('generatedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-content')
      .lean();

    res.status(200).json({
      success: true,
      exports: exports.map((item: any) => ({
        id: String(item._id),
        reportName: item.reportName,
        datasetType: item.datasetType,
        dateRange: `${item.startDate.toISOString().slice(0, 10)} to ${item.endDate.toISOString().slice(0, 10)}`,
        format: item.format,
        generatedBy: item.generatedBy?.email || req.user?.email || 'admin',
        fileSize: item.fileSize,
        recordCount: item.recordCount,
        status: 'Ready',
      })),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching report exports.',
    });
  }
};

export const downloadAdminReportExport = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const exportId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(exportId)) {
      res.status(400).json({ success: false, message: 'Invalid export ID.' });
      return;
    }
    const exportRecord = await ReportExport.findOne({
      _id: exportId,
      generatedBy: req.user?._id,
    }).select('reportName format content');
    if (!exportRecord) {
      res.status(404).json({ success: false, message: 'Report export not found.' });
      return;
    }

    res.setHeader(
      'Content-Type',
      exportRecord.format === 'CSV'
        ? 'text/csv; charset=utf-8'
        : 'application/json; charset=utf-8'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exportRecord.reportName.replace(/[^a-z0-9_-]+/gi, '-')}.${exportRecord.format.toLowerCase()}"`
    );
    res.status(200).send(exportRecord.content);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error downloading report export.',
    });
  }
};
