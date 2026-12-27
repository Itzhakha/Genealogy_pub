export type Lang = 'he' | 'en';
export type Sex = 'M' | 'F' | 'U';

/** Text that may exist in one language only. Read it with `inLang`. */
export type Text = { he?: string; en?: string };

export type PartialDate = {
  /** The date as written in the source file. */
  raw: string;
  /** Gregorian year, when the source gives one. */
  year?: number;
  month?: number;
  day?: number;
  qualifier?: 'about' | 'before' | 'after' | 'between';
  /** End of a "between" range. */
  toYear?: number;
};

/** A place name, with its position as [longitude, latitude] when the file gives one. */
export type Place = Text & { at?: [number, number] };

export type LifeEvent = { date?: PartialDate; place?: Place };

export type Photo = { src: string; caption: Text };

export type Person = {
  id: string;
  given: Text;
  surname: Text;
  sex: Sex;
  /** True unless a death is recorded. See `privacy.ts`. */
  living: boolean;
  birth?: LifeEvent;
  death?: LifeEvent;
  burial?: LifeEvent;
  /** Places the person is recorded as living in, or moving to. */
  residences: LifeEvent[];
  occupation?: string;
  /** Anything else worth telling, in free text. */
  notes?: string;
  /** Address of a square picture of the face. */
  portrait?: string;
  photos?: Photo[];
  /** Family this person was born into. */
  parentFamily?: string;
  /** Families in which this person is a partner. */
  families: string[];
  /** True when details were removed because the person may be living. */
  redacted?: boolean;
};

export type Family = {
  id: string;
  partners: string[];
  children: string[];
  marriage?: LifeEvent;
  divorced?: boolean;
};

export type FamilyTree = {
  people: Map<string, Person>;
  families: Map<string, Family>;
};
