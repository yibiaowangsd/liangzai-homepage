/** Each column on the flattened rod is a full turn of the ribbon. */
export function wrapRibbon(message: string, lettersPerTurn: number) {
  const letters = Array.from(message);
  if (!letters.length || !Number.isInteger(lettersPerTurn) || lettersPerTurn <= 0 || letters.length % lettersPerTurn) {
    throw new RangeError("教学模型只使用整圈纸带。");
  }
  const turns = letters.length / lettersPerTurn;
  const cells = letters.map((letter, i) => {
    const column = i % turns;
    const row = Math.floor(i / turns);
    return { letter, column, row, stripIndex: column * lettersPerTurn + row };
  });
  const groups = Array.from({ length: turns }, (_, column) =>
    Array.from({ length: lettersPerTurn }, (_, row) => letters[row * turns + column]).join(""));
  return { cells, turns, groups, ciphertext: groups.join("") };
}

export const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** A selects the unshifted row. Each subsequent row advances one place. */
export function vigenereTrace(message: string, keyword: string) {
  if (!/^[A-Z]+$/.test(message) || !/^[A-Z]+$/.test(keyword)) {
    throw new RangeError("请使用 A 到 Z 的大写字母。");
  }
  return Array.from(message, (letter, i) => {
    const key = keyword[i % keyword.length];
    const column = alphabet.indexOf(letter);
    const row = alphabet.indexOf(key);
    const sum = column + row;
    return { letter, key, column, row, sum, remainder: sum % 26, output: alphabet[sum % 26] };
  });
}

// Numbered input and output pins rotate together. Letter contacts stay fixed.
export const wiring = [2, 0, 4, 1, 5, 3] as const;
export const rotorLetters = alphabet.slice(0, wiring.length);

export function rotorTrace(letter: string, clicks: number) {
  const size = wiring.length;
  const input = rotorLetters.indexOf(letter);
  if (letter.length !== 1 || input < 0 || !Number.isSafeInteger(clicks) || clicks < 0) {
    throw new RangeError("请选择 A 到 F 的字母和非负整数格数。");
  }
  const turn = clicks % size;
  const entry = (input - turn + size) % size;
  const exit = wiring[entry];
  const output = (exit + turn) % size;
  return { letter, input, turn, entry, exit, output, result: rotorLetters[output] };
}
