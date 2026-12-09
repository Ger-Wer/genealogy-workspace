import type { Person } from '../types';

const PATRONYMIC_RE =
  /(?:ович|евич|ич|овичъ|евичъ|ичъ|овъ|евъ|овна|евна|ична|инична|инишна|савельева|емельянова)$/i;
const KNOWN_SURNAMES = new Set([
  'бовда',
  'бобда',
  'бовдина',
  'волков',
  'волкова',
  'гроза',
  'холод',
  'мазий',
  'павленко',
  'яновский',
  'яновская',
  'сильченко',
  'михайличенко',
  'кобыляцкая',
  'кобыляцкий',
  'медведева',
  'прищепа',
  'коныч',
  'титенко',
  'новик',
  'черникова',
  'островская',
  'таборидзе',
  'маглакелидзе',
]);

const ISO_DATE_RE = /\b(1[6-9]\d{2}|20\d{2})-(\d{2})-(\d{2})\b/g;

export function formatRuDate(value: string): string {
  if (!value) return '';
  return value.replace(ISO_DATE_RE, '$3.$2.$1');
}

function parseNameParts(fullName: string): {
  given: string;
  patronymic: string;
  surname: string;
} {
  const cleaned = fullName
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = cleaned
    .split(' ')
    .map((t) => (t.includes('/') ? t.split('/')[0] : t))
    .filter(Boolean);

  if (tokens.length === 0) {
    return { given: fullName, patronymic: '', surname: '' };
  }
  if (tokens.length === 1) {
    return { given: tokens[0], patronymic: '', surname: '' };
  }
  if (tokens.length >= 3) {
    if (PATRONYMIC_RE.test(tokens[1])) {
      return { given: tokens[0], patronymic: tokens[1], surname: tokens[2] };
    }
    return { given: tokens[1], patronymic: tokens[2], surname: tokens[0] };
  }
  if (KNOWN_SURNAMES.has(tokens[0].toLowerCase())) {
    return { given: tokens[1], patronymic: '', surname: tokens[0] };
  }
  return { given: tokens[0], patronymic: '', surname: tokens[1] };
}

export function getCardNameParts(p: Person): { primary: string; secondary: string } {
  const given = p.givenName || parseNameParts(p.fullName).given;
  const patronymic = p.patronymic ?? '';
  const surname = p.surname || parseNameParts(p.fullName).surname;
  const withPatr = patronymic ? `${given} ${patronymic}` : given;
  const primary = patronymic && withPatr.length <= 15 ? withPatr : given;
  return { primary, secondary: surname || p.maidenSurname || '' };
}

export function splitCardName(fullName: string): { primary: string; secondary: string } {
  const { given, patronymic, surname } = parseNameParts(fullName);
  const withPatr = patronymic ? `${given} ${patronymic}` : given;
  const primary = patronymic && withPatr.length <= 15 ? withPatr : given;
  return { primary, secondary: surname };
}

export function formatCompactName(fullName: string): string {
  const { given, surname } = parseNameParts(fullName);
  return surname ? `${given} ${surname}` : given;
}

export function getInitials(fullName: string): string {
  const { given, surname } = parseNameParts(fullName);
  if (given && surname) {
    return `${given[0]}${surname[0]}`.toUpperCase();
  }
  return (given || '?').slice(0, 2).toUpperCase();
}

export function formatLifeYears(p: Person, genHint?: number): string {
  if (p.birthYear && p.deathYear) {
    return `${p.birthYear}–${p.deathYear}`;
  }
  if (p.birthYear) {
    if (p.isLiving) return `р. ${p.birthYear}`;
    if (p.birthDate && p.birthDate.startsWith('до ')) return p.birthDate;
    if (p.birthDate && p.birthDate.startsWith('ок. ')) return p.birthDate;
    return `${p.birthYear}–?`;
  }
  if (p.deathYear) {
    return `?–${p.deathYear}`;
  }
  if (genHint !== undefined) {
    if (genHint >= 5) return 'пер. пол. XIX в.';
    if (genHint === 4) return 'сер. XIX в.';
    if (genHint === 3) return 'кон. XIX в.';
  }
  return 'даты уточн.';
}

export function pluralizeGenerations(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} поколение`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} поколения`;
  return `${n} поколений`;
}
