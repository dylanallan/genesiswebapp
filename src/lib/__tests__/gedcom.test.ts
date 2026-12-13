import { describe, expect, it } from 'vitest';
import { exactDate, parseGedcom } from '../gedcom';

const file = [
  '0 HEAD', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME John Paul /Smith/', '1 SEX M', '1 BIRT', '2 DATE 4 MAR 1890', '2 PLAC Kitchener, Ontario', '1 DEAT Y',
  '0 @I2@ INDI', '1 NAME Mary /Jones/', '1 SEX F', '1 BIRT', '2 DATE ABT 1895',
  '0 @I3@ INDI', '1 NAME Ann /Smith/', '1 BIRT', '2 DATE 12 JUN 1990',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@', '0 TRLR',
].join('\r\n');

describe('GEDCOM import', () => {
  let n = 0;
  const [john, mary, ann] = parseGedcom(file, () => `id${++n}`);

  it('links parents, partners and children', () => {
    expect(john.spouse_ids).toEqual([mary.id]);
    expect(ann.parent_ids).toEqual([john.id, mary.id]);
    expect(mary.children_ids).toEqual([ann.id]);
  });

  it('keeps names and places', () => {
    expect(john).toMatchObject({ first_name: 'John', middle_name: 'Paul', last_name: 'Smith', birth_location: 'Kitchener, Ontario' });
  });

  it('never invents a day for an approximate date', () => {
    expect(john.birth_date).toBe('1890-03-04');
    expect(mary.birth_date).toBeNull();
    expect(mary.notes).toContain('ABT 1895');
    expect(exactDate('31 FEB 1900')).toBeNull();
  });

  it('marks people with a death record, or born over 110 years ago, as not living', () => {
    expect([john.is_living, mary.is_living, ann.is_living]).toEqual([false, false, true]);
  });

  it('saves a single-name person with an empty surname, not null', () => {
    expect(parseGedcom('0 HEAD\n0 @I1@ INDI\n1 NAME Madonna\n0 TRLR')[0]).toMatchObject({ first_name: 'Madonna', last_name: '' });
  });

  it('rejects other files', () => {
    expect(() => parseGedcom('hello')).toThrow('not a GEDCOM');
  });
});
