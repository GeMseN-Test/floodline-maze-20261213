// FLOODLINE campaign: 16 rooms in 4 chapters.
// Room size grows, flood speed rises, tool charges stay scarce enough
// that spending one is a decision. Every number in the title is real:
// 16 rooms, 3 tools, 3 medals per room = 48 medals.

export const CHAPTERS = [
  { name: 'Chapter 1: Shallows', cols: 11, rows: 9, floodCellsPerSec: 0.55, headStartSec: 7 },
  { name: 'Chapter 2: Rising Tide', cols: 15, rows: 11, floodCellsPerSec: 0.72, headStartSec: 6 },
  { name: 'Chapter 3: Rapids', cols: 17, rows: 13, floodCellsPerSec: 0.9, headStartSec: 5 },
  { name: 'Chapter 4: The Deluge', cols: 21, rows: 15, floodCellsPerSec: 1.08, headStartSec: 5 },
];

export const ROOM_COUNT = 16;
export const MEDALS_PER_ROOM = 3;

export function roomSpec(index) {
  const chapter = Math.floor(index / 4);
  const step = index % 4;
  const base = CHAPTERS[chapter];
  return {
    index,
    chapter,
    chapterName: base.name,
    cols: base.cols + (step === 3 ? 2 : 0),
    rows: base.rows + (step === 3 ? 2 : 0),
    floodCellsPerSec: base.floodCellsPerSec + step * 0.07,
    headStartSec: base.headStartSec,
    seed: 20261213 + index * 7919,
    tools: {
      freeze: 1 + (chapter >= 2 ? 1 : 0),
      drill: 1 + (step >= 2 ? 1 : 0),
      raft: 1,
    },
  };
}

// Par is derived from the true shortest path, so it is beatable by a
// clean run and honest on every seeded room: 0.42s per solution step
// plus a thinking allowance that shrinks in later chapters.
export function parSeconds(solutionSteps, chapter) {
  return Math.round(solutionSteps * 0.42 + 14 - chapter * 2);
}

const SAVE_KEY = 'floodline-save-v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const save = JSON.parse(raw);
      if (save && Array.isArray(save.medals)) return save;
    }
  } catch (err) { /* private mode: play without saving */ }
  return { unlocked: 1, medals: new Array(ROOM_COUNT).fill(0), bestTime: {} };
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (err) { /* ignore */ }
}

export function totalMedals(save) {
  return save.medals.reduce((sum, n) => sum + n, 0);
}
