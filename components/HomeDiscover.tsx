import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "@/contexts/SettingsContext";
import { useMastery } from "@/contexts/MasteryContext";
import { useSurface } from "@/utils/useSurface";
import { MEM_PLAN_KEY, formatPortion, learntCount, planLabel, planStatus, type MemPlan } from "@/utils/memPlan";
import { ADHKAR_KEY, TASBIH_KEY, localDay, nextFastingDay, type TasbihState } from "@/utils/worship";
import { PRAYER_SETTINGS_KEY } from "@/utils/prayerSettings";
import { KHATMA_KEY, behindBy, dayRange, planDay, type Khatma } from "@/utils/khatma";
import { TOTAL_PAGES } from "@/utils/pages";
import { DEFAULT_PLACE, computeTimes, formatCountdown, formatTime, placeInfo, type Place } from "@/utils/prayerTimes";
import { seasonOf } from "@/utils/season";
import { useStored } from "@/utils/useStored";
import { DEFAULT_HOME_LAYOUT, HOME_LAYOUT_KEY, orderTiles, type HomeLayout, type HomeSection } from "@/utils/homeLayout";
import { HomeCustomize } from "@/components/HomeCustomize";
import { PROFILES_KEY, type Profile, type Profiles } from "@/utils/profiles";
import { ADHKAR, ADHKAR_TITLES, currentAdhkarSet } from "@/constants/adhkarData";
import { BUILT_IN_DUAS } from "@/constants/duaaData";
import { GREAT_VERSES, greatKey, greatVerseOfDay } from "@/constants/greatVerses";
import { THEMES_INDEX } from "@/constants/themesIndex";
import { JOURNEYS } from "@/constants/journeys";
import { SURAHS } from "@/constants/quranData";

interface Live {
  plan: MemPlan | null;
  tasbihToday: number;
  adhkarDone: number;
  hijriOffset: number;
  khatma: Khatma | null;
  place: Place;
  profile: Profile | null;
}

/** Reads the small bits of saved state the home tiles show, again each time the tab gets focus. */
function useLive(): Live {
  const [live, setLive] = useState<Live>({ plan: null, tasbihToday: 0, adhkarDone: 0, hijriOffset: 0, khatma: null, place: DEFAULT_PLACE, profile: null });
  useFocusEffect(useCallback(() => {
    let alive = true;
    AsyncStorage.multiGet([MEM_PLAN_KEY, TASBIH_KEY, ADHKAR_KEY, PRAYER_SETTINGS_KEY, KHATMA_KEY, PROFILES_KEY]).then((rows) => {
      if (!alive) return;
      const get = <T,>(i: number): T | null => {
        try { return rows[i][1] ? (JSON.parse(rows[i][1]!) as T) : null; } catch { return null; }
      };
      const today = localDay();
      const tasbih = get<TasbihState>(1);
      const adhkar = get<{ day: string; counts: Record<string, number> }>(2);
      const set = currentAdhkarSet(new Date().getHours());
      const counts = adhkar?.day === today ? adhkar.counts : {};
      setLive({
        plan: get<MemPlan>(0),
        tasbihToday: tasbih?.daily?.[today] ?? 0,
        adhkarDone: ADHKAR[set].filter((d) => (counts[d.id] ?? 0) >= d.count).length,
        hijriOffset: get<{ hijriOffset?: number }>(3)?.hijriOffset ?? 0,
        place: get<{ place?: Place }>(3)?.place ?? DEFAULT_PLACE,
        khatma: get<Khatma>(4),
        profile: (() => { const p = get<Profiles>(5); return p && p.list.length > 1 ? p.list.find((x) => x.id === p.active) ?? null : null; })(),
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, []));
  return live;
}

function PlanCard({ plan }: { plan: MemPlan }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const { masteryMap } = useMastery();
  const status = planStatus(plan);
  const learnt = learntCount(plan, masteryMap);
  const pct = status.totalVerses ? Math.min(1, learnt / status.totalVerses) : 0;
  const title = planLabel(plan);
  const line = status.finished
    ? "انتهت مدة الخطة، راجع ما حفظت"
    : status.today
      ? `ورد اليوم: ${formatPortion(status.today)}`
      : "لا ورد اليوم (يوم راحة)";
  return (
    <Pressable onPress={() => router.push("/plan")} accessibilityRole="button" accessibilityLabel={`خطة الحفظ: ${title}`} style={[styles.planCard, paper.surface("strong")]}>
      <View style={[styles.ring, { borderColor: colors.border }]}>
        <Text style={[styles.ringText, { color: colors.gold }]}>{Math.round(pct * 100)}%</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.planTitle, { color: colors.textPrimary }]} numberOfLines={1}>خطة الحفظ: {title}</Text>
        <Text style={[styles.planLine, { color: colors.textSecondary }]} numberOfLines={1}>{line}</Text>
      </View>
      <Text style={[styles.planGo, { color: colors.gold }]}>تابع</Text>
    </Pressable>
  );
}

function KhatmaCard({ k }: { k: Khatma }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const day = planDay(k);
  const [from, to] = dayRange(k.days, day);
  const done = k.donePage >= TOTAL_PAGES;
  const todayDone = k.donePage >= to;
  const late = behindBy(k);
  const pct = Math.min(1, k.donePage / TOTAL_PAGES);
  const line = done
    ? "أتممت الختمة، تقبّل الله"
    : todayDone
      ? "أتممت ورد اليوم"
      : `ورد اليوم: الصفحات ${Math.max(from, k.donePage + 1)}–${to}${late > 0 ? ` · متأخر ${late} صفحة` : ""}`;
  return (
    <Pressable onPress={() => router.push("/khatma")} accessibilityRole="button" accessibilityLabel={`الختمة: ${line}`} style={[styles.planCard, paper.surface("strong")]}>
      <View style={[styles.ring, { borderColor: colors.border }]}>
        <Text style={[styles.ringText, { color: colors.gold }]}>{Math.round(pct * 100)}%</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.planTitle, { color: colors.textPrimary }]} numberOfLines={1}>الختمة: اليوم {day + 1} من {k.days}</Text>
        <Text style={[styles.planLine, { color: late > 0 && !todayDone ? colors.error : colors.textSecondary }]} numberOfLines={1}>{line}</Text>
      </View>
      <Text style={[styles.planGo, { color: colors.gold }]}>{todayDone ? "عرض" : "اقرأ"}</Text>
    </Pressable>
  );
}

function SeasonCard({ live }: { live: Live }) {
  const { colors } = useSettings();
  const paper = useSurface();
  const now = new Date();
  const season = seasonOf(now, live.hijriOffset);
  if (!season) return null;
  const { lat, lon } = placeInfo(live.place);
  const t = computeTimes(lat, lon, now);
  const Btn = ({ label, icon, href }: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href }) => (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" style={[styles.seasonBtn, { borderColor: colors.gold + "66" }]}>
      <Ionicons name={icon} size={15} color={colors.gold} />
      <Text style={{ color: colors.gold, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
  let title = "", lines: string[] = [], buttons: React.ReactNode = null;
  if (season.kind === "ramadan") {
    const toIftar = t.maghrib.getTime() - now.getTime();
    title = `رمضان مبارك · اليوم ${season.day}`;
    lines = [
      `الإمساك ${formatTime(t.fajr)} · الإفطار ${formatTime(t.maghrib)}${toIftar > 0 && now > t.fajr ? ` (بعد ${formatCountdown(toIftar)})` : ""}`,
      season.day <= 30 ? `ورد الختمة: الجزء ${season.day}` : "",
    ].filter(Boolean);
    buttons = (
      <>
        <Btn label="الختمة" icon="book-outline" href="/khatma" />
        <Btn label="متابعة رمضان" icon="moon-outline" href="/calendar" />
        <Btn label="الأدعية" icon="hand-left-outline" href="/dua" />
      </>
    );
  } else if (season.kind === "before_ramadan") {
    title = season.daysLeft > 1 ? `رمضان بعد نحو ${season.daysLeft} يومًا` : "رمضان على الأبواب";
    lines = ["استعد بخطة ختمة في 30 يومًا ومراجعة محفوظك."];
    buttons = (
      <>
        <Btn label="خطة ختمة" icon="book-outline" href="/khatma" />
        <Btn label="المراجعة" icon="refresh-outline" href="/drill" />
      </>
    );
  } else {
    title = "يوم الجمعة";
    lines = [
      "سورة الكهف، والإكثار من الصلاة على النبي ﷺ",
      `ساعة الإجابة يُرجى أن تكون آخر ساعة بعد العصر (${formatTime(t.asr)}–${formatTime(t.maghrib)})`,
    ];
    buttons = (
      <>
        <Btn label="سورة الكهف" icon="book-outline" href={{ pathname: "/surah/[id]", params: { id: "18" } }} />
        <Btn label="الصلاة على النبي" icon="ellipse-outline" href="/tasbih" />
        <Btn label="الأدعية" icon="hand-left-outline" href="/dua" />
      </>
    );
  }
  return (
    <View style={[styles.seasonCard, paper.surface("strong"), { borderColor: colors.gold + "55" }]}>
      <Text style={[styles.planTitle, { color: colors.gold }]}>{title}</Text>
      {lines.map((l) => <Text key={l} style={[styles.planLine, { color: colors.textSecondary }]}>{l}</Text>)}
      <View style={styles.seasonRow}>{buttons}</View>
    </View>
  );
}

type Tile = { id: string; href: Href; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap };

/** Home "Discover" section: memorisation plan, a 4×3 grid to every secondary screen, and a verse to reflect on. */
export function HomeDiscover() {
  const { colors } = useSettings();
  const paper = useSurface();
  const live = useLive();
  const [layout, setLayout] = useStored<HomeLayout>(HOME_LAYOUT_KEY, DEFAULT_HOME_LAYOUT);
  const [editing, setEditing] = useState(false);
  const set = currentAdhkarSet(new Date().getHours());
  const g = greatVerseOfDay();
  const gRef = `${SURAHS[g.surah - 1].nameArabic.replace(/^سُورَةُ\s*/u, "")} ${g.from === g.to ? g.from : `${g.from}–${g.to}`}`;

  const tiles: Tile[] = [
    { id: "great", href: "/great-verses", label: "آيات مختارة", sub: `${GREAT_VERSES.length} آية`, icon: "star-outline" },
    { id: "dua", href: "/dua", label: "الأدعية", sub: `${BUILT_IN_DUAS.length} دعاء`, icon: "hand-left-outline" },
    { id: "worship", href: "/worship", label: "العبادات", sub: `${ADHKAR_TITLES[set]} ${live.adhkarDone}/${ADHKAR[set].length}`, icon: "sunny-outline" },
    { id: "tasbih", href: "/tasbih", label: "السبحة", sub: live.tasbihToday ? `${live.tasbihToday} اليوم` : "ابدأ التسبيح", icon: "ellipse-outline" },
    { id: "calendar", href: "/calendar", label: "التقويم", sub: nextFastingDay(new Date(), live.hijriOffset) ?? "التقويم الهجري", icon: "calendar-number-outline" },
    { id: "themes", href: "/themes", label: "المواضيع", sub: `${THEMES_INDEX.length} موضوعًا`, icon: "pricetags-outline" },
    { id: "plan", href: "/plan", label: "خطة الحفظ", sub: live.plan ? "خطتك جارية" : "أنشئ خطة", icon: "map-outline" },
    { id: "drill", href: "/drill", label: "التسميع", sub: "اختبر حفظك", icon: "mic-outline" },
    { id: "listen", href: "/playlists", label: "الاستماع", sub: "قوائم وقرّاء", icon: "headset-outline" },
    { id: "journeys", href: "/journeys", label: "قصص الأنبياء", sub: `${JOURNEYS.length} رحلات`, icon: "trail-sign-outline" },
    { id: "tajweed", href: "/tajweed", label: "التجويد", sub: "دروس واختبار", icon: "color-palette-outline" },
    { id: "names", href: { pathname: "/themes", params: { tab: "names" } }, label: "الأسماء الحسنى", sub: "المعاني واختبار", icon: "sparkles-outline" },
    { id: "kids", href: "/kids", label: "ركن الأطفال", sub: "جزء عمّ بالنجوم", icon: "happy-outline" },
    { id: "family", href: "/profiles", label: "العائلة", sub: live.profile ? live.profile.name : "ملفات متعددة", icon: "people-outline" },
    { id: "review", href: "/year", label: "حصاد العام", sub: "إحصاءاتك", icon: "trophy-outline" },
  ];

  const show = (id: HomeSection) => !layout.hiddenSections.includes(id);
  const shown = orderTiles(tiles, layout);

  return (
    <View style={styles.wrap}>
      {live.profile && (
        <Pressable onPress={() => router.push(live.profile!.kid ? "/kids" : "/profiles")} accessibilityRole="button"
          style={[styles.profileChip, { borderColor: colors.gold + "66", backgroundColor: live.profile.kid ? "#F4C54233" : "transparent" }]}>
          <Ionicons name={live.profile.kid ? "happy-outline" : "person-circle-outline"} size={18} color={colors.gold} />
          <Text style={{ color: colors.textPrimary, fontSize: 13 }}>{live.profile.kid ? `ركن الأطفال · ${live.profile.name}` : `ملف ${live.profile.name}`}</Text>
        </Pressable>
      )}
      {show("season") && <SeasonCard live={live} />}
      {show("plan") && live.plan && <PlanCard plan={live.plan} />}
      {show("khatma") && live.khatma && <KhatmaCard k={live.khatma} />}
      <View style={styles.sectionHead}>
        <Text style={[styles.section, { color: colors.textPrimary }]}>اكتشف</Text>
        <Text style={[styles.sectionSub, { color: colors.textMuted, flex: 1 }]}>كل المحتوى في مكان واحد</Text>
        <Pressable onPress={() => setEditing(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="تخصيص الصفحة الرئيسية">
          <Ionicons name="options-outline" size={20} color={colors.gold} />
        </Pressable>
      </View>
      <HomeCustomize visible={editing} onClose={() => setEditing(false)} layout={layout} setLayout={setLayout} tiles={tiles} />
      {show("tiles") && <View style={styles.grid}>
        {shown.map((t) => (
          <Pressable
            key={t.label}
            onPress={() => router.push(t.href)}
            accessibilityRole="button"
            accessibilityLabel={`${t.label}، ${t.sub}`}
            style={({ pressed }) => [styles.tile, paper.surface("strong"), pressed && { borderColor: colors.gold }]}
          >
            <Ionicons name={t.icon} size={24} color={colors.gold} />
            <Text style={[styles.tileLabel, { color: colors.textPrimary }]} numberOfLines={1}>{t.label}</Text>
            <Text style={[styles.tileSub, { color: colors.textMuted }]} numberOfLines={1}>{t.sub}</Text>
          </Pressable>
        ))}
      </View>}
      {show("reflect") && <Pressable
        onPress={() => router.push({ pathname: "/great-verses", params: { open: greatKey(g) } })}
        accessibilityRole="button"
        accessibilityLabel={`آية للتدبّر: ${g.title}`}
        style={[styles.reflect, paper.surface("strong")]}
      >
        <View style={styles.reflectHead}>
          <Text style={[styles.reflectLabel, { color: colors.gold }]}>آية للتدبّر · {g.title}</Text>
          <Text style={[styles.reflectRef, { color: colors.textMuted }]}>{gRef}</Text>
        </View>
        <Text style={[styles.reflectMsg, { color: colors.textPrimary }]} numberOfLines={3}>{g.message}</Text>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  profileChip: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  seasonCard: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 6 },
  seasonRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  seasonBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  wrap: { paddingHorizontal: 16, gap: 10, marginBottom: 10 },
  planCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  ringText: { fontSize: 12, fontWeight: "700" },
  planTitle: { fontSize: 14, fontWeight: "700", textAlign: "auto" },
  planLine: { fontSize: 12, textAlign: "auto" },
  planGo: { fontSize: 13, fontWeight: "700" },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  section: { fontSize: 16, fontWeight: "700" },
  sectionSub: { fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { flexBasis: "31%", flexGrow: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 6, alignItems: "center", gap: 4, minHeight: 92 },
  tileLabel: { fontSize: 13, fontWeight: "700" },
  tileSub: { fontSize: 11 },
  reflect: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  reflectHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  reflectLabel: { fontSize: 12, fontWeight: "700", flexShrink: 1, textAlign: "auto" },
  reflectRef: { fontSize: 12 },
  reflectMsg: { fontSize: 14, lineHeight: 23, textAlign: "auto" },
});
