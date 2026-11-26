'use client';

import { formatDisplayNumber } from '@/lib/format-display-number';
import { getCoachEventTypeColors } from '@/lib/coach/calendarAppearance';
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useCoachTeam } from '@/lib/coach/selectedTeam';
import { useData } from '@/lib/DataContext';
import { usePersistedState } from '@/lib/usePersistedState';
import { useAnalyticsHistoryRange } from '@/lib/useAnalyticsHistoryRange';
import { AnalyticsHistorySelect } from '@/components/coach/analytics/AnalyticsHistorySelect';
import { SessionsOnlyToggle } from '@/components/coach/analytics/SessionsOnlyToggle';
import { getSessionDateKeys } from '@/components/coach/analytics/sessionDays';
import { filterAnalyticsPoints, getHistoryMinDateTime, type AnalyticsHistoryRange } from '@/components/coach/analytics/historyRange';
import { PlayerAnalyticsChart } from '@/components/coach/players/PlayerAnalyticsChart';
import { PlayerAnalyticsLegend } from '@/components/coach/players/PlayerAnalyticsLegend';
import { IndividualEventCreator } from '@/components/coach/players/IndividualEventCreator';
import { PlayerCalendar, type SelectedOccurrence } from '@/components/coach/players/PlayerCalendar';
import { CoachAttendanceModal } from '@/components/coach/attendance/CoachAttendanceModal';
import { getCoachAttendanceTargetFromPlayerCalendarEvent, type AttendanceEventTarget } from '@/lib/calendar/attendance';
import { PlayerProfileCard } from '@/components/coach/players/PlayerProfileCard';
import { PlayerSelectorDropdown } from '@/components/coach/players/PlayerSelectorDropdown';
import { PlayerSheetView } from '@/components/coach/players/PlayerSheetView';
import { PlayerViewToggle } from '@/components/coach/players/PlayerViewToggle';
import { WellnessMetricsPanel } from '@/components/coach/players/WellnessMetricsPanel';
import { loadRealTeamPlayerDatasets } from '@/components/coach/players/realData';
import type { PlayerAnalyticsData, PlayerInjuryStatus, PlayerNoteItem, PlayerViewMode, TeamPlayerDataset } from '@/components/coach/players/types';

function NotesSection({
  title,
  emptyLabel,
  notes,
}: {
  title: string;
  emptyLabel: string;
  notes: PlayerNoteItem[];
}) {
  return (
    <section className="glass-card p-4 sm:p-5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300">{title}</h3>
      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-gray-400">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {notes.map((note) => (
            <li key={note.id} className="rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)] px-3 py-2.5">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">{note.date}</p>
              <p className="mt-1 text-sm text-gray-200">{note.note}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InjuryStatusCard({
  injuryStatus,
  todaysGuidance,
  todaysRecommendation,
}: {
  injuryStatus: PlayerInjuryStatus;
  todaysGuidance: string | null;
  todaysRecommendation: TeamPlayerDataset['todaysRecommendation'];
}) {
  const label =
    injuryStatus.state === 'active'
      ? 'Active'
      : injuryStatus.state === 'recovering'
        ? 'Recovering'
        : injuryStatus.state === 'resolved'
          ? 'Resolved'
          : injuryStatus.state === 'unavailable'
            ? 'Unavailable'
            : 'Healthy';

  const toneClass =
    injuryStatus.state === 'active'
      ? 'border-[rgba(255,107,107,0.4)] bg-[rgba(255,107,107,0.12)] text-[var(--status-red)]'
      : injuryStatus.state === 'recovering'
        ? 'border-[rgba(255,146,43,0.4)] bg-[rgba(255,146,43,0.12)] text-[var(--status-orange)]'
        : injuryStatus.state === 'unavailable'
          ? 'border-[rgba(255,212,59,0.3)] bg-[rgba(255,212,59,0.1)] text-[var(--status-yellow)]'
          : 'border-[rgba(var(--status-green-rgb),0.3)] bg-[rgba(var(--status-green-rgb),0.1)] text-[var(--status-green)]';

  return (
    <section className="glass-card p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-300">Injury Status</h3>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${toneClass}`}>
          {label}
        </span>
      </div>
      {injuryStatus.description ? <p className="mt-2 text-xs text-gray-300">{injuryStatus.description}</p> : null}
      {injuryStatus.reportedAgo ? <p className="mt-1 text-[11px] text-gray-400">{injuryStatus.reportedAgo}</p> : null}
      {injuryStatus.expectedReturn ? <p className="mt-1 text-[11px] text-gray-400">Expected return: {injuryStatus.expectedReturn}</p> : null}
      {injuryStatus.state === 'unavailable' ? (
        <p className="mt-2 text-xs text-gray-400">{injuryStatus.message ?? 'Injury data is not available for this player.'}</p>
      ) : null}
      <div className="mt-2.5 border-t border-white/10 pt-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Today&apos;s guidance</h4>
        <p className="mt-1 text-xs font-semibold leading-5 text-white">
          {todaysGuidance ?? todaysRecommendation?.recommendationLabel ?? 'Awaiting wellness check-in'}
        </p>
        {todaysRecommendation ? (
          <>
            <p className="mt-2 text-xs leading-relaxed text-gray-300">{todaysRecommendation.reason}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-gray-400">
              Readiness: <span className="font-medium text-gray-200">{formatDisplayNumber(todaysRecommendation.score)}</span>
              {' · '}Load risk: <span className="font-medium text-gray-200">{todaysRecommendation.loadRiskLabel}</span>
            </p>
          </>
        ) : (
          null
        )}
      </div>
    </section>
  );
}

function AnalyticsView({ playerDataset }: { playerDataset: TeamPlayerDataset }) {
  const latestSleep = playerDataset.analytics.sleepQualityAndTiming[playerDataset.analytics.sleepQualityAndTiming.length - 1];
  const sleepTimingNote = latestSleep
    ? `Latest timing: asleep ${latestSleep.bedTime}, woke ${latestSleep.wakeTime}.`
    : undefined;

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <PlayerAnalyticsChart
          graphNumber={1}
          title="Readiness Score Trend"
          data={playerDataset.analytics.readinessTrend}
          leftDomain={[0, 100]}
          series={[{ dataKey: 'readinessScore', name: 'Readiness Score', color: 'var(--metric-readiness)' }]}
        />
        <PlayerAnalyticsChart
          graphNumber={2}
          title="Energy vs Fatigue vs Acute Training Load"
          data={playerDataset.analytics.energyFatigueLoad}
          leftDomain={[0, 950]}
          rightDomain={[0, 10]}
          series={[
            {
              dataKey: 'acuteTrainingLoad',
              name: 'Acute Training Load',
              color: 'var(--metric-load)',
              type: 'bar',
              yAxisId: 'left',
            },
            { dataKey: 'energy', name: 'Energy', color: 'var(--metric-energy)', yAxisId: 'right' },
            { dataKey: 'fatigue', name: 'Fatigue', color: 'var(--metric-fatigue)', yAxisId: 'right' },
          ]}
        />
        <PlayerAnalyticsChart
          graphNumber={3}
          title="Sleep Time vs Sleep Quality vs Sleep Score"
          data={playerDataset.analytics.sleepQualityAndTiming}
          leftDomain={[0, 10]}
          rightDomain={[0, 100]}
          footerNote={sleepTimingNote}
          series={[
            { dataKey: 'sleepHours', name: 'Sleep Time (hours)', color: 'var(--metric-sleep-time)', type: 'bar', yAxisId: 'left' },
            { dataKey: 'sleepQualityScore', name: 'Sleep Quality', color: 'var(--metric-sleep-quality)', yAxisId: 'right' },
            { dataKey: 'sleepScore', name: 'Sleep Score', color: 'var(--metric-sleep-score)', yAxisId: 'right' },
          ]}
        />
        <PlayerAnalyticsChart
          graphNumber={4}
          title="Stress vs Sleep Score"
          data={playerDataset.analytics.stressVsSleepScore}
          leftDomain={[0, 100]}
          series={[
            { dataKey: 'stress', name: 'Stress', color: 'var(--metric-stress)' },
            { dataKey: 'sleepScore', name: 'Sleep Score', color: 'var(--metric-sleep-score)' },
          ]}
        />
        <div className="md:col-span-2">
          <PlayerAnalyticsChart
            graphNumber={5}
            title="Multi-Factor Inputs vs Readiness Score"
            data={playerDataset.analytics.multiFactorReadiness}
            leftDomain={[0, 100]}
            rightDomain={[0, 950]}
            interactiveLegend
            series={[
              {
                dataKey: 'acuteTrainingLoad',
                name: 'Acute Training Load',
                color: 'var(--metric-load)',
                type: 'bar',
                yAxisId: 'right',
              },
              { dataKey: 'readinessScore', name: 'Readiness Score', color: 'var(--metric-readiness)' },
              { dataKey: 'sleepScore', name: 'Sleep Score', color: 'var(--metric-sleep-score)' },
              { dataKey: 'energyScore', name: 'Energy', color: 'var(--metric-energy)' },
              { dataKey: 'fatigueScore', name: 'Fatigue', color: 'var(--metric-fatigue)' },
              { dataKey: 'stressScore', name: 'Stress', color: 'var(--metric-stress)' },
              { dataKey: 'loadScore', name: 'Load Score', color: 'var(--metric-load-score)' },
            ]}
          />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <NotesSection title="Wellness Notes" emptyLabel="No wellness notes yet." notes={playerDataset.wellnessNotes} />
        <NotesSection title="Training Notes" emptyLabel="No training notes yet." notes={playerDataset.trainingNotes} />
      </div>
    </div>
  );
}

function getFilteredPlayerAnalytics(analytics: PlayerAnalyticsData, historyRange: AnalyticsHistoryRange, sessionDates?: Set<string>): PlayerAnalyticsData {
  const minDateTime = getHistoryMinDateTime([
    analytics.readinessTrend,
    analytics.energyFatigueLoad,
    analytics.sleepQualityAndTiming,
    analytics.stressVsSleepScore,
    analytics.multiFactorReadiness,
  ], historyRange);
  const filter = <T extends { date: string }>(points: T[]) => filterAnalyticsPoints(points, minDateTime).filter((point) => !sessionDates || sessionDates.has(point.date));

  return {
    readinessTrend: filter(analytics.readinessTrend),
    energyFatigueLoad: filter(analytics.energyFatigueLoad),
    sleepQualityAndTiming: filter(analytics.sleepQualityAndTiming),
    stressVsSleepScore: filter(analytics.stressVsSleepScore),
    multiFactorReadiness: filter(analytics.multiFactorReadiness),
  };
}

const analyticsLegendItems = [
  'Readiness trend',
  'Energy vs fatigue vs acute load',
  'Sleep timing and sleep quality',
  'Stress vs sleep score',
  'Multi-factor readiness inputs',
];

function DailyWellnessStatusStrip({
  completedToday,
  isChecking,
}: {
  completedToday: boolean;
  isChecking: boolean;
}) {
  if (isChecking) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.12)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-3 py-2 text-xs text-gray-300">
        <Loader2 size={14} className="shrink-0 animate-spin text-gray-400" />
        <span className="font-semibold uppercase tracking-wide">Checking wellness...</span>
      </div>
    );
  }

  const Icon = completedToday ? CheckCircle2 : XCircle;
  const toneClass = 'border-white/10 bg-white/[0.04] text-gray-300';

  return (
    <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${toneClass}`}>
      <Icon size={14} className={`shrink-0 ${completedToday ? 'text-[var(--status-green)]' : 'text-[var(--status-orange)]'}`} />
      <span className="font-semibold uppercase tracking-wide">
        Daily wellness: {completedToday ? 'Completed today' : 'Not completed today'}
      </span>
    </div>
  );
}

function CalendarView({
  playerDataset,
  teamPlayerIds,
  editingEvent,
  editingInstanceDate,
  editingSourceEventIds,
  onEventCreated,
  onEditEvent,
  onCancelEdit,
  eventTypeColors,
}: {
  playerDataset: TeamPlayerDataset;
  teamPlayerIds: string[];
  editingEvent: TeamPlayerDataset['calendarEvents'][number] | null;
  editingInstanceDate: string | null;
  editingSourceEventIds: string[];
  onEventCreated: () => void;
  onEditEvent: (occurrence: SelectedOccurrence) => void;
  onCancelEdit: () => void;
  eventTypeColors: Record<string, string>;
}) {
  const [attendanceTarget, setAttendanceTarget] = useState<AttendanceEventTarget | null>(null);
  const targetFor = ({ event, instanceDate }: SelectedOccurrence) => getCoachAttendanceTargetFromPlayerCalendarEvent(event, instanceDate);

  return (
    <>
      <PlayerCalendar
        events={playerDataset.calendarEvents}
        eventTypeColors={eventTypeColors}
        className="xl:h-[760px]"
        onEditEvent={onEditEvent}
        attendanceAction={{
          isAvailable: occurrence => Boolean(targetFor(occurrence)),
          onOpen: occurrence => setAttendanceTarget(targetFor(occurrence)),
        }}
      />
      <IndividualEventCreator
        playerId={playerDataset.player.id}
        playerName={playerDataset.player.name}
        teamId={playerDataset.player.teamId}
        teamPlayerIds={teamPlayerIds}
        editingEvent={editingEvent}
        editingInstanceDate={editingInstanceDate}
        editingSourceEventIds={editingSourceEventIds}
        onCancelEdit={onCancelEdit}
        onSaved={onEventCreated}
      />
      {attendanceTarget && <CoachAttendanceModal target={attendanceTarget} onClose={() => setAttendanceTarget(null)} />}
    </>
  );
}

export function PlayersPage() {
  const { selectedTeam } = useCoachTeam();
  const { customEventTypes } = useData();
  const [viewMode, setViewMode] = useState<PlayerViewMode>('sheet');
  const [historyRange, setHistoryRange] = useAnalyticsHistoryRange();
  const [sessionsOnly, setSessionsOnly] = usePersistedState<boolean>('lodario:coach-analytics:sessions-only', false);
  const [teamPlayers, setTeamPlayers] = useState<TeamPlayerDataset[]>([]);
  const [isLoadingPlayers, setIsLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = usePersistedState<string>('lodario:coach-players:selected-player', '');
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingInstanceDate, setEditingInstanceDate] = useState<string | null>(null);
  const eventTypeColors = useMemo(
    () => getCoachEventTypeColors(customEventTypes),
    [customEventTypes]
  );

  useEffect(() => {
    let isMounted = true;

    const loadPlayers = async () => {
      if (!selectedTeam.id) {
        if (!isMounted) return;
        setTeamPlayers([]);
        setPlayersError(null);
        setIsLoadingPlayers(false);
        return;
      }

      setIsLoadingPlayers(true);
      setPlayersError(null);
      const { data, error } = await loadRealTeamPlayerDatasets(selectedTeam.id);
      if (!isMounted) return;

      if (error) {
        setTeamPlayers([]);
        setPlayersError(error);
        setIsLoadingPlayers(false);
        return;
      }

      setTeamPlayers(data);
      setIsLoadingPlayers(false);
    };

    void loadPlayers();

    return () => {
      isMounted = false;
    };
  }, [selectedTeam.id, refreshVersion]);

  useEffect(() => {
    const selectedPlayerStillExists = teamPlayers.some((dataset) => dataset.player.id === selectedPlayerId);
    if (!selectedPlayerStillExists) {
      setSelectedPlayerId(teamPlayers[0]?.player.id ?? '');
    }
  }, [selectedPlayerId, setSelectedPlayerId, teamPlayers]);

  const selectedPlayerDataset = useMemo(() => {
    return teamPlayers.find((dataset) => dataset.player.id === selectedPlayerId) ?? teamPlayers[0];
  }, [selectedPlayerId, teamPlayers]);
  const filteredSelectedPlayerDataset = useMemo(() => {
    if (!selectedPlayerDataset) return undefined;
    return {
      ...selectedPlayerDataset,
      analytics: getFilteredPlayerAnalytics(selectedPlayerDataset.analytics, historyRange, sessionsOnly ? getSessionDateKeys(selectedPlayerDataset.analytics, teamPlayers.flatMap((player) => player.calendarEvents), selectedTeam.id) : undefined),
    };
  }, [historyRange, selectedPlayerDataset, sessionsOnly, teamPlayers, selectedTeam.id]);
  const editingEvent = useMemo(() => {
    if (!editingEventId) return null;
    return teamPlayers.flatMap((dataset) => dataset.calendarEvents).find((event) => event.id === editingEventId) ?? null;
  }, [editingEventId, teamPlayers]);
  const editingSourceEventIds = useMemo(() => {
    if (!editingEvent) return [];
    if (editingEvent.sourceEventGroupId) {
      return teamPlayers
        .flatMap((dataset) => dataset.calendarEvents)
        .filter((event) => event.coachManaged && event.sourceEventGroupId === editingEvent.sourceEventGroupId)
        .map((event) => event.id);
    }
    return [editingEvent.id];
  }, [editingEvent, teamPlayers]);
  const teamPlayerIds = useMemo(() => teamPlayers.map((dataset) => dataset.player.id), [teamPlayers]);

  if (!selectedTeam.id) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">Players</h1>
          <p className="mt-2 text-sm text-gray-400">Create or select a team first, then share its invite code with players.</p>
        </header>
      </div>
    );
  }

  if (isLoadingPlayers && !selectedPlayerDataset) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">Players</h1>
          <p className="mt-2 text-sm text-gray-400">Loading players for {selectedTeam.name}...</p>
        </header>
      </div>
    );
  }

  if (playersError) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">Players</h1>
          <p className="mt-2 text-sm text-[var(--status-red)]">{playersError}</p>
        </header>
      </div>
    );
  }

  if (!selectedPlayerDataset) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">Players</h1>
          <p className="mt-2 text-sm text-gray-400">No players have joined {selectedTeam.name} yet.</p>
          <p className="mt-2 text-xs text-gray-500">
            Share the team invite code from Teams. Player wellness, training, and calendar data appears after they join and start logging.
          </p>
        </header>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Players</h1>
          <p className="mt-2 text-xs font-medium text-gray-400">
            Selected team: {selectedTeam.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'analytics' ? (
            <>
              <AnalyticsHistorySelect value={historyRange} onChange={setHistoryRange} />
              <SessionsOnlyToggle value={sessionsOnly} onChange={setSessionsOnly} />
            </>
          ) : null}
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-300">View:</span>
            <PlayerViewToggle value={viewMode} onChange={setViewMode} />
          </div>
        </div>
      </header>

      {viewMode === 'sheet' ? (
        <PlayerSheetView
          players={teamPlayers}
          onAttendanceUpdated={() => setRefreshVersion((version) => version + 1)}
        />
      ) : (
        <>
          <section className="flex justify-start">
            <PlayerSelectorDropdown
              players={teamPlayers}
              selectedPlayerId={selectedPlayerId}
              onSelectPlayer={setSelectedPlayerId}
            />
          </section>

          <div
            className={`grid ${
              viewMode === 'calendar'
                ? 'gap-4 xl:grid-cols-[250px_minmax(0,1fr)_340px] xl:items-stretch'
                : 'gap-5 xl:grid-cols-[260px_minmax(0,1fr)] xl:items-start'
            }`}
          >
            <div className="flex min-w-0 flex-col gap-4">
              <PlayerProfileCard player={selectedPlayerDataset.player} teamName={selectedTeam.name} />
              <DailyWellnessStatusStrip
                completedToday={selectedPlayerDataset.dailyWellness.completedToday}
                isChecking={isLoadingPlayers}
              />
              {viewMode === 'analytics' ? (
                <InjuryStatusCard
                  injuryStatus={selectedPlayerDataset.injuryStatus}
                  todaysGuidance={selectedPlayerDataset.todaysGuidance}
                  todaysRecommendation={selectedPlayerDataset.todaysRecommendation}
                />
              ) : null}
              {viewMode === 'analytics' ? (
                <PlayerAnalyticsLegend items={analyticsLegendItems} />
              ) : null}
              {viewMode === 'calendar' ? <WellnessMetricsPanel metrics={selectedPlayerDataset.wellness} /> : null}
            </div>
            {viewMode === 'analytics' ? (
              <AnalyticsView playerDataset={filteredSelectedPlayerDataset ?? selectedPlayerDataset} />
            ) : (
              <CalendarView
                playerDataset={selectedPlayerDataset}
                teamPlayerIds={teamPlayerIds}
                editingEvent={editingEvent}
                editingInstanceDate={editingInstanceDate}
                editingSourceEventIds={editingSourceEventIds}
                onEditEvent={(occurrence) => {
                  setEditingEventId(occurrence.event.id);
                  setEditingInstanceDate(occurrence.instanceDate);
                }}
                onCancelEdit={() => {
                  setEditingEventId(null);
                  setEditingInstanceDate(null);
                }}
                onEventCreated={() => {
                  setRefreshVersion((version) => version + 1);
                }}
                eventTypeColors={eventTypeColors}
              />
            )}
          </div>
        </>
      )}

    </div>
  );
}
