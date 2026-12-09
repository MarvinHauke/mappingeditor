/**
 * A second press to do what can't be undone: the first press asks, a second within `ms` confirms.
 * Plain TypeScript; the caller says what the asking looks like.
 */
export function askAgain(ms: number, onChange: (asking: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asking = false;

  function set(value: boolean): void {
    clearTimeout(timer);
    timer = undefined;
    if (value) timer = setTimeout(() => set(false), ms);
    if (value !== asking) {
      asking = value;
      onChange(value);
    }
  }

  return {
    /** True when this press confirmed; false when it asked. */
    press(): boolean {
      if (asking) {
        set(false);
        return true;
      }
      set(true);
      return false;
    },
    /** Esc, another row: the question is forgotten. */
    cancel: (): void => set(false),
    isAsking: (): boolean => asking,
  };
}
