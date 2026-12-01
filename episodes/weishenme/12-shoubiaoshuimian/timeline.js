// timeline.js — the single source of truth for picture (index.html) and sound (music/score.mjs).
// EP.12 手表睡眠 · 第二季第二集（半透明玻璃画风、字幕版式 A、钢鼓体系配乐 104 BPM）。脚本：script.md 逐句脚本 v2.1（用户 12-01「确认脚本」）。
// Every cue is written in script seconds and snapped to the 104 BPM eighth-note grid (≈ 0.2885 s) by q().
//   1 phenomenon   0      早上抬手看表，睡眠阶梯图长出来
//   2 surprise     2.75   医院要在头上贴电极 → 手表离大脑这么远
//   3 dig in       7.0    钻进表：加速度计、背面的绿灯
//   4 mechanism    13.25  一整晚怎么分段：动 → 醒；不动 → 睡；心跳慢稳 → 深睡；不动但心跳呼吸乱 → 多半在做梦
//   5 missing step 33.75  准不准：睡没睡着大多对；深睡、做梦常对不上；躺着刷手机记成睡着
//   6 closing      42.75  回到早上抬手 → 它从身体猜出来的 → 小提示 → 片尾卡
(function (root) {
  const BPM = 104, BEAT = 60 / BPM, E8 = BEAT / 2, S16 = BEAT / 4, BAR = 4 * BEAT, FPS = 30;
  const W = 1080, H = 1920;
  const q = (s) => Math.round(s / E8) * E8;
  const S = {
    h1: 0, lift: 0, liftEnd: 0.75, chart0: 0.75,
    a1: 2.75, toHead: 2.75, eeg: 3.25,
    a2: 5.0, pan: 5.0, panEnd: 6.75,
    q1: 7.0, dive: 7.0, diveEnd: 8.25, xray: 8.0,
    a3: 9.25, chip: 9.25, flip: 9.75,
    a4: 11.0, led: 11.0, pulse: 11.5,
    q2: 13.25, night: 13.25, rowM: 13.25, rowH: 13.75, rowS: 14.25,
    a5: 15.5, play1: 15.75, play1End: 17.0,
    a6: 17.75, play2: 17.75, play2End: 19.25, fall: 19.0,
    q3: 20.0, boxes: 20.25,
    a7: 22.25, spotDeep: 22.25,
    a8: 24.5, deep: 24.5, light: 24.9,
    q4: 26.75, spotRem: 26.75,
    a9: 29.0, rem: 29.0,
    a10: 31.25, still: 31.25,
    q5: 33.75, hosp: 33.75,
    a11: 35.75, agree: 35.75,
    a12: 38.0, miss: 38.0,
    q6: 40.25, phone: 40.25, phoneAns: 40.75,
    q7: 42.75, back: 42.75, lift2: 42.75, lift2End: 43.5,
    a13: 44.75, icons: 45.0, guess: 44.75,
    tip: 47.75, week: 48.25,
    end: 50.75, endMorph: 51.35, title1: 51.25, ep: 52.25, sting: 53.25,
  };
  const T = {}; for (const k in S) T[k] = +q(S[k]).toFixed(4);
  const DUR = +(T.sting + 1.25).toFixed(4);

  // subtitles
  const COPY = {
    h1: ["手表怎么知道，", "你睡得[深不深]？"],
    a1: ["医院测睡眠，", "要在[头上]贴电极"],
    a2: ["手表戴在手腕上，", "离大脑[这么远]"],
    q1: ["它看不到你的脑子，", "靠什么[判断]？"],
    a3: ["它主要看两样：", "你[动]没动"],
    a4: ["还有心跳、呼吸", "[稳]不稳"],
    q2: ["一整晚，它怎么", "[分]段？"],
    a5: ["动个不停，", "记成[醒着]"],
    a6: ["一直不动，", "记成[睡着]"],
    q3: ["都不动，深睡浅睡", "怎么[分]？"],
    a7: ["心跳慢下来，", "呼吸也变[匀]了"],
    a8: ["这一段，", "就是[深睡]"],
    q4: ["那身体不动，", "心跳呼吸却[乱]了呢？"],
    a9: ["这时候，", "你多半在[做梦]"],
    a10: ["这一段，手脚", "几乎[动不了]"],
    q5: ["那它猜得[准]吗？"],
    a11: ["睡没睡着，", "大多[猜得对]"],
    a12: ["分到深睡、做梦，", "常常[对不上]"],
    q6: ["躺着不动刷手机，", "它会记成[什么]？"],
    q7: ["所以，它到底怎么", "[知道]的？"],
    a13: ["它没看你的[脑子]，", "是从身体[猜]出来的"],
    tip: ["一晚的结果，", "别太[当真]"],
    // small labels
    eegNote: "医院的睡眠监测 · 看脑电波", accel: "加速度计", ledNote: "绿光测心跳", someOnly: "有的表只看动作和呼吸",
    rowMotion: "动作", rowHeart: "心跳 · 呼吸", bit: "一小段一小段地判断", restLight: "其余：浅睡", remNote: "快速眼动睡眠",
    hospital: "医院", watch: "手表", demo: "示意", asleep: "睡着", awake: "清醒", tipTag: "小提示", weeks: "看几周的变化",
    stages: ["清醒", "快速眼动", "浅睡", "深睡"],
    end: ["你每天都在用，", "但你不知道", "它[怎么工作]"], epNum: "EP.12", epName: "手表睡眠",
  };
  const ORDER = ["h1", "a1", "a2", "q1", "a3", "a4", "q2", "a5", "a6", "q3", "a7", "a8", "q4", "a9", "a10", "q5", "a11", "a12", "q6", "q7", "a13", "tip"];
  const STYLE = { a8: "slam", a9: "slam", a13: "slam" };
  const SUBS = ORDER.map((k, i) => ({ key: k, t0: T[k], t1: i + 1 < ORDER.length ? T[ORDER[i + 1]] : T.end, lines: COPY[k], style: STYLE[k] || "blur" }));

  // sound cues (music/score.mjs)
  const QUESTIONS = ["h1", "q1", "q2", "q3", "q4", "q5", "q6", "q7"].map((k) => T[k]);
  const HITS = {
    lift: [T.liftEnd], whoosh: [T.toHead, T.night, T.back], dive: [T.dive], flip: [T.flip], led: [T.led],
    question: QUESTIONS.slice(1), deep: [T.deep], rem: [T.rem], phone: [T.phoneAns], guess: [T.a13], sting: [T.sting],
    stop: [T.deep - E8, T.a13 - E8],
  };
  const TL = { BPM, BEAT, E8, S16, BAR, FPS, DUR, W, H, T, COPY, SUBS, HITS, QUESTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = TL;
  else root.TL = TL;
})(typeof window !== "undefined" ? window : globalThis);
