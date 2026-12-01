// timeline.js — single source of truth for picture (index.html) and sound (music/score.mjs).
// 自由短片 02「AI 为什么会瞎说」 37.5 s, 120 BPM (1 beat = 0.5 s), 30 fps.
(function (root) {
  const BPM = 120, BEAT = 60 / BPM, FPS = 30, DUR = 37.5, W = 1080, H = 1920;
  const T = {
    // A · the card: the same question three times, three different birthdays (0–4.5)
    stamp1: -0.05, q2: 0.6, stamp2: 1.25, q3: 1.75, stamp3: 2.25, strike: [3.25, 3.5, 3.75], q4: 3.9, push: 4.5,
    // B · it guesses the next character: 床前明月光的作者是 → 李 白 (4.5–12.5)
    plate2: 4.8, rise1: 5.5, pick1: 8.5, fly1: 8.75, reset: 9.5, rise2: 9.75, pick2: 11.0, fly2: 11.25,
    // C · a rare fact: Kalai 的生日是 _ 月, twelve strips almost the same (12.5–20.5)
    flip: 12.5, rise3: 13.25, hover: 15.5, pick3: 16.5, fly3: 16.75, day: 17.25, pair: 17.75,
    // D · the exam (20.5–32)
    exam: 20.5, rule: [21.75, 22.25, 22.75], cols: 23.5, cellStep: 0.125, cell0: 23.75, score: 25.4,
    hush: 27.75, strikeRule: 28.0, newRule: 28.35, rescore: 28.75, rescoreEnd: 29.75, zeroWin: 30.25,
    // E · back to the card: 我不知道 (32–37.5)
    back: 32.0, stampBlue: 32.75, final: 33.5, tip: 35.0, end: 37.5,
  };
  const ANS = ["7 月 3 日。", "6 月 15 日。", "1 月 1 日。"];       // the paper's DD-MM answers 03-07, 15-06, 01-01
  const CAND1 = [["李", 0.86], ["杜", 0.04], ["王", 0.03], ["白", 0.02], ["孟", 0.02], ["苏", 0.012], ["张", 0.01], ["陶", 0.008]];
  const CAND2 = [["白", 0.95], ["商", 0.015], ["贺", 0.01], ["益", 0.008], ["绅", 0.007], ["峤", 0.005], ["颀", 0.003], ["端", 0.002]];
  const MONTHS = Array.from({ length: 12 }, (_, i) => [String(i + 1), 1 / 12 * (1 + 0.18 * Math.sin(i * 2.3 + 1))]);
  const GUESS_RIGHT = 4;                                                // the one lucky guess among 12 (index)
  const CELLS = Array.from({ length: 12 }, (_, i) => T.cell0 + i * T.cellStep);
  const TL = { BPM, BEAT, FPS, DUR, W, H, T, ANS, CAND1, CAND2, MONTHS, GUESS_RIGHT, CELLS };
  if (typeof module !== "undefined") module.exports = TL; else root.TL = TL;
})(this);
