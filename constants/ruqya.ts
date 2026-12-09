// Legitimate ruqya: Quranic passages commonly recited, and supplications from
// the Sunnah with their source.

export const RUQYA_VERSES: { surah: number; from: number; to: number; title: string }[] = [
  { surah: 1, from: 1, to: 7, title: "الفاتحة" },
  { surah: 2, from: 1, to: 5, title: "أول سورة البقرة" },
  { surah: 2, from: 255, to: 255, title: "آية الكرسي" },
  { surah: 2, from: 285, to: 286, title: "خواتيم البقرة" },
  { surah: 7, from: 117, to: 122, title: "من سورة الأعراف" },
  { surah: 10, from: 79, to: 82, title: "من سورة يونس" },
  { surah: 20, from: 65, to: 69, title: "من سورة طه" },
  { surah: 23, from: 115, to: 118, title: "خواتيم المؤمنون" },
  { surah: 59, from: 21, to: 24, title: "خواتيم الحشر" },
  { surah: 112, from: 1, to: 4, title: "الإخلاص" },
  { surah: 113, from: 1, to: 5, title: "الفلق" },
  { surah: 114, from: 1, to: 6, title: "الناس" },
];

export const RUQYA_DUAS: { text: string; source: string; count?: number; note?: string }[] = [
  {
    text: "اللَّهُمَّ رَبَّ النَّاسِ، أَذْهِبِ البَأْسَ، اشْفِهِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا",
    source: "متفق عليه",
  },
  {
    text: "بِسْمِ اللهِ أَرْقِيكَ، مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ، مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ، اللهُ يَشْفِيكَ، بِسْمِ اللهِ أَرْقِيكَ",
    source: "رواه مسلم",
  },
  {
    text: "بِسْمِ اللهِ (ثلاثًا)، أَعُوذُ بِاللهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ",
    source: "رواه مسلم",
    count: 7,
    note: "يضع يده على موضع الألم",
  },
  {
    text: "أَسْأَلُ اللهَ العَظِيمَ، رَبَّ العَرْشِ العَظِيمِ، أَنْ يَشْفِيَكَ",
    source: "رواه أبو داود والترمذي",
    count: 7,
    note: "عند عيادة المريض",
  },
  {
    text: "أَعُوذُ بِكَلِمَاتِ اللهِ التَّامَّةِ، مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ، وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ",
    source: "رواه البخاري",
    note: "كان النبي ﷺ يعوّذ بها الحسن والحسين",
  },
  {
    text: "أَعُوذُ بِكَلِمَاتِ اللهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    source: "رواه مسلم",
    count: 3,
    note: "في المساء، وعند نزول منزل",
  },
];
