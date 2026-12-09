import mongoose, { Document, Schema } from 'mongoose';

export const REPORT_DATASETS = [
  'User Growth & Retention',
  'Completed Skill Exchanges',
  'Credit Circulation & Escrow',
  'Moderation & Safety Compliance',
] as const;
export type ReportDataset = (typeof REPORT_DATASETS)[number];

export const REPORT_FORMATS = ['CSV', 'JSON'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export interface IReportExport extends Document {
  reportName: string;
  datasetType: ReportDataset;
  startDate: Date;
  endDate: Date;
  format: ReportFormat;
  generatedBy: mongoose.Types.ObjectId;
  fileSize: string;
  recordCount: number;
  content: string;
  createdAt: Date;
}

const ReportExportSchema = new Schema<IReportExport>(
  {
    reportName: { type: String, required: true, trim: true, maxlength: 120 },
    datasetType: { type: String, enum: REPORT_DATASETS, required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    format: { type: String, enum: REPORT_FORMATS, required: true },
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileSize: { type: String, required: true },
    recordCount: { type: Number, required: true, min: 0 },
    content: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ReportExportSchema.index({ createdAt: -1 });

export const ReportExport = mongoose.model<IReportExport>('ReportExport', ReportExportSchema);
