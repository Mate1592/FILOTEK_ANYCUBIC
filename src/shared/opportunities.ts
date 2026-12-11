import type { Result } from './types';
import type { SliceSelection } from './slicing';

export const LISTING_ANGLES = ['01-frontal', '02-tres-cuartos', '03-lateral-derecha', '04-trasera', '05-lateral-izquierda', '06-superior'] as const;

export interface ResearchSource {
  label: string;
  url: string;
  observedCop: number | null;
}

export interface ResearchModel {
  name: string;
  url: string;
  author: string | null;
  license: string | null;
  permission: 'commercial' | 'conditional' | 'unknown' | 'noncommercial';
}

export interface OpportunityRecommendation {
  id: string;
  week: string;
  title: string;
  description: string;
  reason: string;
  priceCop: number | null;
  material: string | null;
  estimates: {
    seconds: number | null;
    grams: number | null;
    costCop: number | null;
    basis: string;
  };
  sources: ResearchSource[];
  models: ResearchModel[];
  thumbnailUrl: string | null;
  preparedStl?: { sha256: string } | null;
}

export interface WeeklyResearch {
  schemaVersion: 1;
  week: string;
  recommendations: Array<Omit<OpportunityRecommendation, 'week'>>;
}

export interface Opportunity extends OpportunityRecommendation {
  key: string;
  review: 'pending' | 'approved' | 'discarded';
  model: { filename: string; attribution: string | null } | null;
  laminated?: { material: string | null; estimates: OpportunityRecommendation['estimates'] } | null;
  listing: { title: string; description: string; imageCount: 0 | 6 } | null;
}

export interface OpportunitiesApi {
  list(): Promise<Result<{ folder: string; items: Opportunity[]; importWarnings: string[] }>>;
  chooseFolder(): Promise<Result<boolean>>;
  importReport(): Promise<Result<number>>;
  review(key: string, decision: 'approved' | 'discarded'): Promise<Result<Opportunity>>;
  selectModel(key: string, attribution: string | null): Promise<Result<Opportunity | null>>;
  prepareSlice(key: string): Promise<Result<SliceSelection>>;
  readModel(key: string): Promise<Result<Uint8Array>>;
  saveImages(key: string, images: Uint8Array[]): Promise<Result<Opportunity>>;
  thumbnail(key: string): Promise<Result<string | null>>;
  reveal(key: string): Promise<Result<void>>;
}
