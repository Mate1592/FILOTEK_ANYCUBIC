import type { Result } from './types';

export type SliceStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'canceling' | 'canceled' | 'interrupted';
export type SliceStage = 'connect' | 'inspect' | 'slice' | 'preview';
export type SliceArtifactKind = 'stl' | 'gcode' | 'sliced_3mf' | 'preview_png';

export function isSliceProfileError(error: string | null | undefined): boolean {
  return /(?:process|filament|preset).{0,70}(?:not compatible|incompatible)|(?:not compatible|incompatible).{0,70}(?:process|filament|preset)/i.test(error ?? '');
}

export interface SliceSelection {
  projectId: string;
  name: string;
}

export interface SliceRequest {
  projectId: string;
  printerPreset: string;
  processPreset: string;
  filamentPreset: string;
  rollId: string | null;
}

export interface SliceConnection {
  executable: string;
  version: string | null;
  printers: string[];
}

export interface SliceProfiles {
  processes: string[];
  filaments: string[];
}

export interface SliceRetry {
  selection: SliceSelection;
  connection: SliceConnection;
  profiles: SliceProfiles;
  request: SliceRequest;
}

export interface SliceJob {
  schemaVersion: 1;
  jobId: string;
  projectId: string;
  opportunityId: string | null;
  kind: 'slice';
  name: string;
  createdAt: string;
  updatedAt: string;
  status: SliceStatus;
  stage: SliceStage | null;
  request: SliceRequest;
  artifacts: Array<{ kind: SliceArtifactKind; path: string }>;
  cad: {
    dimensionsMm: { x: number; y: number; z: number } | null;
    parameters: null;
  };
  printer: { model: string | null; nozzleMm: number | null };
  slicing: {
    printerPreset: string;
    processPreset: string;
    filamentPreset: string;
    material: string | null;
    effectiveSettings: Record<string, string>;
  } | null;
  estimates: {
    source: 'gcode';
    timeSeconds: number;
    totalGrams: number;
    cost: {
      currency: 'COP';
      total: number;
      material: number;
      energy: number;
      costPerGram: number;
      electricityRatePerKwh: number;
      printerWattage: number;
    } | null;
  } | null;
  warnings: string[];
  validation: Array<{ check: 'mesh_closed' | 'bed_fit' | 'physical_print'; result: 'passed' | 'failed' | 'not_run' }>;
  software: { anycubicSlicerMcp: string | null; anycubicSlicerNext: string | null; fusion: null };
  failureCode?: 'profile_compatibility';
  error: string | null;
}

export interface SlicingApi {
  connection(): Promise<Result<SliceConnection>>;
  chooseExecutable(): Promise<Result<boolean>>;
  chooseModel(): Promise<Result<SliceSelection | null>>;
  profiles(printer: string): Promise<Result<SliceProfiles>>;
  retryWithBaseProfile(jobId: string): Promise<Result<SliceRetry>>;
  start(request: SliceRequest): Promise<Result<string>>;
  list(): Promise<Result<SliceJob[]>>;
  cancel(jobId: string): Promise<Result<void>>;
  preview(jobId: string): Promise<Result<string | null>>;
  reveal(jobId: string): Promise<Result<void>>;
}
