export interface Stepper {
  /**
   * Add `dt` seconds of real time and call `run` once for each whole step now
   * owed. Returns how far into the next step we are, from 0 up to (not
   * including) 1, for drawing between steps.
   */
  advance(dt: number, run: () => void): number
  /** Forget any leftover time, for example when a new game starts. */
  reset(): void
}

/** Guards against 0.1 + 0.1 + 0.05 + 0.05 landing a hair under 0.3. */
const EPSILON = 1e-9

/**
 * Turn uneven frame times into fixed steps of `step` seconds, so a game plays
 * at the same speed on any display. After a long stall at most `maxSteps` run
 * and the rest of the backlog is dropped, so the game does not fast-forward.
 */
export function createStepper(step: number, maxSteps: number): Stepper {
  let owed = 0
  return {
    advance(dt, run) {
      owed += dt
      let ran = 0
      while (owed >= step - EPSILON) {
        if (ran === maxSteps) {
          owed = 0
          return 0
        }
        run()
        owed -= step
        ran++
      }
      return Math.max(0, owed) / step
    },
    reset() {
      owed = 0
    },
  }
}
