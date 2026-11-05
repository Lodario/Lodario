interface SessionsOnlyToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
}

export function SessionsOnlyToggle({ value, onChange }: SessionsOnlyToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label="Sessions only"
      title="When on, analytics show only days with team events that support activity or session logging."
      onClick={() => onChange(!value)}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg py-2 text-sm text-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-secondary)]"
    >
      <span>Sessions only</span>
      <span className={`relative h-6 w-11 rounded-full border transition-colors ${value ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]' : 'border-white/20 bg-white/10'}`}>
        <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${value ? 'translate-x-5' : 'translate-x-0'}`} />
      </span>
    </button>
  );
}
