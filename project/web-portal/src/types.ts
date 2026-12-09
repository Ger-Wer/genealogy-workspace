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

export interface ResearchNoteItem {
  id: string;
  category: 'source' | 'report' | 'question' | 'context';
  title: string;
  ref?: string;
  body: string;
}

export interface VitalPoint {
  dateText: string;
  sortYear: number | null;
  placeId: string | null;
  placeName: string;
  mediaId?: string | null;
}

export interface PersonVital {
  birth: VitalPoint | null;
  death: VitalPoint | null;
}

export interface LifeEvent {
  id: string;
  type: string;
  title: string;
  dateText: string;
  sortYear: number | null;
  placeId: string | null;
  placeName: string;
  partnerId?: string | null;
  mediaIds: string[];
  sourceRef?: string;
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
  givenName: string;
  patronymic: string;
  surname: string;
  maidenSurname: string;
  alternateNames: string[];
  latName: string;
  sex: 'M' | 'F';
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
  estates: string[];
  badges: string[];
  portraitUrl: string | null;
  shortBio: string;
  vital: PersonVital;
  events: LifeEvent[];
  researchNotes: ResearchNoteItem[];
  mediaIds: string[];
  sourceIds: string[];
  bio: PersonBio;
  fatherId: string | null;
  motherId: string | null;
  spouseIds: string[];
  childrenIds: string[];
}

export interface TreeUnion {
  id: string;
  partner1Id: string | null;
  partner2Id: string | null;
  childIds: string[];
  title: string;
  isConfirmed: boolean;
  marriageEvent?: {
    dateText: string;
    placeName: string;
  } | null;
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

export type PlaceKind = 'life' | 'ww2' | 'archive';
export type MapPointKind = 'ancestral' | 'archive' | 'ww2';

export interface PlaceOccurrence {
  personId: string;
  personName: string;
  eventTitle: string;
  eventType: string;
  dateText: string;
  sortYear: number | null;
  mediaId?: string | null;
}

export interface ArchivePlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  jurisdiction: string;
  branch: BranchId | 'both';
  kind: PlaceKind;
  description: string;
  occurrences: PlaceOccurrence[];
  persons: { id: string; fullName: string }[];
  mediaCount: number;
}

export interface MapPoint {
  id?: string;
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
  kind?: PlaceKind | MapPointKind;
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
    lifePlaces?: number;
  };
  persons: Person[];
  unions: TreeUnion[];
  places: ArchivePlace[];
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
