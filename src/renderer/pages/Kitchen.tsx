import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MonitorPlay,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Volume2,
  VolumeX,
  Play,
  Maximize2,
  Minimize2,
  AlertTriangle,
  Flame,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useKOTStore } from '../stores/kot.store';
import { KOTStatus } from '../../shared/enums';
import KOTCard from '../components/kitchen/KOTCard';
import StationFilter from '../components/kitchen/StationFilter';
import { useSharedTicker } from '../hooks/useSharedTimer';
import {
  KOT_SOUND_OPTIONS,
  normalizeKotSoundId,
  playKotSound,
  type KotSoundId,
} from '../lib/kotSounds';

const KitchenClock: React.FC = React.memo(() => {
  const now = useSharedTicker();
  const time = useMemo(() => new Date(now), [now]);

  const timeString = time.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return (
    <div className="text-right pl-1">
      <div className="text-lg font-mono font-bold text-gray-900 dark:text-white tabular-nums tracking-tight leading-none">
        {timeString}
      </div>
    </div>
  );
});

type StatusFilterKey = 'all' | 'pending' | 'preparing' | 'ready' | 'overdue';

const KitchenDisplay: React.FC = () => {
  const { t } = useTranslation();
  const activeKOTs = useKOTStore((s) => s.activeKOTs);
  const completedKOTs = useKOTStore((s) => s.completedKOTs);
  const selectedStation = useKOTStore((s) => s.selectedStation);
  const loading = useKOTStore((s) => s.loading);
  const fetchKOTs = useKOTStore((s) => s.fetchKOTs);
  const updateKOTStatus = useKOTStore((s) => s.updateKOTStatus);
  const setStation = useKOTStore((s) => s.setStation);

  const [showCompleted, setShowCompleted] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all');
  const location = useLocation();
  useEffect(() => {
    const statusParam = new URLSearchParams(location.search).get('status') as StatusFilterKey | null;
    if (statusParam && ['all', 'pending', 'preparing', 'ready', 'overdue'].includes(statusParam)) {
      setStatusFilter(statusParam);
    }
  }, [location.search]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [freshKotIds, setFreshKotIds] = useState<Set<number>>(new Set());
  const [exitingKotIds, setExitingKotIds] = useState<Set<number>>(new Set());

  // Fullscreen event listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen request is denied
    }
  };

  // Persist sound preference across navigation/reload.
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('kitchen.soundEnabled') === 'true';
  });
  const [soundType, setSoundTypeState] = useState<KotSoundId>(() => {
    if (typeof window === 'undefined') return 'classic';
    try {
      return normalizeKotSoundId(window.localStorage.getItem('kitchen.soundType'));
    } catch {
      return 'classic';
    }
  });
  const [audioBlocked, setAudioBlocked] = useState(false);
  const setSoundEnabled = (value: boolean) => {
    setSoundEnabledState(value);
    try {
      window.localStorage.setItem('kitchen.soundEnabled', value ? 'true' : 'false');
    } catch { /* ignore quota / privacy mode */ }
  };
  const setSoundType = (value: KotSoundId) => {
    setSoundTypeState(value);
    try {
      window.localStorage.setItem('kitchen.soundType', value);
    } catch { /* ignore quota / privacy mode */ }
  };

  // Start auto-refresh on mount — use getState() to avoid stale deps
  useEffect(() => {
    useKOTStore.getState().startAutoRefresh();
    return () => useKOTStore.getState().stopAutoRefresh();
  }, []);

  // Detect newly-arrived KOTs from polling diffs and play a sound.
  const seenKotIds = useRef<Set<number> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioUnlockedRef = useRef(false);

  // Browsers block audio until a user gesture. Listen for the first tap/click
  // on the kitchen page and unlock the AudioContext so subsequent beeps play.
  useEffect(() => {
    const unlock = () => {
      if (audioUnlockedRef.current) return;
      try {
        const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!Ctor) return;
        const ctx: AudioContext = audioCtxRef.current ?? new Ctor();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});

        // Play a near-silent buffer so iOS Safari treats the context as "unlocked".
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);

        audioUnlockedRef.current = true;
      } catch {
        // ignore
      }
    };
    const events: (keyof DocumentEventMap)[] = ['pointerdown', 'touchstart', 'keydown', 'click'];
    events.forEach((e) => document.addEventListener(e, unlock, { once: false, passive: true }));
    return () => {
      events.forEach((e) => document.removeEventListener(e, unlock));
    };
  }, []);

  const triggerKotSound = React.useCallback(
    (overrideSound?: KotSoundId, requireEnabled = true) => {
      if (requireEnabled && !soundEnabled) return;
      try {
        const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!Ctor) return;
        const ctx: AudioContext = audioCtxRef.current ?? new Ctor();
        audioCtxRef.current = ctx;
        const run = () => {
          setAudioBlocked(false);
          playKotSound(ctx, overrideSound ?? soundType);
        };
        if (ctx.state === 'suspended') {
          ctx.resume().then(run).catch(() => setAudioBlocked(true));
          return;
        }
        if (ctx.state !== 'running') {
          setAudioBlocked(true);
          return;
        }
        run();
      } catch {
        // Audio not available (autoplay blocked, etc.)
      }
    },
    [soundEnabled, soundType]
  );

  useEffect(() => {
    const ids = new Set(activeKOTs.map((k) => k.id));

    // First fetch — just record the baseline, don't beep for existing KOTs.
    if (seenKotIds.current === null) {
      seenKotIds.current = ids;
      return;
    }

    let hasNew = false;
    const newlyArrived: number[] = [];
    for (const id of ids) {
      if (!seenKotIds.current.has(id)) {
        hasNew = true;
        newlyArrived.push(id);
      }
    }
    seenKotIds.current = ids;

    if (newlyArrived.length > 0) {
      setFreshKotIds((prev) => new Set([...prev, ...newlyArrived]));
      window.setTimeout(() => {
        setFreshKotIds((prev) => {
          const next = new Set(prev);
          for (const id of newlyArrived) next.delete(id);
          return next;
        });
      }, 360);
    }

    if (hasNew && soundEnabled) {
      triggerKotSound(soundType, true);
    }
  }, [activeKOTs, soundEnabled, soundType, triggerKotSound]);

  const filteredKOTs = useMemo(
    () => (selectedStation === 'all' ? activeKOTs : activeKOTs.filter((k) => k.station === selectedStation)),
    [activeKOTs, selectedStation]
  );

  const stationCounts = useMemo(() => {
    const counts = {
      all: activeKOTs.length,
      main_kitchen: 0,
      tandoor: 0,
      bar: 0,
      dessert: 0,
    };
    for (const kot of activeKOTs) {
      const st = kot.station as keyof typeof counts;
      if (st in counts && st !== 'all') counts[st]++;
    }
    return counts;
  }, [activeKOTs]);

  // Helper to calculate elapsed minutes for overdue checks
  const getElapsedMins = (createdAt: string): number => {
    if (!createdAt) return 0;
    const ts = createdAt.endsWith('Z') ? createdAt : createdAt.replace(' ', 'T') + 'Z';
    const created = new Date(ts).getTime();
    return Math.floor((Date.now() - created) / 60000);
  };

  // Status Queue Breakdown for the active station view
  const statusCounts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let overdue = 0;

    for (const kot of activeKOTs) {
      if (selectedStation !== 'all' && kot.station !== selectedStation) {
        continue;
      }
      if (kot.status === KOTStatus.PENDING || kot.status === KOTStatus.SENT) {
        pending++;
      } else if (kot.status === KOTStatus.PREPARING) {
        preparing++;
      } else if (kot.status === KOTStatus.READY) {
        ready++;
      }

      if (getElapsedMins(kot.createdAt) >= 20) {
        overdue++;
      }
    }

    return {
      all: filteredKOTs.length,
      pending,
      preparing,
      ready,
      overdue,
    };
  }, [activeKOTs, filteredKOTs.length, selectedStation]);

  // Filtered displayed KOTs (oldest/overdue first for rush clarity)
  const displayedKOTs = useMemo(() => {
    let base = filteredKOTs;
    if (statusFilter === 'pending') {
      base = filteredKOTs.filter((k) => k.status === KOTStatus.PENDING || k.status === KOTStatus.SENT);
    } else if (statusFilter === 'preparing') {
      base = filteredKOTs.filter((k) => k.status === KOTStatus.PREPARING);
    } else if (statusFilter === 'ready') {
      base = filteredKOTs.filter((k) => k.status === KOTStatus.READY);
    } else if (statusFilter === 'overdue') {
      base = filteredKOTs.filter((k) => getElapsedMins(k.createdAt) >= 20);
    }
    return [...base].sort((a, b) => {
      const aTime = new Date((a.createdAt || '').replace(' ', 'T') + (String(a.createdAt).endsWith('Z') ? '' : 'Z')).getTime() || 0;
      const bTime = new Date((b.createdAt || '').replace(' ', 'T') + (String(b.createdAt).endsWith('Z') ? '' : 'Z')).getTime() || 0;
      return aTime - bTime;
    });
  }, [filteredKOTs, statusFilter]);

  const handleUpdateStatus = React.useCallback((id: number, status: KOTStatus) => {
    if (status === KOTStatus.SERVED) {
      setExitingKotIds((prev) => new Set([...prev, id]));
      window.setTimeout(() => {
        updateKOTStatus(id, status);
        setExitingKotIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, 170);
      return;
    }
    updateKOTStatus(id, status);
  }, [updateKOTStatus]);

  return (
    <div className="h-full flex flex-col bg-gray-100 dark:bg-slate-950 text-gray-900 dark:text-white overflow-hidden select-none">
      {/* Enterprise Header */}
      <header className="flex-shrink-0 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between px-3 sm:px-5 py-2.5 gap-x-4 gap-y-2">
          {/* Left: Branding & Live Sync indicator */}
          <div className="order-1 flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-2xs">
              <MonitorPlay size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-gray-900 dark:text-white leading-tight">
                  {t('kitchen.title', 'Kitchen Display')}
                </h1>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t('kitchen.liveSync', 'Live Sync')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Center: Station Filter Capsule */}
          <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 flex justify-start sm:justify-center min-w-0">
            <StationFilter
              selectedStation={selectedStation}
              onSelect={setStation}
              counts={stationCounts}
            />
          </div>

          {/* Right Controls: Sound, Manual Refresh, Fullscreen, Clock */}
          <div className="order-2 sm:order-3 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                if (soundEnabled) setAudioBlocked(false);
              }}
              aria-label={soundEnabled ? t('kitchen.muteSound') : t('kitchen.unmuteSound')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg transition-colors border flex items-center gap-1.5 text-xs font-semibold ${
                soundEnabled
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800 shadow-2xs'
                  : 'bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 border-gray-200 dark:border-slate-700 hover:text-gray-900 dark:hover:text-white'
              }`}
              title={soundEnabled ? t('kitchen.muteSound') : t('kitchen.unmuteSound')}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span className="hidden xl:inline">{soundEnabled ? t('kitchen.soundOn', 'Sound On') : t('kitchen.soundMuted', 'Muted')}</span>
            </button>
            <div className="flex items-center rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 overflow-hidden h-[38px]">
              <select
                value={soundType}
                onChange={(e) => {
                  const next = normalizeKotSoundId(e.target.value);
                  setSoundType(next);
                  triggerKotSound(next, false);
                }}
                aria-label={t('kitchen.selectSound', 'Alert sound')}
                title={t('kitchen.selectSound', 'Choose KOT alert sound')}
                className="h-full pl-2.5 pr-1 bg-transparent text-xs font-medium text-gray-700 dark:text-slate-200 outline-none cursor-pointer"
              >
                {KOT_SOUND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-white dark:bg-slate-900">
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => triggerKotSound(soundType, false)}
                aria-label={t('kitchen.testSound', 'Test sound')}
                title={t('kitchen.testSound', 'Preview selected sound')}
                className="h-full px-2 border-l border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-center"
              >
                <Play size={13} className="fill-current" />
              </button>
            </div>
            <button
              onClick={fetchKOTs}
              disabled={loading}
              className="min-h-[38px] min-w-[38px] p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-slate-700 disabled:opacity-50"
              title={t('common.refresh')}
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={toggleFullscreen}
              className="min-h-[38px] min-w-[38px] p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-slate-700"
              title={isFullscreen ? t('kitchen.exitFullscreen', 'Exit Fullscreen') : t('kitchen.fullscreen', 'Fullscreen')}
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <div className="hidden sm:block h-6 w-px bg-gray-200 dark:bg-slate-700 mx-1" />
            <div className="hidden sm:block"><KitchenClock /></div>
          </div>
        </div>

        {/* Status Queue Filter Ribbon */}
        <div className="px-3 sm:px-5 py-2 bg-gray-50/90 dark:bg-slate-900/90 border-t border-gray-200/80 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {/* All */}
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`
                px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all
                ${
                  statusFilter === 'all'
                    ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700'
                }
              `}
            >
              <span>{t('kitchen.stationAll', 'All')}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                  statusFilter === 'all'
                    ? 'bg-white/20 dark:bg-black/15 text-inherit'
                    : 'bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-300'
                }`}
              >
                {statusCounts.all}
              </span>
            </button>

            {/* New / Pending */}
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
              className={`
                px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all
                ${
                  statusFilter === 'pending'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-700 border border-blue-200/70 dark:border-blue-900/40'
                }
              `}
            >
              <Sparkles size={13} />
              <span>{t('kitchen.kotStatusNew', 'New')}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                  statusFilter === 'pending'
                    ? 'bg-white/25 text-white'
                    : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                }`}
              >
                {statusCounts.pending}
              </span>
            </button>

            {/* Preparing */}
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'preparing' ? 'all' : 'preparing')}
              className={`
                px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all
                ${
                  statusFilter === 'preparing'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-700 border border-amber-200/70 dark:border-amber-900/40'
                }
              `}
            >
              <Flame size={13} />
              <span>{t('kitchen.kotStatusPreparing', 'Preparing')}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                  statusFilter === 'preparing'
                    ? 'bg-white/25 text-white'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}
              >
                {statusCounts.preparing}
              </span>
            </button>

            {/* Ready */}
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'ready' ? 'all' : 'ready')}
              className={`
                px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all
                ${
                  statusFilter === 'ready'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-700 border border-emerald-200/70 dark:border-emerald-900/40'
                }
              `}
            >
              <CheckCircle2 size={13} />
              <span>{t('kitchen.kotStatusReady', 'Ready')}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                  statusFilter === 'ready'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {statusCounts.ready}
              </span>
            </button>

            {/* Overdue (>20 min) */}
            {statusCounts.overdue > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'overdue' ? 'all' : 'overdue')}
                className={`
                  min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all
                  ${
                    statusFilter === 'overdue'
                      ? 'bg-rose-600 text-white shadow-2xs ring-2 ring-rose-400'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 border border-rose-300 dark:border-rose-800'
                  }
                `}
              >
                <AlertTriangle size={13} />
                <span>{t('kitchen.statusOverdue', 'Overdue')}</span>
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.2 rounded-full ${
                    statusFilter === 'overdue'
                      ? 'bg-white/25 text-white'
                      : 'bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100'
                  }`}
                >
                  {statusCounts.overdue}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 shrink-0">
            <Clock size={13} />
            <span>5s Auto-sync</span>
          </div>
        </div>
        {audioBlocked && soundEnabled && (
          <button
            type="button"
            onClick={() => {
              try {
                const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
                if (Ctor) {
                  const ctx: AudioContext = audioCtxRef.current ?? new Ctor();
                  audioCtxRef.current = ctx;
                  void ctx.resume().then(() => setAudioBlocked(false));
                }
              } catch {
                setAudioBlocked(false);
              }
            }}
            className="w-full px-5 py-1.5 bg-amber-50 dark:bg-amber-950/60 border-t border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center hover:bg-amber-100"
          >
            🔔 {t('kitchen.tapToEnableSound', 'Browser blocked KOT chime audio — Tap here to enable sound alerts')}
          </button>
        )}
      </header>

      {/* KOT Main Surface */}
      <main className="flex-1 overflow-y-auto p-4">
        {loading && activeKOTs.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 auto-rows-max items-start">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={`kot-shimmer-${i}`}
                className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between min-h-[220px] shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
                    <div className="shimmer h-5 w-20 rounded" />
                    <div className="shimmer h-5 w-16 rounded-full" />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="shimmer h-4 w-24 rounded" />
                    <div className="shimmer h-3.5 w-12 rounded" />
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <div className="shimmer h-4 w-3/4 rounded" />
                    <div className="shimmer h-4 w-1/2 rounded" />
                    <div className="shimmer h-3.5 w-2/3 rounded" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 flex gap-2">
                  <div className="shimmer h-9 w-full rounded-lg" />
                  <div className="shimmer h-9 w-12 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedKOTs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-slate-500">
            <MonitorPlay size={64} className="mb-4 opacity-40 text-blue-500" />
            <p className="text-xl font-medium text-gray-700 dark:text-slate-300">
              {statusFilter !== 'all'
                ? `No orders matching status filter`
                : t('kitchen.noActiveOrders')}
            </p>
            <p className="text-sm mt-1 text-gray-500 dark:text-slate-400">
              {statusFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  View all active orders ({filteredKOTs.length})
                </button>
              ) : (
                t('kitchen.noActiveOrdersDesc')
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 auto-rows-max items-start">
            {displayedKOTs.map((kot) => (
              <KOTCard
                key={kot.id}
                kot={kot}
                onUpdateStatus={handleUpdateStatus}
                isFresh={freshKotIds.has(kot.id)}
                isExiting={exitingKotIds.has(kot.id)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Completed KOTs (collapsible) */}
      {completedKOTs.length > 0 && (
        <div className="flex-shrink-0 border-t border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
          <button
            onClick={() => setShowCompleted(!showCompleted)}
            className="w-full flex items-center justify-between px-6 py-2.5 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800/80 transition-colors text-sm"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-gray-700 dark:text-slate-300 font-semibold text-xs tracking-wide">
                {t('kitchen.recentlyCompleted', { count: completedKOTs.length })}
              </span>
            </div>
            {showCompleted ? (
              <ChevronUp size={16} className="text-gray-400 dark:text-slate-500" />
            ) : (
              <ChevronDown size={16} className="text-gray-400 dark:text-slate-500" />
            )}
          </button>

          {showCompleted && (
            <div className="bg-gray-50/90 dark:bg-slate-900/60 px-5 py-3 max-h-56 overflow-y-auto border-t border-gray-100 dark:border-slate-800/80">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                {completedKOTs.map((kot) => (
                  <div
                    key={kot.id}
                    className="bg-white dark:bg-slate-800/90 rounded-xl px-3 py-2 border border-gray-200/80 dark:border-slate-700/60 shadow-2xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-gray-900 dark:text-white font-bold text-sm">
                        #{kot.kotNumber}
                      </span>
                      <span className="text-[11px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded font-semibold">
                        {t('kitchen.served')}
                      </span>
                    </div>
                    <div className="text-gray-600 dark:text-slate-400 text-xs truncate">
                      {t('kitchen.orderNumberPrefix', { number: kot.orderNumber })}
                      {kot.tableName && ` - ${kot.tableName}`}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-gray-400 dark:text-slate-500 text-[11px] mt-1">
                      <span>{t('kitchen.itemCount', { count: kot.items.length })}</span>
                      <button
                        type="button"
                        onClick={() => updateKOTStatus(kot.id, KOTStatus.READY)}
                        className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 transition-colors"
                      >
                        {t('kitchen.recallKot', 'Recall')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default KitchenDisplay;
