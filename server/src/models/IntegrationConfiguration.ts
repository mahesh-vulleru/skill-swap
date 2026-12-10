import mongoose, { Document, Schema } from 'mongoose';

export type IntegrationEnvironment = 'Production' | 'Sandbox';
export type IntegrationStatus = 'Connected' | 'Disconnected' | 'Error';

export interface IIntegrationConfiguration extends Document {
  key: string;
  name: string;
  description: string;
  endpoint: string;
  environment: IntegrationEnvironment;
  status: IntegrationStatus;
  credentialCiphertext?: string;
  credentialIv?: string;
  credentialTag?: string;
  lastHealthCheck?: Date;
  lastSync?: Date;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const integrationConfigurationSchema = new Schema<IIntegrationConfiguration>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    endpoint: { type: String, required: true, trim: true },
    environment: { type: String, enum: ['Production', 'Sandbox'], default: 'Production' },
    status: { type: String, enum: ['Connected', 'Disconnected', 'Error'], default: 'Disconnected' },
    credentialCiphertext: { type: String, select: false },
    credentialIv: { type: String, select: false },
    credentialTag: { type: String, select: false },
    lastHealthCheck: Date,
    lastSync: Date,
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const IntegrationConfiguration = mongoose.model<IIntegrationConfiguration>(
  'IntegrationConfiguration',
  integrationConfigurationSchema
);
