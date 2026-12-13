// Reads a GEDCOM file (the tree export Ancestry, MyHeritage and FamilySearch offer).
// Only what the file says is kept: a date that is not an exact day is stored as text, never guessed.

export interface ImportRow {
  id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  gender: string | null;
  birth_date: string | null;
  birth_location: string | null;
  death_date: string | null;
  death_location: string | null;
  notes: string | null;
  is_living: boolean;
  source: 'user';
  confidence: number;
  parent_ids: string[];
  spouse_ids: string[];
  children_ids: string[];
}

interface Person {
  name: string;
  surname: string;
  sex: string;
  birth: { date: string; place: string };
  death: { date: string; place: string; recorded: boolean };
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function exactDate(value: string): string | null {
  const m = value.trim().toUpperCase().match(/^(\d{1,2}) ([A-Z]{3}) (\d{4})$/);
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), MONTHS.indexOf(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month, day));
  if (month < 0 || d.getUTCDate() !== day || d.getUTCMonth() !== month) return null;
  return d.toISOString().slice(0, 10);
}

export function parseGedcom(text: string, newId: () => string = () => crypto.randomUUID()): ImportRow[] {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  if (!lines.some((l) => /^\s*0 HEAD/.test(l))) throw new Error('This is not a GEDCOM (.ged) file.');

  const people = new Map<string, Person>();
  const families: { partners: string[]; children: string[] }[] = [];
  let person: Person | null = null;
  let family: (typeof families)[number] | null = null;
  let event = '';

  for (const line of lines) {
    const m = line.match(/^\s*(\d+) (?:(@[^@]+@) )?(\w+)(?: (.*))?$/);
    if (!m) continue;
    const [level, ref, tag, value] = [Number(m[1]), m[2], m[3], (m[4] ?? '').trim()];
    if (level === 0) {
      person = null;
      family = null;
      if (tag === 'INDI' && ref) {
        person = { name: '', surname: '', sex: '', birth: { date: '', place: '' }, death: { date: '', place: '', recorded: false } };
        people.set(ref, person);
      } else if (tag === 'FAM') {
        family = { partners: [], children: [] };
        families.push(family);
      }
      continue;
    }
    if (level === 1) {
      event = tag;
      if (person) {
        if (tag === 'NAME' && !person.name) {
          const surname = value.match(/\/([^/]*)\//);
          person.surname = surname?.[1].trim() ?? '';
          person.name = value.replace(/\/[^/]*\//, ' ').replace(/\s+/g, ' ').trim();
        } else if (tag === 'SEX') person.sex = value;
        else if (tag === 'DEAT') person.death.recorded = true;
      } else if (family) {
        if (tag === 'HUSB' || tag === 'WIFE') family.partners.push(value);
        else if (tag === 'CHIL') family.children.push(value);
      }
    } else if (level === 2 && person && (event === 'BIRT' || event === 'DEAT')) {
      const target = event === 'BIRT' ? person.birth : person.death;
      if (tag === 'DATE' && !target.date) target.date = value;
      else if (tag === 'PLAC' && !target.place) target.place = value;
    }
  }

  const ids = new Map([...people.keys()].map((ref) => [ref, newId()]));
  const thisYear = new Date().getFullYear();
  const rows = new Map<string, ImportRow>();
  for (const [ref, p] of people) {
    const given = p.name.split(' ').filter(Boolean);
    const first = given.shift();
    const notes: string[] = [];
    const birth = exactDate(p.birth.date);
    const death = exactDate(p.death.date);
    if (p.birth.date && !birth) notes.push(`Born (as written in the file): ${p.birth.date}`);
    if (p.death.date && !death) notes.push(`Died (as written in the file): ${p.death.date}`);
    const birthYear = Number(p.birth.date.match(/\b\d{4}\b/)?.[0]);
    rows.set(ref, {
      id: ids.get(ref)!,
      first_name: first ?? (p.surname || 'Unknown'),
      middle_name: given.join(' ') || null,
      last_name: first ? p.surname : '', // the live column does not allow null
      gender: p.sex === 'M' ? 'male' : p.sex === 'F' ? 'female' : null,
      birth_date: birth,
      birth_location: p.birth.place || null,
      death_date: death,
      death_location: p.death.place || null,
      notes: notes.join('\n') || null,
      is_living: !p.death.recorded && !(birthYear && thisYear - birthYear > 110),
      source: 'user',
      confidence: 100,
      parent_ids: [],
      spouse_ids: [],
      children_ids: [],
    });
  }

  const link = (list: string[], id: string) => { if (!list.includes(id)) list.push(id); };
  for (const f of families) {
    const partners = f.partners.map((r) => rows.get(r)).filter((r): r is ImportRow => !!r);
    for (const a of partners) for (const b of partners) if (a !== b) link(a.spouse_ids, b.id);
    for (const ref of f.children) {
      const child = rows.get(ref);
      if (!child) continue;
      for (const parent of partners) {
        link(child.parent_ids, parent.id);
        link(parent.children_ids, child.id);
      }
    }
  }
  return [...rows.values()];
}
