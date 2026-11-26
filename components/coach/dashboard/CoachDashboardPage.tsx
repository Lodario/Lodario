'use client';

import { useData } from '@/lib/DataContext';
import { useAuth } from '@/lib/AuthContext';
import { getCoachEventTypeColors } from '@/lib/coach/calendarAppearance';
import { resolveCalendarOccurrence } from '@/lib/calendar/events';
import Link from 'next/link';
import { type MouseEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { addDays, format, isValid, parseISO } from 'date-fns';
import {
  ArrowUpRight,
  ChevronRight,
  ClipboardCheck,
  X,
} from 'lucide-react';
import { CoachAttendanceModal } from '@/components/coach/attendance/CoachAttendanceModal';
import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { TeamCalendar } from '@/components/coach/calendar/TeamCalendar';
import { DashboardUpdates } from '@/components/coach/dashboard/DashboardUpdates';
import type { TeamCalendarItem } from '@/components/coach/calendar/types';
import {
  type AttendanceEventTarget,
  getCoachAttendanceTargetFromTeamItem,
} from '@/lib/calendar/attendance';
import { useCoachAllTeamsCalendarItems, useCoachTeamInjuryAlerts, useCoachTeamProfileAverages } from '@/lib/coach/teamInsights';
import { useCoachTeam } from '@/lib/coach/selectedTeam';
import { usePersistedState } from '@/lib/usePersistedState';

interface TeamStatusBadge {
  label: string;
  className: string;
}

interface TeamCardData {
  id: string;
  name: string;
  code: string;
  players: number | null;
  readinessPlayers: number;
  loadPlayers: number;
  averageReadiness: number | null;
  averageLoad: number | null;
  statusBadge: TeamStatusBadge;
}

interface UpcomingActivity {
  readKey: string;
  teamId: string;
  title: string;
  type: string;
  startsAt: string;
  instanceDate: string;
  item: TeamCalendarItem;
}

interface DashboardAlert {
  id: string;
  readKey: string;
  teamName: string;
  message: string;
  metaItems?: string[];
  toneClass: string;
  sortKey: number;
}

function getUpcomingActivities(items: TeamCalendarItem[], now: Date): UpcomingActivity[] {
  const today = format(now, 'yyyy-MM-dd');
  const activities: UpcomingActivity[] = [];
  for (const item of items) {
    if (item.isDraft) continue;
    const recurring = Boolean(item.recurrence && item.recurrence !== 'none');
    const firstDate = item.startDate ?? item.date;
    let date = parseISO((recurring || item.kind === 'task') && firstDate < today ? today : firstDate);
    if (!isValid(date)) continue;

    // A monthly series can go a full month between dates. Each exclusion can postpone it by another cycle.
    const attempts = (recurring ? 32 : 1) * (1 + (item.excludedDates?.length ?? 0)) + (item.kind === 'task' ? 1 : 0);
    const lastDate = recurring ? item.recurrenceEndDate : item.endDate ?? item.date;
    for (let i = 0; i < attempts; i++, date = addDays(date, 1)) {
      const instanceDate = format(date, 'yyyy-MM-dd');
      if (lastDate && instanceDate > lastDate) break;
      const occurrence = resolveCalendarOccurrence({ ...item, eventTypeId: item.eventTypeId ?? item.type }, instanceDate);
      if (!occurrence) continue;
      const startsAt = `${instanceDate}T${occurrence.startTime}:00`;
      const start = parseISO(startsAt);
      const endDate = !recurring && item.kind !== 'task' ? lastDate ?? instanceDate : instanceDate;
      let end = parseISO(`${endDate}T${occurrence.endTime}:00`);
      if (end < start) end = addDays(end, 1);
      if (end < now) continue;
      activities.push({
        item,
        readKey: `${item.teamId}:${item.id}:${startsAt}`,
        teamId: item.teamId,
        title: occurrence.title,
        type: item.type,
        startsAt,
        instanceDate,
      });
      break;
    }
  }
  return activities.sort((first, second) => first.startsAt.localeCompare(second.startsAt));
}

const stableStatusBadge: TeamStatusBadge = {
  label: 'No Data',
  className: 'border-[rgba(var(--design-neutral-rgb,255,255,255),0.22)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] text-gray-200',
};

const liveStatusBadge: TeamStatusBadge = {
  label: 'Live',
  className: 'border-white/10 bg-white/[0.04] text-gray-300',
};

const DISMISSED_ALERT_IDS_STORAGE_KEY = 'lodario:coach-dashboard:dismissed-alert-ids';
const EMPTY_DISMISSED_ALERT_IDS: string[] = [];

function normalizeDismissedAlertIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return Array.from(
    new Set(
      value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    )
  );
}

function stringArraysMatch(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((item, index) => item === second[index]);
}

export function CoachDashboardPage() {
  const { customEventTypes } = useData();
  const { user } = useAuth();
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const readStoragePrefix = `lodario:coach-dashboard:seen:${user?.id ?? 'guest'}`;
  const eventTypeColors = useMemo(() => getCoachEventTypeColors(customEventTypes), [customEventTypes]);
  const { teams, selectedTeam, selectedTeamId, setSelectedTeamId } = useCoachTeam();
  const [attendanceModalTarget, setAttendanceModalTarget] = useState<AttendanceEventTarget | null>(null);
  const teamIds = useMemo(() => teams.map((team) => team.id), [teams]);
  const { averagesByTeamId: profileAveragesByTeamId, isLoading: isLoadingPlayerCounts, error: playerCountError } = useCoachTeamProfileAverages(teamIds);
  const { items: allTeamsCalendarItems, isLoading: isLoadingCalendarItems, error: calendarItemsError } = useCoachAllTeamsCalendarItems(teams);
  const { alerts: injuryAlerts, isLoading: isLoadingInjuryAlerts, error: injuryAlertsError } = useCoachTeamInjuryAlerts(teams);
  const [storedDismissedAlertIds, setStoredDismissedAlertIds] = usePersistedState<unknown>(
    DISMISSED_ALERT_IDS_STORAGE_KEY,
    EMPTY_DISMISSED_ALERT_IDS,
    { storage: 'local' }
  );
  const dismissedAlertIds = useMemo(() => normalizeDismissedAlertIds(storedDismissedAlertIds), [storedDismissedAlertIds]);

  useEffect(() => {
    if (!Array.isArray(storedDismissedAlertIds) || !stringArraysMatch(storedDismissedAlertIds, dismissedAlertIds)) {
      setStoredDismissedAlertIds(dismissedAlertIds);
    }
  }, [dismissedAlertIds, setStoredDismissedAlertIds, storedDismissedAlertIds]);

  const teamCards = useMemo<TeamCardData[]>(() => {
    return teams.map((team) => ({
      ...team,
      players: Object.prototype.hasOwnProperty.call(profileAveragesByTeamId, team.id)
        ? profileAveragesByTeamId[team.id]?.players ?? 0
        : null,
      readinessPlayers: profileAveragesByTeamId[team.id]?.readinessPlayers ?? 0,
      loadPlayers: profileAveragesByTeamId[team.id]?.loadPlayers ?? 0,
      averageReadiness: profileAveragesByTeamId[team.id]?.averageReadiness ?? null,
      averageLoad: profileAveragesByTeamId[team.id]?.averageLoad ?? null,
      statusBadge:
        profileAveragesByTeamId[team.id]?.averageReadiness != null || profileAveragesByTeamId[team.id]?.averageLoad != null
          ? liveStatusBadge
          : stableStatusBadge,
    }));
  }, [teams, profileAveragesByTeamId]);

  const todaySummary = useMemo(() => {
    const totalPlayers = teamCards.reduce((sum, team) => sum + (team.players ?? 0), 0);
    const hasUnknownPlayerCounts = teamCards.some((team) => team.players === null);
    const readinessPlayers = teamCards.reduce((sum, team) => sum + team.readinessPlayers, 0);
    const loadPlayers = teamCards.reduce((sum, team) => sum + team.loadPlayers, 0);
    const averageReadiness =
      readinessPlayers > 0
        ? teamCards.reduce((sum, team) => sum + (team.averageReadiness ?? 0) * team.readinessPlayers, 0) / readinessPlayers
        : null;
    const averageLoad =
      loadPlayers > 0
        ? teamCards.reduce((sum, team) => sum + (team.averageLoad ?? 0) * team.loadPlayers, 0) / loadPlayers
        : null;

    return {
      totalTeams: teamCards.length,
      totalPlayers,
      hasUnknownPlayerCounts,
      averageReadiness,
      averageLoad,
    };
  }, [teamCards]);

  const teamNameById = useMemo(() => {
    return new Map(teams.map((team) => [team.id, team.name]));
  }, [teams]);

  const upcomingActivities = useMemo(() => getUpcomingActivities(allTeamsCalendarItems, new Date()), [allTeamsCalendarItems]);

  const openAttendance = (item: TeamCalendarItem, instanceDate: string) => {
    const target = getCoachAttendanceTargetFromTeamItem(item, instanceDate);
    if (target) setAttendanceModalTarget(target);
  };

  const recentAlerts = useMemo<DashboardAlert[]>(() => {
    const alerts: DashboardAlert[] = [];
    const todaySortKey = parseISO(todayKey).getTime();

    injuryAlerts.forEach((injuryAlert) => {
      const statusLabel =
        injuryAlert.source === 'wellness' || injuryAlert.source === 'training'
          ? injuryAlert.isCurrent
            ? injuryAlert.source === 'wellness'
              ? 'Current morning wellness injury'
              : 'Current training injury'
            : injuryAlert.source === 'wellness'
              ? 'Recent morning wellness injury'
              : 'Recent training injury'
            : injuryAlert.status === 'active'
              ? 'Active injury'
              : 'Recovering injury';
      alerts.push({
        id: `${injuryAlert.id}-injury`,
        readKey: `${injuryAlert.teamId}:${injuryAlert.id}-injury`,
        teamName: teamNameById.get(injuryAlert.teamId) ?? 'Unknown Team',
        message: `${statusLabel}: ${injuryAlert.playerName} - ${injuryAlert.description}`,
        metaItems: [
          injuryAlert.reportedAgo,
          ...(injuryAlert.isCurrent ? [] : ['latest status is healthy']),
        ],
        toneClass: injuryAlert.isCurrent ? 'text-[var(--status-red)]' : 'text-[var(--status-orange)]',
        sortKey: new Date(injuryAlert.createdAt).getTime(),
      });
    });

    teamCards.forEach((team) => {
      if (team.averageReadiness != null && team.averageReadiness < 70) {
        const readiness = Math.round(team.averageReadiness);
        alerts.push({
          id: `${team.id}-readiness`,
          readKey: `${team.id}-readiness:${todayKey}:${readiness}`,
          teamName: team.name,
          message: `Low readiness average (${readiness}%).`,
          toneClass: 'text-[var(--status-red)]',
          sortKey: todaySortKey,
        });
      }

      if (team.averageLoad != null && team.averageLoad > 700) {
        const load = Math.round(team.averageLoad);
        alerts.push({
          id: `${team.id}-load`,
          readKey: `${team.id}-load:${todayKey}:${load}`,
          teamName: team.name,
          message: `High seven-day training load (${load}).`,
          toneClass: 'text-[var(--status-orange)]',
          sortKey: todaySortKey,
        });
      }
    });

    return alerts.sort((first, second) => second.sortKey - first.sortKey);
  }, [injuryAlerts, teamCards, teamNameById, todayKey]);

  const visibleRecentAlerts = useMemo(() => {
    const dismissedIds = new Set(dismissedAlertIds);
    return recentAlerts.filter((alert) => !dismissedIds.has(alert.id));
  }, [dismissedAlertIds, recentAlerts]);

  const handleDismissAlert = useCallback((
    alertId: string,
    event: MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setStoredDismissedAlertIds((current: unknown) => {
      const nextIds = normalizeDismissedAlertIds(current);
      return nextIds.includes(alertId) ? nextIds : [...nextIds, alertId];
    });
  }, [setStoredDismissedAlertIds]);

  if (isLoadingPlayerCounts || isLoadingCalendarItems || isLoadingInjuryAlerts) {
    return <AppLoadingScreen />;
  }

  return (
    <div className="coach-dashboard mx-auto w-full max-w-7xl space-y-6">
      <header className="glass-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Coach Dashboard</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">Welcome back, Coach.</h1>
            {playerCountError ? <p className="mt-2 text-xs text-[var(--status-red)]">Unable to load player totals: {playerCountError}</p> : null}
            {calendarItemsError ? <p className="mt-2 text-xs text-[var(--status-red)]">Unable to load team calendar: {calendarItemsError}</p> : null}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] px-2.5 py-1 font-medium text-gray-300">
                {todaySummary.totalTeams} teams
              </span>
              <span className="rounded-full border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] px-2.5 py-1 font-medium text-gray-300">
                {todaySummary.hasUnknownPlayerCounts ? 'Player totals unavailable' : `${todaySummary.totalPlayers} players`}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-gray-300">
                Avg readiness {todaySummary.averageReadiness == null ? '--' : `${Math.round(todaySummary.averageReadiness)}%`}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-gray-300">
                Average Load (7 days) {todaySummary.averageLoad == null ? '--' : Math.round(todaySummary.averageLoad)}
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-medium text-gray-300">
                Selected team: {selectedTeam.name}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-4 py-3 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Today</p>
            <p className="mt-1 text-sm font-semibold text-white">{format(new Date(), 'EEEE, MMM d')}</p>
          </div>
        </div>
      </header>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-300">All Teams Summary</h2>
          <Link
            href="/coach/teams"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-300 transition-colors hover:text-white"
          >
            Open teams
            <ChevronRight size={14} />
          </Link>
        </div>

        {teamCards.length === 0 ? (
          <div className="glass-card p-4 text-sm text-gray-300">
            <p>No teams available yet.</p>
            <p className="mt-2 text-xs text-gray-500">Create a team from Teams, then share its invite code with players.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {teamCards.map((team) => (
              <article
                key={team.id}
                data-selected={team.id === selectedTeamId}
                className={`dashboard-team-card glass-card p-4 transition-colors ${
                  team.id === selectedTeamId
                    ? 'border-[rgba(var(--accent-primary-rgb),0.42)] bg-[rgba(var(--accent-primary-rgb),0.08)]'
                    : 'hover:border-[rgba(var(--design-neutral-rgb,255,255,255),0.2)] hover:bg-[rgba(var(--surface-elevated-rgb),0.92)]'
                }`}
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{team.name}</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide text-gray-400">{team.code}</p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${team.statusBadge.className}`}>
                    {team.statusBadge.label}
                  </span>
                </div>

                <dl className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-gray-300">Players</dt>
                    <dd className="font-semibold text-white">{team.players ?? '--'}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-gray-300">Avg readiness</dt>
                    <dd className="font-semibold text-[var(--metric-readiness)]">
                      {team.averageReadiness == null ? '--' : `${Math.round(team.averageReadiness)}%`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-gray-300" title="Total seven-day training load divided by all players on the team.">
                      Average Load (7 days)
                    </dt>
                    <dd className="font-semibold text-[var(--metric-load)]">
                      {team.averageLoad == null ? '--' : Math.round(team.averageLoad)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTeamId(team.id)}
                    className="dashboard-team-select rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.16)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[rgba(var(--design-neutral-rgb,255,255,255),0.1)]"
                  >
                    {team.id === selectedTeamId ? 'Selected' : 'Select Team'}
                  </button>
                  <Link
                    href="/coach/overview"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gray-300 transition-colors hover:text-white"
                  >
                    View team
                    <ArrowUpRight size={12} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.92fr)] xl:items-start">
        <section className="glass-card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Cross-Team Upcoming Activities</h2>

            </div>
            <Link
              href="/coach/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-gray-300 transition-colors hover:text-white"
            >
              Open calendar
              <ChevronRight size={14} />
            </Link>
          </div>

          {upcomingActivities.length === 0 ? (
            <div className="rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)] px-3.5 py-3 text-sm text-gray-300">
              No upcoming activities.
            </div>
          ) : (
            <DashboardUpdates
              key={readStoragePrefix}
              items={upcomingActivities}
              label="upcoming activities"
              storageKey={`${readStoragePrefix}:activities`}
              renderItem={activity => (
                <article
                  className="rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)] px-3.5 py-3"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{activity.title}</p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        {teamNameById.get(activity.teamId) ?? 'Unknown Team'} - {format(parseISO(activity.startsAt), 'EEE, MMM d - h:mm a')}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-[rgba(var(--accent-secondary-rgb),0.35)] bg-[rgba(var(--accent-secondary-rgb),0.12)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-secondary)]">
                        {activity.type}
                      </span>
                      {getCoachAttendanceTargetFromTeamItem(activity.item, activity.instanceDate) ? (
                        <button
                          type="button"
                          onClick={() => openAttendance(activity.item, activity.instanceDate)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(var(--accent-primary-rgb),0.38)] bg-[rgba(var(--accent-primary-rgb),0.12)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-primary)] transition-colors hover:bg-[rgba(var(--accent-primary-rgb),0.18)]"
                        >
                          <ClipboardCheck size={12} />
                          Attendance
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              )}
            />
          )}
        </section>

        <section className="glass-card p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-white">Recent Alerts</h2>

          </div>
          {injuryAlertsError ? <p className="mb-2 text-xs text-[var(--status-red)]">Unable to load injury alerts: {injuryAlertsError}</p> : null}
          {visibleRecentAlerts.length === 0 ? (
            <div className="rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)] px-3.5 py-3 text-sm text-gray-300">
              No recent alerts.
            </div>
          ) : (
            <DashboardUpdates
              key={readStoragePrefix}
              items={visibleRecentAlerts}
              label="recent alerts"
              storageKey={`${readStoragePrefix}:alerts`}
              renderItem={alert => (
                <article
                  className="dashboard-alert-item relative rounded-xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)] px-3.5 py-3 pr-10"
                >
                  <button
                    type="button"
                    aria-label="Dismiss alert"
                    onClick={(event) => handleDismissAlert(alert.id, event)}
                    className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] hover:text-white focus:outline-none focus:ring-2 focus:ring-[rgba(var(--accent-secondary-rgb),0.45)]"
                  >
                    <X size={14} />
                  </button>
                  <p className="text-sm font-semibold text-white">{alert.teamName}</p>
                  <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <p className={`min-w-0 flex-1 text-xs ${alert.toneClass}`}>{alert.message}</p>
                    {alert.metaItems && alert.metaItems.length > 0 ? (
                      <div className="flex shrink-0 flex-wrap gap-1.5 sm:max-w-[45%] sm:justify-end">
                        {alert.metaItems.map((item) => (
                          <span
                            key={item}
                            className={`rounded-full border border-[rgba(var(--design-neutral-rgb,255,255,255),0.14)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-2 py-0.5 text-[10px] font-semibold ${alert.toneClass}`}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              )}
            />
          )}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">All Teams Calendar</h2>
          </div>
          <Link
            href="/coach/calendar"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-300 transition-colors hover:text-white"
          >
            Open full calendar
            <ChevronRight size={14} />
          </Link>
        </div>

        <TeamCalendar
          attendanceAction={{
            isAvailable: (item, date) => Boolean(getCoachAttendanceTargetFromTeamItem(item, date)),
            onOpen: openAttendance,
          }}
          eventTypeColors={eventTypeColors}
          items={allTeamsCalendarItems}
          className="min-h-[560px] xl:h-[760px]"
        />
      </section>

      {attendanceModalTarget ? (
        <CoachAttendanceModal
          target={attendanceModalTarget}
          onClose={() => setAttendanceModalTarget(null)}
        />
      ) : null}
    </div>
  );
}
