export type BranchId =
  | 'mikhailichenko'
  | 'volkova_bovda'
  | 'pavlenko_maziy'
  | 'groza_yanovsky'
  | 'kholod'
  | 'dna';

export interface PersonBio {
  summary: string;
  lifeAndStatus: string;
  sources: string;
  openQuestions: string;
}

export interface PersonEvent {
  type: string;
  date: string;
  place: string;
  mediaId?: string;
}

export interface Person {
  id: string;
  fullName: string;
  latName: string;
  gender: 'M' | 'F';
  birthDate: string;
  deathDate: string;
  birthYear: number | null;
  deathYear: number | null;
  place: string;
  birthPlace?: string;
  deathPlace?: string;
  coords: [number, number] | null;
  layer: 1 | 2 | 3;
  branch: BranchId;
  line: 'vadym' | 'tetiana' | 'both';
  isCandidateBridge: boolean;
  mergedIds: string[];
  isLiving: boolean;
  badges: string[];
  portraitUrl: string | null;
  events: PersonEvent[];
  mediaIds: string[];
  sourceIds: string[];
  bio: PersonBio;
  fatherId: string | null;
  motherId: string | null;
  spouseIds: string[];
  childrenIds: string[];
}

export interface MediaHighlight {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  personId: string;
  label: string;
  role: string;
  quote: string;
}

export interface MediaAnnotation {
  archiveRef: string;
  date: string;
  docType: string;
  transcription: string;
  highlights: MediaHighlight[];
}

export interface MediaItem {
  id: string;
  folder: string;
  filename: string;
  url: string;
  type: 'pdf' | 'image';
  title: string;
  archiveRef: string;
  year: string;
  size: number;
  personIds: string[];
  annotation?: MediaAnnotation;
}

export type MapPointKind = 'ancestral' | 'archive' | 'ww2';

export interface MapPoint {
  name: string;
  lat: number;
  lon: number;
  jurisdiction: string;
  branch: BranchId | 'both';
  kind?: MapPointKind;
  description: string;
  persons: { id: string; fullName: string }[];
}

export interface MigrationVector {
  from: [number, number];
  to: [number, number];
  label: string;
  color: string;
  kind?: MapPointKind;
}

export interface ArchiveRequest {
  reqId: string;
  case: string;
  archive: string;
  targetPersons: string;
  purpose: string;
  sentDate: string;
  status: string;
  nextCheckDate: string;
  lastReplySummary: string;
  actionNeeded: string;
}

export interface NegativeProof {
  code: string;
  title: string;
  result: string;
}

export interface FamilyData {
  generatedAt: string;
  stats: {
    generations: number;
    totalPersons: number;
    totalScans: number;
    activeRequests: number;
    mapPoints: number;
  };
  persons: Person[];
  media: MediaItem[];
  mapPoints: MapPoint[];
  migrations: MigrationVector[];
  dna: {
    profiles: Array<{
      owner: string;
      kit: string;
      gedcom: string;
      hypothesis?: string;
      matches: Array<{
        name: string;
        kit?: string;
        treeId?: string;
        chr?: number;
        startMb?: number;
        endMb?: number;
        chrLenMb?: number;
        cm: number;
        snps?: number;
        segments?: number | null;
        mrca?: string;
        branches?: string[];
        note?: string;
      }>;
    }>;
  };
  archiveRequests: ArchiveRequest[];
  negativeProofs: NegativeProof[];
}
