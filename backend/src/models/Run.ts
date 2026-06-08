import mongoose, { Schema, Document } from 'mongoose';

export interface IRun extends Document {
  issueUrl: string;
  status: string; // 'Pending', 'Issue Analysis', 'Repository Setup', 'Codebase Understanding', 'Code Search', 'Planning', 'Implementation', 'Validation', 'PR Generation', 'Complete', 'Failed'
  logs: string[];
  diff?: string;
  prTitle?: string;
  prBody?: string;
  targetFilePath?: string;
  newFileContent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RunSchema: Schema = new Schema(
  {
    issueUrl: { type: String, required: true },
    status: { type: String, required: true, default: 'Pending' },
    logs: { type: [String], default: [] },
    diff: { type: String },
    prTitle: { type: String },
    prBody: { type: String },
    targetFilePath: { type: String },
    newFileContent: { type: String },
  },
  { timestamps: true }
);

export const Run = mongoose.model<IRun>('Run', RunSchema);
