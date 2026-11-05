export type ProfileSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Debounce edits and serialize writes so an older request cannot win a race. */
export function createProfileAutosave<T>({ save, onStatus, delayMs = 450 }: {
  save: (value: T) => Promise<void>;
  onStatus: (status: ProfileSaveStatus) => void;
  delayMs?: number;
}) {
  let pending: T | undefined;
  let failed: T | undefined;
  let version = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | undefined;

  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const flush = (): Promise<void> => {
    clearTimer();
    if (running) return running.then(flush);
    if (pending === undefined) return Promise.resolve();

    const value = pending;
    const savingVersion = version;
    pending = undefined;
    onStatus('saving');
    running = Promise.resolve().then(() => save(value)).then(() => {
      if (savingVersion === version) onStatus('saved');
    }).catch(() => {
      if (savingVersion === version) {
        failed = value;
        onStatus('error');
      }
    }).finally(() => { running = undefined; });

    return running.then(() => pending !== undefined && timer === undefined ? flush() : undefined);
  };

  return {
    update(value: T) {
      pending = value;
      failed = undefined;
      version += 1;
      onStatus('saving');
      clearTimer();
      timer = setTimeout(() => { timer = undefined; void flush(); }, delayMs);
    },
    flush,
    retry() {
      if (failed !== undefined) { pending = failed; failed = undefined; }
      return flush();
    },
  };
}
