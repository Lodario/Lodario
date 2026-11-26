'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { StorageService } from './storage';
import { useAuth } from './AuthContext';
import { UserProfile, WellnessLog, TrainingLog, CalendarEvent, CalendarEventColorOverride, CustomEventType, InjuryRecord } from './types';
import { supabase } from './supabase';
import { PUBLIC_BETA_FEATURES } from './betaScope.mjs';

interface DataContextType {
  profile: UserProfile | null;
  wellnessLogs: Record<string, WellnessLog>;
  trainingLogs: TrainingLog[];
  calendarEvents: CalendarEvent[];
  calendarEventColorOverrides: CalendarEventColorOverride[];
  customEventTypes: CustomEventType[];
  injuries: InjuryRecord[];
  
  saveProfile: (profile: UserProfile) => void;
  saveProfileAsync: (profile: UserProfile) => Promise<void>;
  saveWellnessLog: (log: WellnessLog) => Promise<void>;
  saveTrainingLog: (log: TrainingLog) => Promise<void>;
  deleteTrainingLog: (logId: string) => void;
  refreshCalendarEvents: () => Promise<void>;
  saveCalendarEvent: (event: CalendarEvent) => void;
  deleteCalendarEvent: (eventId: string) => void;
  saveCalendarEventColorOverride: (override: CalendarEventColorOverride) => void;
  saveCustomEventType: (type: CustomEventType) => void;
  deleteCustomEventType: (typeId: string) => void;
  saveInjury: (injury: InjuryRecord) => void;
  isLoading: boolean;
}

const defaultContext: DataContextType = {
  profile: null,
  wellnessLogs: {},
  trainingLogs: [],
  calendarEvents: [],
  calendarEventColorOverrides: [],
  customEventTypes: [],
  injuries: [],
  saveProfile: () => {},
  saveProfileAsync: async () => {},
  saveWellnessLog: async () => {},
  saveTrainingLog: async () => {},
  deleteTrainingLog: () => {},
  refreshCalendarEvents: async () => {},
  saveCalendarEvent: () => {},
  deleteCalendarEvent: () => {},
  saveCalendarEventColorOverride: () => {},
  saveCustomEventType: () => {},
  deleteCustomEventType: () => {},
  saveInjury: () => {},
  isLoading: true,
};

const DataContext = createContext<DataContextType>(defaultContext);

export const useData = () => useContext(DataContext);

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const { user, userRole } = useAuth();
  const userId = user?.id;
  const activeUserId = useRef(userId);
  activeUserId.current = userId;
  const profileWrites = useRef<Promise<void>>(Promise.resolve());

  const [data, setData] = useState<Omit<DataContextType, 'saveProfile' | 'saveProfileAsync' | 'saveWellnessLog' | 'saveTrainingLog' | 'deleteTrainingLog' | 'refreshCalendarEvents' | 'saveCalendarEvent' | 'deleteCalendarEvent' | 'saveCalendarEventColorOverride' | 'saveCustomEventType' | 'deleteCustomEventType' | 'saveInjury'>>({
    profile: null,
    wellnessLogs: {},
    trainingLogs: [],
    calendarEvents: [],
    calendarEventColorOverrides: [],
    customEventTypes: [],
    injuries: [],
    isLoading: true,
  });

  // Load all data from Supabase when the user is authenticated
  useEffect(() => {
    if (!userId) {
      setData({
        profile: null,
        wellnessLogs: {},
        trainingLogs: [],
        calendarEvents: [],
        calendarEventColorOverrides: [],
        customEventTypes: [],
        injuries: [],
        isLoading: false,
      });
      return;
    }

    let active = true;
    const loadData = async () => {
      setData(prev => ({ ...prev, isLoading: true }));

      const { data: restricted } = PUBLIC_BETA_FEATURES.guardianAndMinorAccounts
        ? await supabase.rpc('player_is_guardian_restricted', { p_player_id: userId })
        : { data: false };
      if (restricted === true) {
        const profile = await StorageService.getProfile();
        if (active) setData({ profile, wellnessLogs: {}, trainingLogs: [], calendarEvents: [], calendarEventColorOverrides: [], customEventTypes: [], injuries: [], isLoading: false });
        return;
      }

      const [profile, wellnessLogs, trainingLogs, calendarEvents, calendarEventColorOverrides, customEventTypes, injuries] = await Promise.all([
        StorageService.getProfile(),
        StorageService.getWellnessLogs(),
        StorageService.getTrainingLogs(),
        StorageService.getCalendarEvents({ syncTeamCalendar: userRole === 'player' }),
        StorageService.getCalendarEventColorOverrides(),
        StorageService.getCustomEventTypes(),
        StorageService.getInjuries(),
      ]);

      if (active) setData({
        profile,
        wellnessLogs,
        trainingLogs,
        calendarEvents,
        calendarEventColorOverrides,
        customEventTypes,
        injuries,
        isLoading: false,
      });
    };

    loadData();
    return () => { active = false; };
  }, [userId, userRole]);

  const refreshCalendarEvents = useCallback(async () => {
    if (!userId || userRole !== 'player') return;
    const calendarEvents = await StorageService.getCalendarEvents({ syncTeamCalendar: true });
    if (activeUserId.current === userId) setData(prev => ({ ...prev, calendarEvents }));
  }, [userId, userRole]);

  const saveProfile = useCallback((profile: UserProfile) => {
    if (!userId) return;
    const write = profileWrites.current.catch(() => {}).then(() =>
      StorageService.saveProfile(profile, { expectedUserId: userId }));
    profileWrites.current = write;
    void write.catch(() => { console.error('[storage] Profile save failed.'); });
    setData((prev) => ({ ...prev, profile }));
  }, [userId]);

  const saveProfileAsync = useCallback(async (profile: UserProfile) => {
    if (!userId) throw new Error('Please sign in again to save your profile.');
    if (activeUserId.current === userId) setData(prev => ({ ...prev, profile }));
    // Keep the queue in the provider so closing and reopening the form cannot race writes.
    const write = profileWrites.current.catch(() => {}).then(() =>
      StorageService.saveProfile(profile, { throwOnError: true, expectedUserId: userId }));
    profileWrites.current = write;
    await write;
  }, [userId]);

  const saveWellnessLog = useCallback(async (log: WellnessLog) => {
    await StorageService.saveWellnessLog(log);
    setData((prev) => ({
      ...prev,
      wellnessLogs: { ...prev.wellnessLogs, [log.date]: log },
    }));
  }, []);

  const saveTrainingLog = useCallback(async (log: TrainingLog) => {
    await StorageService.saveTrainingLog(log);
    setData((prev) => {
      const logs = [...prev.trainingLogs];
      const index = logs.findIndex((l) => l.id === log.id);
      if (index >= 0) logs[index] = log;
      else logs.push(log);
      return { ...prev, trainingLogs: logs };
    });
  }, []);

  const deleteTrainingLog = useCallback((logId: string) => {
    StorageService.deleteTrainingLog(logId);
    setData((prev) => ({
      ...prev,
      trainingLogs: prev.trainingLogs.filter((log) => log.id !== logId),
    }));
  }, []);

  const saveCalendarEvent = useCallback((event: CalendarEvent) => {
    StorageService.saveCalendarEvent(event);
    setData((prev) => {
      const events = [...prev.calendarEvents];
      const index = events.findIndex((e) => e.id === event.id);
      if (index >= 0) events[index] = event;
      else events.push(event);
      return { ...prev, calendarEvents: events };
    });
  }, []);

  const deleteCalendarEvent = useCallback((eventId: string) => {
    StorageService.deleteCalendarEvent(eventId);
    setData((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== eventId),
    }));
  }, []);

  const saveCalendarEventColorOverride = useCallback((override: CalendarEventColorOverride) => {
    StorageService.saveCalendarEventColorOverride(override).then((savedOverride) => {
      if (!savedOverride) return;
      setData((prev) => {
        const overrides = [...prev.calendarEventColorOverrides];
        const index = overrides.findIndex((candidate) => {
          if (savedOverride.scope !== candidate.scope) return false;
          if (savedOverride.scope === 'event') return savedOverride.eventId === candidate.eventId;
          if (savedOverride.scope === 'event_type') {
            return savedOverride.coachId === candidate.coachId && savedOverride.eventTypeId === candidate.eventTypeId;
          }
          return savedOverride.coachId === candidate.coachId;
        });
        if (index >= 0) overrides[index] = savedOverride;
        else overrides.push(savedOverride);
        return { ...prev, calendarEventColorOverrides: overrides };
      });
    });
  }, []);

  const saveCustomEventType = useCallback((type: CustomEventType) => {
    StorageService.saveCustomEventType(type);
    setData((prev) => {
      const types = [...prev.customEventTypes];
      const index = types.findIndex((t) => t.id === type.id);
      if (index >= 0) types[index] = type;
      else types.push(type);
      return { ...prev, customEventTypes: types };
    });
  }, []);

  const deleteCustomEventType = useCallback((typeId: string) => {
    StorageService.deleteCustomEventType(typeId);
    setData((prev) => ({
      ...prev,
      customEventTypes: prev.customEventTypes.filter((t) => t.id !== typeId),
    }));
  }, []);

  const saveInjury = useCallback((injury: InjuryRecord) => {
    StorageService.saveInjury(injury);
    setData((prev) => {
      const injuries = [...prev.injuries];
      const index = injuries.findIndex((i) => i.id === injury.id);
      if (index >= 0) injuries[index] = injury;
      else injuries.push(injury);
      return { ...prev, injuries: injuries };
    });
  }, []);

  return (
    <DataContext.Provider
      value={{
        ...data,
        saveProfile,
        saveProfileAsync,
        saveWellnessLog,
        saveTrainingLog,
        deleteTrainingLog,
        refreshCalendarEvents,
        saveCalendarEvent,
        deleteCalendarEvent,
        saveCalendarEventColorOverride,
        saveCustomEventType,
        deleteCustomEventType,
        saveInjury,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};
