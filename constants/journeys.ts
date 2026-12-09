// Thematic journeys: the stories of the prophets read in order, one passage
// per step, across the surahs where each part is told.

export interface JourneyStep {
  surah: number;
  from: number;
  to: number;
  title: string;
}

export interface Journey {
  id: string;
  title: string;
  icon: string;
  steps: JourneyStep[];
}

export const JOURNEYS_KEY = "al_hifz_journeys";

export const JOURNEYS: Journey[] = [
  {
    id: "adam", title: "آدم عليه السلام", icon: "leaf-outline",
    steps: [
      { surah: 2, from: 30, to: 39, title: "الاستخلاف في الأرض وسجود الملائكة" },
      { surah: 7, from: 11, to: 25, title: "إبليس والوسوسة والهبوط" },
    ],
  },
  {
    id: "nuh", title: "نوح عليه السلام", icon: "boat-outline",
    steps: [
      { surah: 71, from: 1, to: 28, title: "دعوة قومه ليلًا ونهارًا" },
      { surah: 11, from: 25, to: 49, title: "صناعة السفينة والطوفان" },
    ],
  },
  {
    id: "ibrahim", title: "إبراهيم عليه السلام", icon: "flame-outline",
    steps: [
      { surah: 6, from: 74, to: 83, title: "النظر في الكواكب والحجة على قومه" },
      { surah: 21, from: 51, to: 70, title: "تحطيم الأصنام والنجاة من النار" },
      { surah: 37, from: 99, to: 111, title: "البشرى بالغلام والذبح العظيم" },
      { surah: 2, from: 124, to: 129, title: "بناء البيت ودعاؤه لذريته" },
      { surah: 14, from: 35, to: 41, title: "دعاؤه عند البيت" },
    ],
  },
  {
    id: "yusuf", title: "يوسف عليه السلام", icon: "moon-outline",
    steps: [
      { surah: 12, from: 4, to: 6, title: "الرؤيا" },
      { surah: 12, from: 7, to: 18, title: "كيد الإخوة والجبّ" },
      { surah: 12, from: 19, to: 22, title: "في بيت العزيز" },
      { surah: 12, from: 23, to: 29, title: "المراودة والعفة" },
      { surah: 12, from: 30, to: 35, title: "نسوة المدينة والسجن" },
      { surah: 12, from: 36, to: 42, title: "الدعوة في السجن وتأويل رؤيا الفتيين" },
      { surah: 12, from: 43, to: 49, title: "رؤيا الملك" },
      { surah: 12, from: 50, to: 57, title: "البراءة والتمكين" },
      { surah: 12, from: 58, to: 68, title: "قدوم الإخوة" },
      { surah: 12, from: 69, to: 79, title: "السقاية في رحل أخيه" },
      { surah: 12, from: 80, to: 87, title: "حزن يعقوب ورجاؤه" },
      { surah: 12, from: 88, to: 98, title: "التعارف والعفو" },
      { surah: 12, from: 99, to: 101, title: "اجتماع الشمل وتحقق الرؤيا" },
    ],
  },
  {
    id: "musa", title: "موسى عليه السلام", icon: "water-outline",
    steps: [
      { surah: 28, from: 3, to: 13, title: "المولد والإلقاء في اليم" },
      { surah: 28, from: 14, to: 21, title: "القتيل والخروج من المدينة" },
      { surah: 28, from: 22, to: 28, title: "في مدين" },
      { surah: 20, from: 9, to: 36, title: "النداء عند الوادي المقدس" },
      { surah: 20, from: 56, to: 76, title: "السحرة يؤمنون" },
      { surah: 26, from: 52, to: 68, title: "انفلاق البحر" },
      { surah: 20, from: 83, to: 98, title: "فتنة العجل" },
      { surah: 18, from: 60, to: 82, title: "مع العبد الصالح" },
    ],
  },
  {
    id: "maryam", title: "مريم وعيسى عليهما السلام", icon: "star-outline",
    steps: [
      { surah: 3, from: 42, to: 51, title: "اصطفاء مريم والبشارة بالمسيح" },
      { surah: 19, from: 16, to: 36, title: "الميلاد وكلامه في المهد" },
      { surah: 5, from: 116, to: 118, title: "شهادة عيسى يوم القيامة" },
    ],
  },
  {
    id: "yunus", title: "يونس عليه السلام", icon: "fish-outline",
    steps: [
      { surah: 37, from: 139, to: 148, title: "في بطن الحوت" },
      { surah: 21, from: 87, to: 88, title: "دعاء ذي النون" },
    ],
  },
  {
    id: "kahf", title: "أصحاب الكهف", icon: "home-outline",
    steps: [{ surah: 18, from: 9, to: 26, title: "فتية آمنوا بربهم" }],
  },
  {
    id: "dhulqarnayn", title: "ذو القرنين", icon: "compass-outline",
    steps: [{ surah: 18, from: 83, to: 98, title: "المشرق والمغرب والسد" }],
  },
  {
    id: "luqman", title: "وصايا لقمان", icon: "chatbubble-ellipses-outline",
    steps: [{ surah: 31, from: 12, to: 19, title: "وصاياه لابنه" }],
  },
];
