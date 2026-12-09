/**
 * A save that waits for the changes to settle, and can be run at once: a page that is reloaded or
 * closed within the wait would otherwise lose them. Plain TypeScript.
 */
export function pendingSave(save: () => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function run(): void {
    cancel();
    save();
  }

  return {
    schedule(): void {
      cancel();
      timer = setTimeout(run, waitMs);
    },
    cancel,
    /** Saves now, if a save is waiting. */
    flush(): void {
      if (timer !== undefined) run();
    },
  };
}
