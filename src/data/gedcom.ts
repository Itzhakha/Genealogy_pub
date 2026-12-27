import type { Family, FamilyTree, LifeEvent, PartialDate, Person, Place, Text } from './types';

type Node = { tag: string; xref?: string; value: string; children: Node[] };

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function parseLines(source: string): Node[] {
  const roots: Node[] = [];
  const stack: Node[] = [];
  for (const line of source.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    const match = /^\s*(\d+) (?:@([^@]+)@ )?(\w+)(?: (.*))?$/.exec(line);
    if (!match) continue;
    const level = Number(match[1]);
    const node: Node = { tag: match[3]!, xref: match[2], value: match[4] ?? '', children: [] };
    stack.length = Math.min(stack.length, level);
    if (level === 0) roots.push(node);
    else stack[level - 1]?.children.push(node);
    stack[level] = node;
  }
  return roots;
}

const child = (node: Node | undefined, tag: string) => node?.children.find((c) => c.tag === tag);
const pointer = (node: Node) => node.value.replaceAll('@', '').trim();
const pointers = (node: Node, tag: string) =>
  node.children.filter((c) => c.tag === tag).map(pointer);

/** Files a value under the language its letters belong to. */
export function asText(...values: (string | undefined)[]): Text {
  const text: Text = {};
  for (const value of values) {
    const clean = value?.replace(/\s+/g, ' ').trim();
    if (clean) text[/[\u0590-\u05FF]/.test(clean) ? 'he' : 'en'] ??= clean;
  }
  return text;
}

export function parseDate(value: string): PartialDate | undefined {
  const raw = value.trim();
  if (!raw) return undefined;

  // Other calendars number their years differently, so keep only the text.
  const calendar = /^@#D([^@]+)@\s*/.exec(raw);
  if (calendar && calendar[1] !== 'GREGORIAN') return { raw: raw.slice(calendar[0].length) };
  const text = raw.slice(calendar?.[0].length ?? 0).toUpperCase();

  const range = /^(?:BET|FROM) (.+) (?:AND|TO) (.+)$/.exec(text);
  if (range) {
    const from = parseSimpleDate(range[1]!);
    const to = parseSimpleDate(range[2]!);
    return from && to
      ? { raw, year: from.year, toYear: to.year, qualifier: 'between' }
      : { raw };
  }

  const qualified = /^(ABT|CAL|EST|BEF|AFT|FROM|TO) (.+)$/.exec(text);
  const simple = parseSimpleDate(qualified?.[2] ?? text);
  if (!simple) return { raw };
  const word = qualified?.[1];
  if (!word) return { raw, ...simple };
  const qualifier =
    word === 'BEF' || word === 'TO' ? 'before' : word === 'AFT' || word === 'FROM' ? 'after' : 'about';
  return { raw, ...simple, qualifier };
}

function parseSimpleDate(text: string): { year: number; month?: number; day?: number } | undefined {
  const match = /^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{3,4})$/.exec(text.trim());
  if (!match) return undefined;
  const year = Number(match[3]);
  if (!match[2]) return { year };
  const month = MONTHS.indexOf(match[2]) + 1;
  if (!month) return undefined;
  return match[1] ? { year, month, day: Number(match[1]) } : { year, month };
}

function parseEvent(node: Node | undefined): LifeEvent | undefined {
  if (!node) return undefined;
  const place = child(node, 'PLAC');
  const where: Place = asText(place?.value, child(place, 'ROMN')?.value);
  const map = child(place, 'MAP');
  const latitude = parseCoordinate(child(map, 'LATI')?.value);
  const longitude = parseCoordinate(child(map, 'LONG')?.value);
  if (latitude !== undefined && longitude !== undefined) where.at = [longitude, latitude];
  const event: LifeEvent = {};
  const date = parseDate(child(node, 'DATE')?.value ?? '');
  if (date) event.date = date;
  if (where.he || where.en) event.place = where;
  return event.date || event.place ? event : undefined;
}

/** Such as "N32.79" or "W0.12". */
function parseCoordinate(value?: string): number | undefined {
  const match = /^([NSEW])(\d+(?:\.\d+)?)$/.exec(value?.trim() ?? '');
  if (!match) return undefined;
  return Number(match[2]) * (match[1] === 'S' || match[1] === 'W' ? -1 : 1);
}

/** MyHeritage can export a Hebrew "Dan (Danny)" with its brackets displaced, as "(Dan (Danny". */
function mendBrackets(name?: string): string | undefined {
  return name?.trim().replace(/\(([^()]+) \(([^()]+)$/, '$1 ($2)');
}

function parsePerson(node: Node): Person {
  const name = child(node, 'NAME');
  const romanised = child(name, 'ROMN');
  const givenOf = (n?: Node) => child(n, 'GIVN')?.value ?? n?.value.replace(/\/.*?\//, ' ');
  const surnameOf = (n?: Node) => child(n, 'SURN')?.value ?? /\/(.*?)\//.exec(n?.value ?? '')?.[1];
  const sex = child(node, 'SEX')?.value.trim();
  return {
    id: node.xref!,
    given: asText(mendBrackets(givenOf(name)), givenOf(romanised)),
    surname: asText(surnameOf(name), surnameOf(romanised)),
    sex: sex === 'M' || sex === 'F' ? sex : 'U',
    living: !child(node, 'DEAT') && !child(node, 'BURI'),
    birth: parseEvent(child(node, 'BIRT')),
    death: parseEvent(child(node, 'DEAT')),
    burial: parseEvent(child(node, 'BURI')),
    residences: node.children
      .filter(({ tag }) => ['RESI', 'IMMI', 'EMIG', 'CENS'].includes(tag))
      .flatMap((event) => parseEvent(event) ?? []),
    occupation: child(node, 'OCCU')?.value.trim() || undefined,
    families: [],
  };
}

export function parseGedcom(source: string): FamilyTree {
  const records = parseLines(source);
  const people = new Map<string, Person>();
  const families = new Map<string, Family>();

  for (const record of records) {
    if (record.tag === 'INDI' && record.xref) people.set(record.xref, parsePerson(record));
  }
  if (people.size === 0) throw new Error('No people found: this does not look like a GEDCOM file.');

  // Links are read from the family records only, so both directions always agree.
  for (const record of records) {
    if (record.tag !== 'FAM' || !record.xref) continue;
    const known = (tag: string) => pointers(record, tag).filter((id) => people.has(id));
    const family: Family = {
      id: record.xref,
      partners: [...known('HUSB'), ...known('WIFE')],
      children: inBirthOrder(known('CHIL'), people),
      marriage: parseEvent(child(record, 'MARR')),
      divorced: hasDivorce(record) || undefined,
    };
    families.set(family.id, family);
    for (const id of family.partners) people.get(id)!.families.push(family.id);
    for (const id of family.children) people.get(id)!.parentFamily ??= family.id;
  }
  return { people, families };
}

/** The tag alone, or with a date, says that it happened; "DIV N" says that it did not. */
function hasDivorce(record: Node): boolean {
  const divorce = child(record, 'DIV');
  return divorce !== undefined && divorce.value.trim().toUpperCase() !== 'N';
}

/** Sorts by birth year only when every year is known; otherwise the file's order is the best guess. */
function inBirthOrder(ids: string[], people: Map<string, Person>): string[] {
  const year = (id: string) => people.get(id)!.birth?.date?.year;
  if (ids.some((id) => year(id) === undefined)) return ids;
  return [...ids].sort((a, b) => year(a)! - year(b)!);
}
