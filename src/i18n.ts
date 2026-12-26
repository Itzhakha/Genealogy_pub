import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Lang } from './data/types';

const he = {
  siteName: 'עץ המשפחה',
  sampleNotice: 'גרסת הדגמה: כל האנשים כאן מומצאים.',
  nav: { label: 'ניווט ראשי', tree: 'העץ', map: 'המפה', people: 'אנשים' },
  otherLanguage: 'English',
  search: { label: 'חיפוש אדם בעץ', placeholder: 'חיפוש לפי שם', none: 'לא נמצא אדם בשם הזה' },
  tree: {
    label: 'עץ המשפחה סביב {{name}}',
    view: 'תצוגה',
    family: 'משפחה',
    ancestors: 'אבות',
    descendants: 'צאצאים',
    zoomIn: 'הגדלה',
    zoomOut: 'הקטנה',
    fit: 'חזרה למרכז',
    showParents: 'הצגת ההורים של {{name}}',
    hideParents: 'הסתרת ההורים של {{name}}',
    showChildren: 'הצגת הילדים של {{name}} ({{count}})',
    hideChildren: 'הסתרת הילדים של {{name}}',
    goToParents: 'מעבר למשפחה של {{name}}',
    centre: 'להציג את העץ סביב {{name}}',
    profile: 'לדף המלא',
    close: 'סגירה',
  },
  map: {
    title: 'מסעות המשפחה',
    titleOne: 'המסע של {{name}}',
    label: 'מפת המעברים של המשפחה',
    about: 'השנה היא הפעם הראשונה שבה האדם רשום במקום החדש. ייתכן שהמעבר היה מוקדם יותר.',
    coverage: 'במפה {{shown}} מתוך {{total}} אנשים. לאחרים אין מקום רשום, או שהפרטים מוסתרים.',
    route: 'מ{{from}} ל{{to}}',
    routes: 'מעברים',
    noRoutes: 'אין מעברים רשומים עד השנה הזו.',
    noPlaces: 'אין מקומות רשומים להצגה.',
    undated: 'ללא שנה',
    year: 'עד שנת',
    play: 'הפעלת המסע לאורך השנים',
    pause: 'עצירה',
    everyone: 'לכל המשפחה',
    back: 'לכל המעברים',
    zoomIn: 'הגדלה',
    zoomOut: 'הקטנה',
    fit: 'חזרה למרכז המפה',
    born: 'לידה',
    lived: 'מגורים',
    married: 'נישואים',
    died: 'פטירה',
    buried: 'קבורה',
  },
  people: {
    title: 'אנשים',
    shown: 'מוצגים {{shown}} מתוך {{total}}',
    filter: 'סינון לפי שם',
    surname: 'שם משפחה',
    allSurnames: 'כל השמות',
    status: 'מצב',
    everyone: 'כולם',
    deceased: 'נפטרו',
    noDeath: 'לא רשומה פטירה',
    sort: 'סדר',
    byName: 'לפי שם',
    byBirth: 'לפי שנת לידה',
    name: 'שם',
    birth: 'לידה',
    death: 'פטירה',
    parents: 'הורים',
    none: 'אין אנשים שמתאימים לסינון.',
    clear: 'ניקוי הסינון',
  },
  person: {
    showOnMap: 'הצגה במפה',
    lived: 'מגורים',
    showInTree: 'הצגה בעץ',
    redacted: 'לא רשומה פטירה, ולכן הפרטים מוסתרים.',
    noDetails: 'אין פרטים נוספים בקובץ.',
    life: 'קורות חיים',
    family: 'משפחה',
    born: 'לידה',
    died: 'פטירה',
    buried: 'קבורה',
    married: 'נישואים',
    marriedTo: 'נישואים ל{{name}}',
    occupation: 'עיסוק',
    parents: 'הורים',
    siblings: 'אחים ואחיות',
    partner: 'בן או בת זוג',
    children: 'ילדים',
    childrenWith: 'ילדים עם {{name}}',
    unknownName: 'שם לא ידוע',
    notFound: 'האדם הזה לא נמצא בעץ.',
    toTree: 'לעץ המשפחה',
  },
};

const en: typeof he = {
  siteName: 'Family tree',
  sampleNotice: 'Demo version: everyone here is invented.',
  nav: { label: 'Main navigation', tree: 'Tree', map: 'Map', people: 'People' },
  otherLanguage: 'עברית',
  search: { label: 'Find a person in the tree', placeholder: 'Search by name', none: 'No one by that name' },
  tree: {
    label: 'Family tree around {{name}}',
    view: 'View',
    family: 'Family',
    ancestors: 'Ancestors',
    descendants: 'Descendants',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Back to centre',
    showParents: 'Show the parents of {{name}}',
    hideParents: 'Hide the parents of {{name}}',
    showChildren: 'Show the children of {{name}} ({{count}})',
    hideChildren: 'Hide the children of {{name}}',
    goToParents: 'Go to the family of {{name}}',
    centre: 'Show the tree around {{name}}',
    profile: 'Full page',
    close: 'Close',
  },
  map: {
    title: 'Family journeys',
    titleOne: 'The journey of {{name}}',
    label: 'Map of the family’s moves',
    about: 'The year is when the person is first recorded in the new place. The move may have been earlier.',
    coverage: '{{shown}} of {{total}} people are on the map. The others have no recorded place, or their details are hidden.',
    route: '{{from}} to {{to}}',
    routes: 'Moves',
    noRoutes: 'No moves are recorded up to this year.',
    noPlaces: 'There are no recorded places to show.',
    undated: 'No year',
    year: 'Up to',
    play: 'Play the journey through the years',
    pause: 'Pause',
    everyone: 'Whole family',
    back: 'All moves',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Back to the main area',
    born: 'Born',
    lived: 'Lived',
    married: 'Married',
    died: 'Died',
    buried: 'Buried',
  },
  people: {
    title: 'People',
    shown: 'Showing {{shown}} of {{total}}',
    filter: 'Filter by name',
    surname: 'Surname',
    allSurnames: 'All surnames',
    status: 'Status',
    everyone: 'Everyone',
    deceased: 'Deceased',
    noDeath: 'No death recorded',
    sort: 'Order',
    byName: 'By name',
    byBirth: 'By birth year',
    name: 'Name',
    birth: 'Born',
    death: 'Died',
    parents: 'Parents',
    none: 'No one matches these filters.',
    clear: 'Clear filters',
  },
  person: {
    showOnMap: 'Show on map',
    lived: 'Lived',
    showInTree: 'Show in tree',
    redacted: 'No death is recorded, so details are hidden.',
    noDetails: 'The file has no further details.',
    life: 'Life',
    family: 'Family',
    born: 'Born',
    died: 'Died',
    buried: 'Buried',
    married: 'Married',
    marriedTo: 'Married {{name}}',
    occupation: 'Occupation',
    parents: 'Parents',
    siblings: 'Brothers and sisters',
    partner: 'Partner',
    children: 'Children',
    childrenWith: 'Children with {{name}}',
    unknownName: 'Name unknown',
    notFound: 'This person is not in the tree.',
    toTree: 'Go to the tree',
  },
};

const STORAGE_KEY = 'family-tree-language';

function savedLanguage(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'he';
  } catch {
    return 'he'; // Storage can be blocked; the site works without it.
  }
}

function applyLanguage(lang: string) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  document.title = i18n.t('siteName');
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // The choice simply lasts for this visit only.
  }
}

i18n.on('languageChanged', applyLanguage);
void i18n.use(initReactI18next).init({
  resources: { he: { translation: he }, en: { translation: en } },
  lng: savedLanguage(),
  fallbackLng: 'he',
  initAsync: false,
  interpolation: { escapeValue: false }, // React escapes text itself.
});

export default i18n;
