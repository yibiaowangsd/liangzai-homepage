// The reference animations and the desks use the same worked examples.
import { rotorLetters, rotorTrace, vigenereTrace, wrapRibbon } from "./classical-math.ts";

export const ribbonMessage = "MEETATTHEOAK";
export type Ribbon = { rows: number; count: number; miss: number | null };
export const firstRibbon: Ribbon = { rows: 3, count: 0, miss: null };

export function ribbonLayout({ rows, count }: Ribbon) {
  const layout = wrapRibbon(ribbonMessage, rows);
  const slots = [...layout.cells].sort((a, b) => a.stripIndex - b.stripIndex);
  const written = slots.map(cell => cell.row * layout.turns + cell.column < count);
  return { ...layout, slots, written, current: layout.cells[count] };
}

export function writeLetter(state: Ribbon, slot: number): Ribbon {
  const { current, written } = ribbonLayout(state);
  if (!current || written[slot] !== false) return state;
  if (current.stripIndex !== slot) return { ...state, miss: slot };
  return { ...state, count: state.count + 1, miss: null };
}

export const squareMessage = "GARDEN";
export const keywords = ["SUN", "KEY", "INK"];
export type Lookup = { row: number; column: number };
export type Square = {
  keyword: string;
  filled: boolean[];
  cursor: number;
  last: number | null;
  miss: Lookup | null;
};

export function newSquare(keyword: string): Square {
  return { keyword, filled: Array(squareMessage.length).fill(false), cursor: 0, last: null, miss: null };
}

// Keep row and column headers visible at a useful touch size, including near Z.
export function squareWindow(position: number) {
  const start = Math.min(21, position - position % 5);
  return Array.from({ length: 5 }, (_, offset) => start + offset);
}

export function lookup(state: Square, pick: Lookup): Square {
  const target = vigenereTrace(squareMessage, state.keyword)[state.cursor];
  if (state.filled[state.cursor]) return state;
  // Several intersections can show the same letter. Check both coordinates.
  if (target.row !== pick.row || target.column !== pick.column) return { ...state, miss: pick };
  const filled = state.filled.map((done, i) => done || i === state.cursor);
  let cursor = state.cursor;
  do {
    cursor = (cursor + 1) % filled.length;
  } while (cursor !== state.cursor && filled[cursor]);
  return { ...state, cursor, filled, miss: null, last: state.cursor };
}

export type Contact = ReturnType<typeof rotorTrace>;
export type Machine = {
  history: Contact[];
  signal: Contact | null;
  miss: string | null;
  lit: boolean;
};
export type KeyStroke =
  | { type: "input"; letter: string }
  | { type: "output"; letter: string }
  | { type: "advance" };

export const firstMachine: Machine = { history: [], signal: null, miss: null, lit: false };

export function runMachine(state: Machine, action: KeyStroke): Machine {
  const { history, signal, lit } = state;
  if (history.length === rotorLetters.length) return state;
  if (action.type === "advance") {
    return signal && lit ? { ...firstMachine, history: [...history, signal] } : state;
  }
  if (lit || action.letter.length !== 1 || !rotorLetters.includes(action.letter)) return state;
  if (action.type === "input") {
    return { ...state, signal: rotorTrace(action.letter, history.length), miss: null };
  }
  if (!signal) return state;
  return signal.result === action.letter ? { ...state, lit: true, miss: null } : { ...state, miss: action.letter };
}
