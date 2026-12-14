import type { Progress } from "./puzzle";

export type Session = { mode: "daily" | "practice"; day: string; seed: string; optimum: number };
type History = { progress: Progress; redo: number[] };
export type Round = History & { session: Session };

// Daily rounds expire at the Beijing date boundary. Practice does not.
export function parkedRound(previous: Round | null, next: Session) {
  if (!previous || previous.session.mode !== next.mode) return null;
  if (next.mode === "daily" && previous.session.day !== next.day) return null;
  return previous;
}

export function shiftMove({ progress, redo }: History, forward: boolean) {
  const move = (forward ? redo : progress.moves).at(-1);
  if (move === undefined) return null;
  const moves = forward ? [...progress.moves, move] : progress.moves.slice(0, -1);
  return {
    move,
    progress: { ...progress, moves },
    redo: forward ? redo.slice(0, -1) : [...redo, move],
  };
}
