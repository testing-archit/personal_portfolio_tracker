// Holdings take their colours from Indian banknotes: 100, 200, 50, 10, 20 and 500 rupees.
const NOTES = ["var(--note-100)", "var(--note-200)", "var(--note-50)", "var(--note-10)", "var(--note-20)", "var(--note-500)"];

export function noteColor(index: number) {
  return NOTES[index % NOTES.length];
}
