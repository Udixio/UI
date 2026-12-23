import type { LocaleOptions } from '@udixio/core';

/** The languages of the component wall: what `LocaleProvider` is given, the direction of the page, and the wall's own words. */
const english = {
  newTrip: 'New trip',
  name: 'Name',
  city: 'City',
  favorite: 'Favorite',
  bookmark: 'Bookmark',
  progress: 'Progress',
  periods: ['Day', 'Week', 'Month'],
  travelBy: 'Travel by',
  vehicles: ['Train', 'Plane', 'Bike'],
  settings: ['Notifications', 'Location', 'Offline maps'],
  export: 'Export',
  exportMenu: 'More export options',
  csv: 'Download as CSV',
  link: 'Copy the link',
  topics: ['Design', 'Travel', 'Music', 'Food', 'Cinema', 'Climbing', 'Books'],
  search: 'Search places',
  book: 'Book it',
  ask: 'Ask a question',
  luggage: ['Passport', 'Charger', 'Rain jacket'],
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
};
export type WallWords = typeof english;

export type WallLanguage = {
  /** Its name, in the language itself. */
  label: string;
  dir: 'ltr' | 'rtl';
  options: LocaleOptions & { locale: string };
  words: WallWords;
};

/** The first one is the language of the site. */
export const WALL_LANGUAGES: readonly [WallLanguage, ...WallLanguage[]] = [
  {
    label: 'English',
    dir: 'ltr',
    options: { locale: 'en-US' },
    words: english,
  },
  {
    label: 'Français',
    dir: 'ltr',
    options: {
      locale: 'fr',
      weekStartDay: 1,
      messages: {
        datePicker: {
          previousMonth: 'Mois précédent',
          nextMonth: 'Mois suivant',
          chooseMonth: 'Choisir le mois',
          chooseYear: 'Choisir l’année',
        },
        search: {
          clear: 'Effacer la recherche',
          results: 'Suggestions de recherche',
        },
      },
    },
    words: {
      newTrip: 'Nouveau voyage',
      name: 'Nom',
      city: 'Ville',
      favorite: 'Favori',
      bookmark: 'Marque-page',
      progress: 'Progression',
      periods: ['Jour', 'Semaine', 'Mois'],
      travelBy: 'Voyager en',
      vehicles: ['Train', 'Avion', 'Vélo'],
      settings: ['Notifications', 'Position', 'Cartes hors ligne'],
      export: 'Exporter',
      exportMenu: 'Autres options d’export',
      csv: 'Télécharger en CSV',
      link: 'Copier le lien',
      topics: [
        'Design',
        'Voyage',
        'Musique',
        'Cuisine',
        'Cinéma',
        'Escalade',
        'Livres',
      ],
      search: 'Chercher un lieu',
      book: 'Réserver',
      ask: 'Poser une question',
      luggage: ['Passeport', 'Chargeur', 'Veste de pluie'],
      bold: 'Gras',
      italic: 'Italique',
      underline: 'Souligné',
    },
  },
  {
    label: 'العربية',
    dir: 'rtl',
    options: {
      locale: 'ar',
      weekStartDay: 6,
      messages: {
        datePicker: {
          previousMonth: 'الشهر السابق',
          nextMonth: 'الشهر التالي',
          chooseMonth: 'اختيار الشهر',
          chooseYear: 'اختيار السنة',
        },
        search: { clear: 'مسح البحث', results: 'اقتراحات البحث' },
      },
    },
    words: {
      newTrip: 'رحلة جديدة',
      name: 'الاسم',
      city: 'المدينة',
      favorite: 'المفضلة',
      bookmark: 'إشارة مرجعية',
      progress: 'التقدم',
      periods: ['يوم', 'أسبوع', 'شهر'],
      travelBy: 'السفر بواسطة',
      vehicles: ['قطار', 'طائرة', 'دراجة'],
      settings: ['الإشعارات', 'الموقع', 'خرائط دون اتصال'],
      export: 'تصدير',
      exportMenu: 'خيارات تصدير أخرى',
      csv: 'تنزيل بصيغة CSV',
      link: 'نسخ الرابط',
      topics: ['تصميم', 'سفر', 'موسيقى', 'طعام', 'سينما', 'تسلق', 'كتب'],
      search: 'البحث عن أماكن',
      book: 'احجز الآن',
      ask: 'اطرح سؤالًا',
      luggage: ['جواز السفر', 'الشاحن', 'معطف المطر'],
      bold: 'غامق',
      italic: 'مائل',
      underline: 'تسطير',
    },
  },
];
