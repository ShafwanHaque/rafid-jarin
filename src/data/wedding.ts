/**
 * All invitation content lives here — English and Bangla side by side.
 * Edit this file to change any text on the site.
 */

export type Bi = { en: string; bn: string };

export const wedding = {
  groom: {
    short: { en: 'Rafid', bn: 'রাফিদ' },
    initial: { en: 'R', bn: 'রা' },
    full: { en: 'Rafid Md. Ahnaf', bn: 'রাফিদ মো. আহনাফ' },
    role: { en: 'The Groom', bn: 'বর' },
    // English reads "Third son of <parents>"; Bangla reads "<parents>-এর তৃতীয় পুত্র"
    relation: { en: 'Youngest son of', bn: 'কনিষ্ঠ পুত্র' },
    father: { en: 'Mr. Mohammad Tazul Islam', bn: 'জনাব মোহাম্মদ তাজুল ইসলাম' },
    mother: { en: 'Mrs. Shamim Ara Begum', bn: 'মিসেস শামীম আরা বেগম' },
  },
  bride: {
    short: { en: 'Jarin', bn: 'জারিন' },
    initial: { en: 'J', bn: 'জা' },
    full: { en: 'Tahmina Akter Jarin', bn: 'তাহমিনা আক্তার জারিন' },
    role: { en: 'The Bride', bn: 'কনে' },
    relation: { en: 'Only daughter of', bn: 'একমাত্র কন্যা' },
    father: { en: 'Mr. Md. Badiul Alam', bn: 'জনাব মো. বদিউল আলম' },
    mother: { en: 'Mrs. Parvin Akhter', bn: 'মিসেস পারভীন আখতার' },
  },
  event: {
    // 8:00 PM Bangladesh time (UTC+6)
    iso: '2026-12-24T20:00:00+06:00',
    calStartUtc: '20261224T140000Z',
    calEndUtc: '20261224T170000Z',
    weekday: { en: 'Thursday', bn: 'বৃহস্পতিবার' },
    day: { en: '24', bn: '২৪' },
    dayOrdinal: { en: '24th', bn: '২৪শে' },
    month: { en: 'December', bn: 'ডিসেম্বর' },
    year: { en: '2026', bn: '২০২৬' },
    time: { en: 'At 08:00 PM', bn: 'রাত ৮:০০ ঘটিকা' },
    timeShort: { en: '8:00 PM', bn: 'রাত ৮:০০ ঘটিকা' },
    fullDate: {
      en: 'Thursday, 24th December 2026',
      bn: 'বৃহস্পতিবার, ২৪শে ডিসেম্বর ২০২৬',
    },
    dots: { en: '24 · 12 · 2026', bn: '২৪ · ১২ · ২০২৬' },
  },
  venue: {
    name: { en: 'Abdullah Convention Hall', bn: 'আব্দুল্লাহ কনভেনশন হল' },
    address: {
      en: 'Agrabad Access Road, Bepari Para, Chattogram',
      bn: 'আগ্রাবাদ এক্সেস রোড, ব্যাপারী পাড়া, চট্টগ্রাম',
    },
    mapQuery: 'Abdullah Convention Hall, Agrabad Access Road, Bepari Para, Chattogram',
  },
} as const;

export const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  wedding.venue.mapQuery,
)}`;
export const mapsEmbed = `https://maps.google.com/maps?q=${encodeURIComponent(
  wedding.venue.mapQuery,
)}&z=16&output=embed`;

const calTitle = 'Wedding of Rafid & Jarin';
const calDetails =
  'With the blessings of Almighty Allah, you are cordially invited to the wedding of Rafid Md. Ahnaf & Tahmina Akter Jarin.';
const calLocation = `${wedding.venue.name.en}, ${wedding.venue.address.en}`;

export const googleCalUrl =
  'https://calendar.google.com/calendar/render?action=TEMPLATE' +
  `&text=${encodeURIComponent(calTitle)}` +
  `&dates=${wedding.event.calStartUtc}/${wedding.event.calEndUtc}` +
  `&details=${encodeURIComponent(calDetails)}` +
  `&location=${encodeURIComponent(calLocation)}`;

export const ics = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Rafid & Jarin//Wedding Invitation//EN',
  'CALSCALE:GREGORIAN',
  'BEGIN:VEVENT',
  'UID:rafid-jarin-wedding-20261224@invitation',
  'DTSTAMP:20261130T000000Z',
  `DTSTART:${wedding.event.calStartUtc}`,
  `DTEND:${wedding.event.calEndUtc}`,
  `SUMMARY:${calTitle}`,
  `DESCRIPTION:${calDetails}`,
  `LOCATION:${calLocation.replace(/,/g, '\\,')}`,
  'BEGIN:VALARM',
  'TRIGGER:-P1D',
  'ACTION:DISPLAY',
  'DESCRIPTION:Wedding of Rafid & Jarin tomorrow',
  'END:VALARM',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');
