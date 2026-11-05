'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../lib/DataContext';
import { Position, Priority, TrainingResource, WeeklyAvailability } from '../lib/types';
import { CalendarDays, Check, Dumbbell, Goal, Loader2, Target, UserRound } from 'lucide-react';
import { ProfileSection } from '@/components/ProfileSection';
import { useProfileAutosave } from '@/hooks/useProfileAutosave';
import { WeeklyAvailabilityGrid } from '@/components/WeeklyAvailabilityGrid';
import { TrainingResourcePicker } from '@/components/TrainingResourcePicker';
import { differenceInYears, parseISO } from 'date-fns';
import { joinTeamByCode } from '@/lib/teamMembership';
import { getPlayerDisplayNameValidationError, normalizePlayerDisplayName } from '@/lib/player-names';
import { getPlayerAgeState } from '@/lib/guardian/onboarding';
import { PUBLIC_BETA_FEATURES } from '@/lib/betaScope.mjs';

export function ProfileForm() {
  const { profile, saveProfileAsync } = useData();
  const { status, updateProfile, flush, retry } = useProfileAutosave(profile, saveProfileAsync);
  const initialized = useRef(false);

  const [displayName, setDisplayName] = useState<string>('');
  const [dateOfBirth, setDateOfBirth] = useState<string>('');
  const [dateOfBirthVerified, setDateOfBirthVerified] = useState(false);
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [teamCode, setTeamCode] = useState<string>('');
  const [positions, setPositions] = useState<Position[]>([]);
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [availability, setAvailability] = useState<WeeklyAvailability>({});
  const [resources, setResources] = useState<TrainingResource[]>([]);
  type ProfileField = 'displayName' | 'dateOfBirth' | 'heightCm' | 'weightKg';
  const [errors, setErrors] = useState<Partial<Record<ProfileField, string>>>({});
  const [teamJoinFeedback, setTeamJoinFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [joiningTeam, setJoiningTeam] = useState(false);
  const hasValidationErrors = Object.values(errors).some(Boolean);

  const availablePositions: Position[] = ['GK', 'CB', 'FB', 'CM', 'AM', 'W', 'ST'];
  const availablePriorities: Priority[] = [
    'Speed', 'Acceleration', 'Finishing', 'Dribbling', 'Control', 
    'Passing', 'Reflexes', 'Decision-making', 'Stamina', 'Strength'
  ];

  useEffect(() => {
    if (profile && !initialized.current) {
      initialized.current = true;
      setDisplayName(profile.displayName || '');
      if (profile.dateOfBirth) {
        setDateOfBirth(profile.dateOfBirth);
        setDateOfBirthVerified(true);
      }
      setHeightCm(profile.heightCm != null ? String(profile.heightCm) : '');
      setWeightKg(profile.weightKg != null ? String(profile.weightKg) : '');
      setTeamCode(profile.teamCode || '');
      setPositions(profile.positions);
      setPriorities(profile.priorities);
      setAvailability(profile.availability || {});
      setResources(profile.trainingResources || []);
    }
  }, [profile]);

  useEffect(() => {
    if (!PUBLIC_BETA_FEATURES.guardianAndMinorAccounts) return;

    let active = true;
    void getPlayerAgeState().then(({ data: ageState }) => {
      if (!active || !ageState?.dateOfBirth) return;
      setDateOfBirth(ageState.dateOfBirth);
      setDateOfBirthVerified(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const computedAge = dateOfBirth
    ? differenceInYears(new Date(), parseISO(dateOfBirth))
    : null;

  const setFieldError = (field: ProfileField, message: string | null) => {
    setErrors(current => ({ ...current, [field]: message || undefined }));
  };

  const fieldError = (field: ProfileField) => errors[field]
    ? <p id={`profile-${field}-error`} role="alert" className="mt-2 text-xs text-[#ff9c91]">{errors[field]}</p>
    : null;

  const changeDisplayName = (value: string) => {
    setDisplayName(value);
    const error = getPlayerDisplayNameValidationError(value, { required: Boolean(profile?.displayName) || value.trim().length > 0 });
    setFieldError('displayName', error);
    if (!error) updateProfile({ displayName: normalizePlayerDisplayName(value) ?? undefined });
  };

  const changeDateOfBirth = (value: string) => {
    setDateOfBirth(value);
    const age = value ? differenceInYears(new Date(), parseISO(value)) : NaN;
    const error = !Number.isFinite(age) || age < 1 || age > 99 ? 'Please enter a valid date of birth (age must be between 1 and 99).' : null;
    setFieldError('dateOfBirth', error);
    if (!error) updateProfile({ dateOfBirth: value, age });
  };

  const changeMeasurement = (field: 'heightCm' | 'weightKg', value: string) => {
    (field === 'heightCm' ? setHeightCm : setWeightKg)(value);
    const number = value.trim() ? Number(value) : undefined;
    const minimum = field === 'heightCm' ? 50 : 20;
    const maximum = field === 'heightCm' ? 260 : 250;
    const error = number !== undefined && (!Number.isFinite(number) || number < minimum || number > maximum)
      ? (field === 'heightCm' ? 'Please enter a valid height in centimeters.' : 'Please enter a valid weight in kilograms.') : null;
    setFieldError(field, error);
    if (!error) updateProfile({ [field]: number });
  };

  const togglePosition = (position: Position) => {
    const next = positions.includes(position) ? positions.filter(item => item !== position) : [...positions, position];
    setPositions(next);
    updateProfile({ positions: next });
  };

  const togglePriority = (priority: Priority) => {
    const next = priorities.includes(priority) ? priorities.filter(item => item !== priority) : [...priorities, priority];
    setPriorities(next);
    updateProfile({ priorities: next });
  };

  const handleJoinTeam = async () => {
    const enteredCode = teamCode.trim();
    if (!enteredCode) {
      setTeamJoinFeedback({ type: 'error', text: 'Please enter a team code.' });
      return;
    }

    setJoiningTeam(true);
    setTeamJoinFeedback(null);
    try {
      const result = await joinTeamByCode(enteredCode);

      if (result.status === 'joined') {
        const resolvedCode = result.inviteCode ?? enteredCode.toUpperCase();
        setTeamCode(resolvedCode);
        updateProfile({ teamCode: resolvedCode });
        await flush();
        setTeamJoinFeedback({
          type: 'success',
          text: result.message || 'Team joined successfully.',
        });
        return;
      }

      if (result.status === 'already_member') {
        const resolvedCode = result.inviteCode ?? enteredCode.toUpperCase();
        setTeamCode(resolvedCode);
        updateProfile({ teamCode: resolvedCode });
        await flush();
        setTeamJoinFeedback({
          type: 'info',
          text: result.message || 'You are already in this team.',
        });
        return;
      }

      if (result.status === 'invalid_code') {
        setTeamJoinFeedback({
          type: 'error',
          text: result.message || 'That team code does not match any team.',
        });
        return;
      }

      setTeamJoinFeedback({
        type: 'error',
        text: result.message || 'Unable to join this team right now.',
      });
    } catch {
      setTeamJoinFeedback({
        type: 'error',
        text: 'Unable to join this team right now. Please try again.',
      });
    } finally {
      setJoiningTeam(false);
    }
  };

  // Format DOB for display
  const formattedDOB = dateOfBirth
    ? parseISO(dateOfBirth).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';

  return (
    <form noValidate onSubmit={event => { event.preventDefault(); void flush(); }} onBlur={() => void flush()} className="profile-settings-form animate-fade-in">
      <div className="profile-settings-group">
      <ProfileSection title="Personal information" description="Name, measurements and team" icon={UserRound} defaultOpen={!profile}>

      <div className="mb-6">
        <label htmlFor="profile-display-name" className="block text-xs font-medium text-gray-400 mb-2">Display name</label>
        <input
          id="profile-display-name"
          type="text"
          value={displayName}
          onChange={(e) => changeDisplayName(e.target.value)}
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? 'profile-displayName-error' : undefined}
          maxLength={80}
          placeholder="e.g. Alex Morgan"
          className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg p-3 text-white touch-target"
        />
        {fieldError('displayName')}
        <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
          This is the name your coach will see. We recommend using your real name.
        </p>
      </div>
      
      <div className="mb-6">
        <label htmlFor="profile-date-of-birth" className="block text-xs font-medium text-gray-400 mb-2">Date of Birth</label>
        <div className="flex items-center space-x-4">
          <input 
            id="profile-date-of-birth"
            type="date" 
            value={dateOfBirth}
            onChange={(e) => changeDateOfBirth(e.target.value)}
            max={new Date().toISOString().split('T')[0]}
            disabled={dateOfBirthVerified}
            aria-invalid={Boolean(errors.dateOfBirth)}
            aria-describedby={errors.dateOfBirth ? 'profile-dateOfBirth-error' : undefined}
            className="flex-1 bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg p-3 text-white touch-target [color-scheme:dark]"
          />
          {computedAge !== null && (
            <div className="flex-shrink-0 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-tertiary)] text-black font-bold px-4 py-2.5 rounded-xl text-sm shadow-md">
              Age: {computedAge}
            </div>
          )}
        </div>
        {fieldError('dateOfBirth')}
        {formattedDOB && (
          <p className="text-xs text-gray-500 mt-1.5">{formattedDOB}</p>
        )}
        {dateOfBirthVerified ? (
          <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
            This is the birthday used for public-beta eligibility. Contact Lodario support, or change it in Guardians &amp; privacy, if it needs to be corrected.
          </p>
        ) : null}
      </div>

      {/* Height & Weight */}
      <div className="mb-6 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="profile-height" className="block text-xs font-medium text-gray-400 mb-2">Height (cm)</label>
          <input
            id="profile-height"
            type="number"
            inputMode="decimal"
            min={50}
            max={260}
            step="0.1"
            value={heightCm}
            onChange={(e) => changeMeasurement('heightCm', e.target.value)}
            aria-invalid={Boolean(errors.heightCm)}
            aria-describedby={errors.heightCm ? 'profile-heightCm-error' : undefined}
            placeholder="e.g. 175"
            className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg p-3 text-white touch-target"
          />
          {fieldError('heightCm')}
        </div>
        <div>
          <label htmlFor="profile-weight" className="block text-xs font-medium text-gray-400 mb-2">Weight (kg)</label>
          <input
            id="profile-weight"
            type="number"
            inputMode="decimal"
            min={20}
            max={250}
            step="0.1"
            value={weightKg}
            onChange={(e) => changeMeasurement('weightKg', e.target.value)}
            aria-invalid={Boolean(errors.weightKg)}
            aria-describedby={errors.weightKg ? 'profile-weightKg-error' : undefined}
            placeholder="e.g. 68"
            className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg p-3 text-white touch-target"
          />
          {fieldError('weightKg')}
        </div>
      </div>

      {/* Team / Coach Code */}
      <div className="mb-6">
        <label htmlFor="profile-team-code" className="block text-xs font-medium text-gray-400 mb-2">
          Team / Coach Code <span className="text-gray-600">(optional)</span>
        </label>
        {!profile?.teamCode ? (
          <p className="mb-2 text-[11px] leading-relaxed text-gray-500">
            If your coach created a team, ask for the invite code and join here. Your coach will then see your logged wellness, training, and calendar activity for that team.
          </p>
        ) : null}
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              id="profile-team-code"
              type="text"
              value={teamCode}
              onChange={(e) => {
                const code = e.target.value.toUpperCase();
                setTeamCode(code);
                setTeamJoinFeedback(null);
                updateProfile({ teamCode: code.trim() || undefined });
              }}
              placeholder="Enter team code"
              className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg p-3 text-white text-sm touch-target"
            />
            <button
              type="button"
              onClick={() => void handleJoinTeam()}
              disabled={joiningTeam || !teamCode.trim()}
              className="rounded-lg border border-[rgba(var(--accent-secondary-rgb),0.45)] bg-[rgba(var(--accent-secondary-rgb),0.14)] px-3 py-2 text-xs font-semibold text-[var(--accent-secondary)] transition-colors hover:bg-[rgba(var(--accent-secondary-rgb),0.2)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {joiningTeam ? <Loader2 className="animate-spin" size={14} /> : 'Join Team'}
            </button>
          </div>
          {teamJoinFeedback ? (
            <p
              className={`text-[11px] ${
                teamJoinFeedback.type === 'success'
                  ? 'text-[var(--status-green)]'
                  : teamJoinFeedback.type === 'info'
                  ? 'text-[var(--accent-secondary)]'
                  : 'text-[#ff6b6b]'
              }`}
            >
              {teamJoinFeedback.text}
            </p>
          ) : null}
        </div>
      </div>

      </ProfileSection>
      <ProfileSection title="Training resources" description={resources.length ? `${resources.length} available resources` : 'Your spaces and equipment'} icon={Dumbbell}>
        <TrainingResourcePicker value={resources} onChange={next => { setResources(next); updateProfile({ trainingResources: next }); }} />
      </ProfileSection>
      <ProfileSection title="Weekly availability" description="Make time for your training" icon={CalendarDays}>
        <p className="mb-4 text-xs leading-relaxed text-gray-300">Tap blocks to mark when you&apos;re normally free for training and individual sessions.</p>
        <WeeklyAvailabilityGrid value={availability} onChange={next => { setAvailability(next); updateProfile({ availability: next }); }} />
      </ProfileSection>

      <ProfileSection title="Developmental priorities" description={priorities.length ? priorities.join(', ') : 'Choose what you want to improve'} icon={Target}>
        <div className="flex flex-wrap gap-2">
          {availablePriorities.map(pri => (
            <button type="button" key={pri} onClick={() => togglePriority(pri)} aria-pressed={priorities.includes(pri)}
              className={`px-3 py-2 rounded-full text-xs font-bold transition-all touch-target ${priorities.includes(pri)
                ? 'bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-tertiary)] text-black'
                : 'bg-white/[0.06] text-gray-300 hover:bg-white/10'}`}>
              {pri}
            </button>
          ))}
        </div>
      </ProfileSection>
      <ProfileSection title="Positions" description={positions.length ? positions.join(' · ') : 'Where you play on the pitch'} icon={Goal}>
        <div className="flex flex-wrap gap-2">
          {availablePositions.map(pos => (
            <button type="button" key={pos} onClick={() => togglePosition(pos)} aria-pressed={positions.includes(pos)}
              className={`px-3 py-2 rounded-full text-xs font-bold transition-all touch-target ${positions.includes(pos)
                ? 'bg-[var(--accent-secondary)] text-black'
                : 'bg-white/[0.06] text-gray-300 hover:bg-white/10'}`}>
              {pos}
            </button>
          ))}
        </div>
      </ProfileSection>
      </div>

      {status === 'error' ? (
        <div role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-xs text-[#ff9c91]">
          <p>Changes couldn&apos;t be saved. Check your connection and try again.</p>
          <button type="button" onClick={() => void retry()} className="mt-2 min-h-11 font-semibold underline">Retry saving</button>
        </div>
      ) : (
        <p role="status" aria-live="polite" className="mt-4 flex min-h-5 items-center justify-center gap-2 text-xs text-gray-400">
          {status === 'saving' ? <><Loader2 size={13} className="animate-spin" aria-hidden="true" />Saving changes…</>
            : hasValidationErrors ? 'Correct the highlighted fields to save those changes'
            : status === 'saved' ? <><Check size={13} aria-hidden="true" />All changes saved</>
            : 'Changes save automatically'}
        </p>
      )}
    </form>
  );
}
