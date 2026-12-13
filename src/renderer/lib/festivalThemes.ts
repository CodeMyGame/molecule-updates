import type { CountryId } from './countryLocale';

export type FestivalId =
  | 'christmas'
  | 'new_year'
  | 'makar_sankranti'
  | 'republic_day'
  | 'valentines'
  | 'holi'
  | 'eid'
  | 'raksha_bandhan'
  | 'independence_day'
  | 'janmashtami'
  | 'ganesh_chaturthi'
  | 'navratri'
  | 'halloween'
  | 'diwali';

export type FestivalAnimationKind = 'snow' | 'sparks' | 'twinkle' | 'confetti' | 'petals';

export type FestivalCrestType =
  | 'snow_drift'
  | 'firework_crown'
  | 'kite_sun'
  | 'tricolor_wave'
  | 'rose_garland'
  | 'gulal_splash'
  | 'crescent_lantern'
  | 'marigold_arch'
  | 'diya_toran'
  | 'spooky_mist';

export interface FestivalThemeConfig {
  id: FestivalId;
  name: string;
  greeting: string;
  emoji: string;
  fixedMonthDay?: { month: number; day: number };
  datesByYear?: Record<number, string>;
  countries?: CountryId[];
  leadDays?: number;
  sidebarBgGradient: string;
  sidebarBlackBgGradient: string;
  sidebarBorderRight: string;
  sectionBorderColor: string;
  footerBg: string;
  activePillBg: string;
  activePillShadow: string;
  brandBadgeBg: string;
  newOrderBtnBg: string;
  crestType: FestivalCrestType;
  animationKind: FestivalAnimationKind;
  particleColors: string[];
  badgeBg: string;
  badgeText: string;
}

export interface ActiveFestivalMatch {
  festival: FestivalThemeConfig;
  daysUntil: number;
  targetDate: string;
  isPreview: boolean;
}

export const FESTIVAL_LEAD_DAYS = 5;

export const FESTIVAL_THEMES: FestivalThemeConfig[] = [
  {
    id: 'christmas',
    name: 'Christmas',
    greeting: 'Merry Christmas',
    emoji: '🎄',
    fixedMonthDay: { month: 12, day: 25 },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(16, 46, 43, 0.97) 0%, rgba(15, 27, 42, 0.98) 54%, rgba(30, 17, 25, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(14, 42, 46, 0.55) 0%, rgba(5, 8, 12, 0.92) 45%, rgba(16, 7, 10, 0.85) 100%)',
    sidebarBorderRight: 'rgba(125, 211, 252, 0.28)',
    sectionBorderColor: 'rgba(148, 203, 218, 0.18)',
    footerBg: 'rgba(8, 22, 26, 0.55)',
    activePillBg: 'linear-gradient(135deg, #dc2626 0%, #be123c 100%)',
    activePillShadow: '0 4px 14px rgba(220, 38, 38, 0.35)',
    brandBadgeBg: 'linear-gradient(135deg, #16a34a 0%, #dc2626 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #15803d 0%, #0d9488 100%)',
    crestType: 'snow_drift',
    animationKind: 'snow',
    particleColors: ['#ffffff', '#e0f2fe', '#bae6fd', '#f8fafc'],
    badgeBg: 'rgba(186, 230, 253, 0.14)',
    badgeText: '#e0f2fe',
  },
  {
    id: 'new_year',
    name: 'New Year',
    greeting: 'Happy New Year',
    emoji: '✨',
    fixedMonthDay: { month: 1, day: 1 },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(30, 27, 75, 0.98) 0%, rgba(15, 23, 42, 0.98) 55%, rgba(28, 22, 14, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(49, 46, 129, 0.42) 0%, rgba(4, 6, 14, 0.92) 55%, rgba(26, 20, 6, 0.72) 100%)',
    sidebarBorderRight: 'rgba(251, 191, 36, 0.28)',
    sectionBorderColor: 'rgba(251, 191, 36, 0.18)',
    footerBg: 'rgba(12, 14, 34, 0.55)',
    activePillBg: 'linear-gradient(135deg, #d97706 0%, #eab308 100%)',
    activePillShadow: '0 4px 14px rgba(245, 158, 11, 0.35)',
    brandBadgeBg: 'linear-gradient(135deg, #6366f1 0%, #f59e0b 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    crestType: 'firework_crown',
    animationKind: 'twinkle',
    particleColors: ['#fde68a', '#fbbf24', '#c7d2fe', '#ffffff'],
    badgeBg: 'rgba(251, 191, 36, 0.16)',
    badgeText: '#fde68a',
  },
  {
    id: 'diwali',
    name: 'Diwali',
    greeting: 'Happy Diwali',
    emoji: '🪔',
    datesByYear: {
      2025: '2025-10-20',
      2026: '2026-11-08',
      2027: '2027-10-29',
      2028: '2028-10-17',
      2029: '2029-11-05',
      2030: '2030-10-26',
      2031: '2031-11-14',
      2032: '2032-11-02',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(46, 16, 40, 0.98) 0%, rgba(36, 14, 24, 0.98) 55%, rgba(22, 11, 15, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(88, 28, 60, 0.45) 0%, rgba(12, 4, 10, 0.92) 55%, rgba(28, 14, 4, 0.72) 100%)',
    sidebarBorderRight: 'rgba(245, 158, 11, 0.32)',
    sectionBorderColor: 'rgba(251, 191, 36, 0.2)',
    footerBg: 'rgba(22, 8, 14, 0.58)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
    activePillShadow: '0 4px 14px rgba(245, 158, 11, 0.38)',
    brandBadgeBg: 'linear-gradient(135deg, #f59e0b 0%, #db2777 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #d97706 0%, #dc2626 100%)',
    crestType: 'diya_toran',
    animationKind: 'sparks',
    particleColors: ['#fde047', '#fb923c', '#f59e0b', '#fef08a'],
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    badgeText: '#fde68a',
  },
  {
    id: 'holi',
    name: 'Holi',
    greeting: 'Happy Holi',
    emoji: '🎨',
    datesByYear: {
      2025: '2025-03-14',
      2026: '2026-03-04',
      2027: '2027-03-22',
      2028: '2028-03-11',
      2029: '2029-03-01',
      2030: '2030-03-20',
      2031: '2031-03-09',
      2032: '2032-03-27',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(44, 18, 56, 0.97) 0%, rgba(22, 24, 52, 0.98) 54%, rgba(14, 34, 46, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(109, 28, 86, 0.4) 0%, rgba(6, 10, 20, 0.9) 55%, rgba(12, 34, 44, 0.72) 100%)',
    sidebarBorderRight: 'rgba(244, 114, 182, 0.3)',
    sectionBorderColor: 'rgba(236, 72, 153, 0.18)',
    footerBg: 'rgba(14, 16, 36, 0.55)',
    activePillBg: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
    activePillShadow: '0 4px 14px rgba(236, 72, 153, 0.36)',
    brandBadgeBg: 'linear-gradient(135deg, #ec4899 0%, #06b6d4 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #db2777 0%, #9333ea 100%)',
    crestType: 'gulal_splash',
    animationKind: 'confetti',
    particleColors: ['#f472b6', '#38bdf8', '#facc15', '#4ade80', '#c084fc'],
    badgeBg: 'rgba(244, 114, 182, 0.16)',
    badgeText: '#fbcfe8',
  },
  {
    id: 'eid',
    name: 'Eid',
    greeting: 'Eid Mubarak',
    emoji: '🌙',
    datesByYear: {
      2025: '2025-03-31',
      2026: '2026-03-21',
      2027: '2027-03-10',
      2028: '2028-02-27',
      2029: '2029-02-15',
      2030: '2030-02-05',
      2031: '2031-01-25',
      2032: '2032-01-14',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(6, 46, 38, 0.98) 0%, rgba(10, 31, 44, 0.98) 56%, rgba(8, 22, 34, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(6, 78, 59, 0.45) 0%, rgba(4, 10, 14, 0.92) 56%, rgba(16, 22, 8, 0.72) 100%)',
    sidebarBorderRight: 'rgba(52, 211, 153, 0.28)',
    sectionBorderColor: 'rgba(52, 211, 153, 0.18)',
    footerBg: 'rgba(5, 22, 20, 0.58)',
    activePillBg: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
    activePillShadow: '0 4px 14px rgba(16, 185, 129, 0.34)',
    brandBadgeBg: 'linear-gradient(135deg, #10b981 0%, #eab308 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #059669 0%, #0284c7 100%)',
    crestType: 'crescent_lantern',
    animationKind: 'twinkle',
    particleColors: ['#fde68a', '#6ee7b7', '#fcd34d', '#ffffff'],
    badgeBg: 'rgba(52, 211, 153, 0.16)',
    badgeText: '#a7f3d0',
  },
  {
    id: 'makar_sankranti',
    name: 'Sankranti & Pongal',
    greeting: 'Happy Sankranti',
    emoji: '🪁',
    fixedMonthDay: { month: 1, day: 14 },
    countries: ['in'],
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(36, 29, 18, 0.98) 0%, rgba(22, 30, 48, 0.98) 58%, rgba(15, 23, 42, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(120, 63, 12, 0.38) 0%, rgba(6, 10, 18, 0.92) 58%, rgba(16, 20, 32, 0.8) 100%)',
    sidebarBorderRight: 'rgba(251, 146, 60, 0.28)',
    sectionBorderColor: 'rgba(251, 191, 36, 0.16)',
    footerBg: 'rgba(18, 16, 14, 0.56)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
    activePillShadow: '0 4px 14px rgba(234, 88, 12, 0.32)',
    brandBadgeBg: 'linear-gradient(135deg, #f97316 0%, #eab308 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #ea580c 0%, #d97706 100%)',
    crestType: 'kite_sun',
    animationKind: 'confetti',
    particleColors: ['#fbbf24', '#fb923c', '#38bdf8', '#fde047'],
    badgeBg: 'rgba(251, 146, 60, 0.16)',
    badgeText: '#fed7aa',
  },
  {
    id: 'republic_day',
    name: 'Republic Day',
    greeting: 'Happy Republic Day',
    emoji: '🇮🇳',
    fixedMonthDay: { month: 1, day: 26 },
    countries: ['in'],
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(28, 24, 34, 0.98) 0%, rgba(15, 23, 42, 0.98) 52%, rgba(12, 34, 28, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(124, 45, 18, 0.34) 0%, rgba(5, 10, 22, 0.92) 52%, rgba(6, 56, 36, 0.42) 100%)',
    sidebarBorderRight: 'rgba(251, 146, 60, 0.26)',
    sectionBorderColor: 'rgba(148, 163, 184, 0.18)',
    footerBg: 'rgba(10, 20, 24, 0.58)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #2563eb 55%, #16a34a 100%)',
    activePillShadow: '0 4px 14px rgba(37, 99, 235, 0.32)',
    brandBadgeBg: 'linear-gradient(135deg, #f97316 0%, #16a34a 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    crestType: 'tricolor_wave',
    animationKind: 'confetti',
    particleColors: ['#fb923c', '#ffffff', '#4ade80', '#93c5fd'],
    badgeBg: 'rgba(251, 146, 60, 0.15)',
    badgeText: '#fed7aa',
  },
  {
    id: 'valentines',
    name: "Valentine's Day",
    greeting: "Happy Valentine's",
    emoji: '❤️',
    fixedMonthDay: { month: 2, day: 14 },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(48, 14, 30, 0.98) 0%, rgba(30, 16, 36, 0.98) 55%, rgba(20, 14, 28, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(136, 19, 55, 0.42) 0%, rgba(12, 5, 14, 0.92) 56%, rgba(20, 8, 16, 0.78) 100%)',
    sidebarBorderRight: 'rgba(251, 113, 133, 0.28)',
    sectionBorderColor: 'rgba(244, 63, 94, 0.18)',
    footerBg: 'rgba(24, 10, 20, 0.56)',
    activePillBg: 'linear-gradient(135deg, #e11d48 0%, #db2777 100%)',
    activePillShadow: '0 4px 14px rgba(225, 29, 72, 0.36)',
    brandBadgeBg: 'linear-gradient(135deg, #f43f5e 0%, #ec4899 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #e11d48 0%, #be185d 100%)',
    crestType: 'rose_garland',
    animationKind: 'petals',
    particleColors: ['#fda4af', '#fb7185', '#f472b6', '#ffe4e6'],
    badgeBg: 'rgba(251, 113, 133, 0.16)',
    badgeText: '#fecdd3',
  },
  {
    id: 'independence_day',
    name: 'Independence Day',
    greeting: 'Happy Independence Day',
    emoji: '🇮🇳',
    fixedMonthDay: { month: 8, day: 15 },
    countries: ['in'],
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(30, 24, 34, 0.98) 0%, rgba(15, 23, 42, 0.98) 52%, rgba(12, 34, 28, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(124, 45, 18, 0.34) 0%, rgba(5, 10, 22, 0.92) 52%, rgba(6, 56, 36, 0.42) 100%)',
    sidebarBorderRight: 'rgba(74, 222, 128, 0.26)',
    sectionBorderColor: 'rgba(148, 163, 184, 0.18)',
    footerBg: 'rgba(10, 20, 24, 0.58)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #2563eb 55%, #16a34a 100%)',
    activePillShadow: '0 4px 14px rgba(22, 163, 74, 0.3)',
    brandBadgeBg: 'linear-gradient(135deg, #f97316 0%, #16a34a 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #16a34a 0%, #2563eb 100%)',
    crestType: 'tricolor_wave',
    animationKind: 'confetti',
    particleColors: ['#fb923c', '#ffffff', '#4ade80', '#93c5fd'],
    badgeBg: 'rgba(74, 222, 128, 0.15)',
    badgeText: '#bbf7d0',
  },
  {
    id: 'raksha_bandhan',
    name: 'Raksha Bandhan',
    greeting: 'Happy Rakhi',
    emoji: '🧵',
    countries: ['in'],
    datesByYear: {
      2025: '2025-08-09',
      2026: '2026-08-28',
      2027: '2027-08-17',
      2028: '2028-08-05',
      2029: '2029-08-23',
      2030: '2030-08-13',
      2031: '2031-08-02',
      2032: '2032-08-20',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(44, 16, 48, 0.98) 0%, rgba(28, 18, 42, 0.98) 56%, rgba(24, 16, 26, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(112, 26, 117, 0.4) 0%, rgba(10, 6, 16, 0.92) 56%, rgba(28, 16, 8, 0.72) 100%)',
    sidebarBorderRight: 'rgba(232, 121, 249, 0.28)',
    sectionBorderColor: 'rgba(232, 121, 249, 0.18)',
    footerBg: 'rgba(20, 10, 26, 0.56)',
    activePillBg: 'linear-gradient(135deg, #c026d3 0%, #f59e0b 100%)',
    activePillShadow: '0 4px 14px rgba(192, 38, 211, 0.34)',
    brandBadgeBg: 'linear-gradient(135deg, #d946ef 0%, #f59e0b 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #c026d3 0%, #db2777 100%)',
    crestType: 'marigold_arch',
    animationKind: 'twinkle',
    particleColors: ['#f0abfc', '#fde047', '#f472b6', '#ffffff'],
    badgeBg: 'rgba(232, 121, 249, 0.16)',
    badgeText: '#f5d0fe',
  },
  {
    id: 'janmashtami',
    name: 'Janmashtami',
    greeting: 'Happy Janmashtami',
    emoji: '🦚',
    countries: ['in'],
    datesByYear: {
      2025: '2025-08-16',
      2026: '2026-09-04',
      2027: '2027-08-25',
      2028: '2028-08-13',
      2029: '2029-09-01',
      2030: '2030-08-21',
      2031: '2031-08-10',
      2032: '2032-08-27',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(16, 36, 56, 0.98) 0%, rgba(16, 26, 50, 0.98) 54%, rgba(14, 38, 40, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(14, 116, 144, 0.38) 0%, rgba(4, 10, 22, 0.92) 56%, rgba(16, 32, 14, 0.72) 100%)',
    sidebarBorderRight: 'rgba(45, 212, 191, 0.28)',
    sectionBorderColor: 'rgba(45, 212, 191, 0.18)',
    footerBg: 'rgba(8, 20, 32, 0.56)',
    activePillBg: 'linear-gradient(135deg, #0284c7 0%, #0d9488 100%)',
    activePillShadow: '0 4px 14px rgba(13, 148, 136, 0.34)',
    brandBadgeBg: 'linear-gradient(135deg, #0ea5e9 0%, #10b981 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #0284c7 0%, #14b8a6 100%)',
    crestType: 'crescent_lantern',
    animationKind: 'twinkle',
    particleColors: ['#5eead4', '#fde047', '#7dd3fc', '#ffffff'],
    badgeBg: 'rgba(45, 212, 191, 0.16)',
    badgeText: '#99f6e4',
  },
  {
    id: 'ganesh_chaturthi',
    name: 'Ganesh Chaturthi',
    greeting: 'Ganpati Bappa Morya',
    emoji: '🌺',
    countries: ['in'],
    datesByYear: {
      2025: '2025-08-27',
      2026: '2026-09-14',
      2027: '2027-09-04',
      2028: '2028-08-23',
      2029: '2029-09-11',
      2030: '2030-09-01',
      2031: '2031-09-20',
      2032: '2032-09-08',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(50, 18, 18, 0.98) 0%, rgba(34, 16, 26, 0.98) 55%, rgba(22, 12, 18, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(154, 52, 18, 0.4) 0%, rgba(12, 5, 8, 0.92) 55%, rgba(28, 14, 4, 0.72) 100%)',
    sidebarBorderRight: 'rgba(251, 146, 60, 0.3)',
    sectionBorderColor: 'rgba(251, 146, 60, 0.18)',
    footerBg: 'rgba(24, 10, 12, 0.56)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #dc2626 100%)',
    activePillShadow: '0 4px 14px rgba(234, 88, 12, 0.36)',
    brandBadgeBg: 'linear-gradient(135deg, #f97316 0%, #ef4444 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #ea580c 0%, #b91c1c 100%)',
    crestType: 'marigold_arch',
    animationKind: 'sparks',
    particleColors: ['#fb923c', '#fde047', '#f87171', '#fef08a'],
    badgeBg: 'rgba(251, 146, 60, 0.16)',
    badgeText: '#fed7aa',
  },
  {
    id: 'navratri',
    name: 'Navratri & Dussehra',
    greeting: 'Happy Dussehra',
    emoji: '🪔',
    countries: ['in'],
    datesByYear: {
      2025: '2025-10-02',
      2026: '2026-10-20',
      2027: '2027-10-09',
      2028: '2028-09-27',
      2029: '2029-10-16',
      2030: '2030-10-06',
      2031: '2031-10-25',
      2032: '2032-10-14',
    },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(46, 16, 44, 0.98) 0%, rgba(36, 14, 34, 0.98) 54%, rgba(28, 14, 22, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(131, 24, 67, 0.42) 0%, rgba(10, 4, 14, 0.92) 55%, rgba(26, 14, 4, 0.72) 100%)',
    sidebarBorderRight: 'rgba(245, 158, 11, 0.28)',
    sectionBorderColor: 'rgba(244, 114, 182, 0.18)',
    footerBg: 'rgba(22, 8, 18, 0.58)',
    activePillBg: 'linear-gradient(135deg, #f59e0b 0%, #db2777 100%)',
    activePillShadow: '0 4px 14px rgba(219, 39, 119, 0.35)',
    brandBadgeBg: 'linear-gradient(135deg, #fbbf24 0%, #ec4899 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #d97706 0%, #be185d 100%)',
    crestType: 'diya_toran',
    animationKind: 'sparks',
    particleColors: ['#fbbf24', '#f472b6', '#fb923c', '#fef08a'],
    badgeBg: 'rgba(245, 158, 11, 0.16)',
    badgeText: '#fde68a',
  },
  {
    id: 'halloween',
    name: 'Halloween',
    greeting: 'Happy Halloween',
    emoji: '🎃',
    fixedMonthDay: { month: 10, day: 31 },
    sidebarBgGradient:
      'linear-gradient(180deg, rgba(28, 18, 44, 0.98) 0%, rgba(19, 16, 32, 0.98) 56%, rgba(26, 16, 12, 0.98) 100%)',
    sidebarBlackBgGradient:
      'linear-gradient(180deg, rgba(88, 28, 135, 0.4) 0%, rgba(6, 5, 12, 0.93) 56%, rgba(30, 14, 4, 0.72) 100%)',
    sidebarBorderRight: 'rgba(249, 115, 22, 0.28)',
    sectionBorderColor: 'rgba(168, 85, 247, 0.18)',
    footerBg: 'rgba(14, 10, 22, 0.58)',
    activePillBg: 'linear-gradient(135deg, #ea580c 0%, #7c3aed 100%)',
    activePillShadow: '0 4px 14px rgba(234, 88, 12, 0.34)',
    brandBadgeBg: 'linear-gradient(135deg, #f97316 0%, #9333ea 100%)',
    newOrderBtnBg: 'linear-gradient(135deg, #ea580c 0%, #6d28d9 100%)',
    crestType: 'spooky_mist',
    animationKind: 'sparks',
    particleColors: ['#fb923c', '#c084fc', '#fdba74', '#a855f7'],
    badgeBg: 'rgba(249, 115, 22, 0.16)',
    badgeText: '#fed7aa',
  },
];

function toUtcDayMs(year: number, month1Based: number, day: number): number {
  return Date.UTC(year, month1Based - 1, day);
}

function parseIsoDateUtcMs(iso: string): { utcMs: number; iso: string } | null {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  return { utcMs: toUtcDayMs(y, m, d), iso };
}

function formatIsoDate(year: number, month1Based: number, day: number): string {
  return `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getFestivalTargetDates(
  festival: FestivalThemeConfig,
  year: number
): Array<{ utcMs: number; iso: string }> {
  const targets: Array<{ utcMs: number; iso: string }> = [];

  if (festival.fixedMonthDay) {
    const { month, day } = festival.fixedMonthDay;
    for (const candidateYear of [year - 1, year, year + 1]) {
      targets.push({
        utcMs: toUtcDayMs(candidateYear, month, day),
        iso: formatIsoDate(candidateYear, month, day),
      });
    }
  } else if (festival.datesByYear) {
    for (const candidateYear of [year - 1, year, year + 1]) {
      const iso = festival.datesByYear[candidateYear];
      if (!iso) continue;
      const parsed = parseIsoDateUtcMs(iso);
      if (parsed) targets.push(parsed);
    }
  }

  return targets;
}

export function getFestivalById(id: FestivalId | null | undefined): FestivalThemeConfig | null {
  if (!id) return null;
  return FESTIVAL_THEMES.find((f) => f.id === id) ?? null;
}

export function resolveActiveFestival(options: {
  enabled: boolean;
  previewId?: FestivalId | null;
  countryId?: CountryId;
  now?: Date;
}): ActiveFestivalMatch | null {
  if (!options.enabled && !options.previewId) return null;

  if (options.previewId) {
    const preview = getFestivalById(options.previewId);
    if (preview) {
      const now = options.now ?? new Date();
      return {
        festival: preview,
        daysUntil: 2,
        targetDate: formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate()),
        isPreview: true,
      };
    }
  }

  if (!options.enabled) return null;

  const now = options.now ?? new Date();
  const year = now.getFullYear();
  const todayUtcMs = toUtcDayMs(year, now.getMonth() + 1, now.getDate());
  const activeCountry = options.countryId;

  let best: ActiveFestivalMatch | null = null;

  for (const festival of FESTIVAL_THEMES) {
    if (festival.countries && activeCountry && !festival.countries.includes(activeCountry)) {
      continue;
    }
    const leadDays = festival.leadDays ?? FESTIVAL_LEAD_DAYS;
    const targets = getFestivalTargetDates(festival, year);
    for (const target of targets) {
      const daysUntil = Math.round((target.utcMs - todayUtcMs) / 86_400_000);
      if (daysUntil >= 0 && daysUntil <= leadDays) {
        if (!best || daysUntil < best.daysUntil) {
          best = {
            festival,
            daysUntil,
            targetDate: target.iso,
            isPreview: false,
          };
        }
      }
    }
  }

  return best;
}

export function getNextUpcomingFestival(options?: {
  countryId?: CountryId;
  now?: Date;
}): { festival: FestivalThemeConfig; daysUntil: number; targetDate: string; startDate: string } | null {
  const now = options?.now ?? new Date();
  const year = now.getFullYear();
  const todayUtcMs = toUtcDayMs(year, now.getMonth() + 1, now.getDate());
  const activeCountry = options?.countryId;

  let nextMatch: {
    festival: FestivalThemeConfig;
    daysUntil: number;
    targetDate: string;
    startDate: string;
  } | null = null;

  for (const festival of FESTIVAL_THEMES) {
    if (festival.countries && activeCountry && !festival.countries.includes(activeCountry)) {
      continue;
    }
    const leadDays = festival.leadDays ?? FESTIVAL_LEAD_DAYS;
    for (const target of getFestivalTargetDates(festival, year)) {
      const daysUntil = Math.round((target.utcMs - todayUtcMs) / 86_400_000);
      if (daysUntil < 0) continue;
      if (!nextMatch || daysUntil < nextMatch.daysUntil) {
        const startDateObj = new Date(target.utcMs - leadDays * 86_400_000);
        const startDate = formatIsoDate(
          startDateObj.getUTCFullYear(),
          startDateObj.getUTCMonth() + 1,
          startDateObj.getUTCDate()
        );
        nextMatch = { festival, daysUntil, targetDate: target.iso, startDate };
      }
    }
  }

  return nextMatch;
}
