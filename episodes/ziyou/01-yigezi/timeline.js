// timeline.js — single source of truth for picture (index.html) and sound (music/score.mjs).
// 自由短片 01「一个字」: AI 每打出一个字，要算多少次？  15 s, 120 BPM (1 beat = 0.5 s), 30 fps.
(function (root) {
  const BPM = 120, BEAT = 60 / BPM, FPS = 30, DUR = 15.0, W = 1080, H = 1920;
  const T = {
    // A · chat, typing (0–2.5)
    type0: -0.5, typeStep: 0.25,           // 春风又绿江南 typed at -0.5 … 0.75 (春风 already there on frame 0); 岸 is held back
    // B · into the character (2.5–5)
    push: 2.5, shatter: 2.9, toSheet: 3.0, reveal: 3.6, revealEnd: 5.0,
    capB: 2.5,
    // C · multiply, add; the wave; the count (5–8.75)
    row: 5.0, rowEnd: 6.5, pull: 6.4, wave: 6.75, waveEnd: 8.6, count: 6.75, countEnd: 8.5,
    capC: 5.0, capCount: 6.75,
    hush: 8.75,                             // half-beat of silence
    // D · the chip (9–12.5)
    chip: 9.0, flatten: 9.0, flatEnd: 9.75, tilt: 9.75, capD: 9.0, capRate: 10.5, chipEnd: 12.5,
    // E · back to the chat (12.5–15)
    back: 12.5, land: 13.0, stream: 13.25, end: 13.75,
  };
  // the typed reply; index of 岸
  const REPLY = "春风又绿江南岸，明月何时照我还";
  const AN = 6;
  // the hits the music must land on
  const TYPES = [0, 1, 2, 3, 4, 5].map((i) => T.type0 + i * T.typeStep);
  const STREAM = Array.from({ length: REPLY.length - AN - 1 }, (_, i) => T.stream + i * 0.0625);
  // multiply ticks during the row close-up: input particle passes dot k at
  const ROWN = 14;
  const ROWHITS = Array.from({ length: ROWN }, (_, k) => T.row + 0.35 + k * 0.08);
  const CHIPPULSE = Array.from({ length: 12 }, (_, i) => T.chip + 1.0 + i * 0.5).filter((t) => t < T.chipEnd - 0.01);   // one sticker slap per beat
  const TL = { BPM, BEAT, FPS, DUR, W, H, T, REPLY, AN, TYPES, STREAM, ROWN, ROWHITS, CHIPPULSE };
  if (typeof module !== "undefined") module.exports = TL; else root.TL = TL;
})(this);
