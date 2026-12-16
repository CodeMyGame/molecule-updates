import { useEffect, useMemo, useState } from 'react';
import { useUIStore } from '../stores/ui.store';
import { useCountryStore } from '../stores/country.store';
import {
  resolveActiveFestival,
  type ActiveFestivalMatch,
  type FestivalThemeConfig,
} from '../lib/festivalThemes';

function getDayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export interface ActiveFestivalState {
  activeFestivalMatch: ActiveFestivalMatch | null;
  activeFestival: FestivalThemeConfig | null;
  festivalCountdownLabel: string | null;
}

/**
 * Resolves the currently active festival theme (from Calendar Auto 5-day window or Settings preview)
 * and keeps it synced across midnight rollovers.
 */
export function useActiveFestival(): ActiveFestivalState {
  const festivalThemeEnabled = useUIStore((s) => s.festivalThemeEnabled);
  const festivalThemePreview = useUIStore((s) => s.festivalThemePreview);
  const countryId = useCountryStore((s) => s.countryId);
  const [festivalDayKey, setFestivalDayKey] = useState<string>(getDayKey);

  useEffect(() => {
    const id = window.setInterval(() => {
      const key = getDayKey();
      setFestivalDayKey((prev) => (prev === key ? prev : key));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const activeFestivalMatch = useMemo(
    () =>
      resolveActiveFestival({
        enabled: festivalThemeEnabled,
        previewId: festivalThemePreview,
        countryId,
      }),
    [festivalThemeEnabled, festivalThemePreview, countryId, festivalDayKey]
  );

  const activeFestival = activeFestivalMatch?.festival ?? null;
  const festivalCountdownLabel = activeFestivalMatch
    ? activeFestivalMatch.isPreview
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} (Preview)`
      : activeFestivalMatch.daysUntil === 0
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.greeting}!`
      : activeFestivalMatch.daysUntil === 1
      ? `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} tomorrow`
      : `${activeFestivalMatch.festival.emoji} ${activeFestivalMatch.festival.name} in ${activeFestivalMatch.daysUntil}d`
    : null;

  return { activeFestivalMatch, activeFestival, festivalCountdownLabel };
}
