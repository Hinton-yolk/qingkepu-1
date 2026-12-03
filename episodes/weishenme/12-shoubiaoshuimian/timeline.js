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
    // picture cues lead the subtitles by about 0.5 s (rule: 画面领先字幕 0.5–1 秒)
    h1: 0, lift: 0, liftEnd: 0.75, chart0: 0.75,
    a1: 2.75, toHead: 2.25, eeg: 2.75,
    a2: 5.0, pan: 4.5, panEnd: 6.0,
    q1: 7.0, dive: 6.25, diveEnd: 7.5, xray: 7.25,
    a3: 9.25, chip: 8.75, flip: 9.25,
    a4: 11.0, led: 10.5, pulse: 11.0,
    q2: 13.25, night: 12.75, rowM: 12.75, rowH: 13.25, rowS: 13.75,
    a5: 15.5, play1: 15.0, play1End: 16.25,
    a6: 17.75, play2: 17.25, play2End: 18.75, fall: 18.5,
    q6: 20.0, phone: 19.5, phoneAns: 20.25,              // v2.5 (user 12-03): the 「睡着」 answer bigger, held longer
    q3: 23.0, boxes: 22.5, teach: 23.0, teach2: 24.0, lightV: 25.25,   // v2.5: first teach what the line shows (a spike = a beat, a swell = a breath)
    a7: 26.5, spotDeep: 26.0,
    a8: 28.75, deep: 28.25, light: 28.65,
    q4: 31.0, spotRem: 30.5,
    a9: 33.25, rem: 32.75,
    a10: 35.5, still: 34.75,
    q5: 38.0, hosp: 37.5,                                // v2.5: no hospital comparison — the watch tests itself
    a11: 40.0, agree: 39.5,
    a12: 42.25, miss: 41.75,
    back: 44.5, lift2: 44.5, lift2End: 45.0,
    a13: 45.0, icons: 45.5,
    tip: 48.25, week: 47.75,
    end: 51.75, endMorph: 52.35, title1: 52.25, ep: 53.25, sting: 54.25,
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
    a8: ["这一段，", "手表会猜是[深睡]"],
    q4: ["那身体不动，", "心跳呼吸却[乱]了呢？"],
    a9: ["这一段，", "手表会猜是[快速眼动]"],
    a10: ["这一段，手脚", "几乎[动不了]"],
    q5: ["那它测得[准]吗？"],
    a11: ["睡没睡着，", "大多[猜得对]"],
    a12: ["分到深睡、做梦，", "常常[对不上]"],
    q6: ["躺着不动刷手机，", "它会记成[什么]？"],
    a13: ["它没看你的[脑子]，", "是从身体[猜]出来的"],
    tip: ["一晚的结果，", "别太[当真]，", "看几周的[变化]"],
    // small labels
    eegNote: "医院的睡眠监测 · 看脑电波", accel: "加速度计", ledNote: "绿光测心跳", someOnly: "有的表只看动作和呼吸",
    rowMotion: "动作", spike: "一个尖 = 心跳一下", swell: "一个起伏 = 呼吸一次", stillAwake: "其实你还醒着", oftenLight: "深睡、快速眼动，常被记成浅睡", rowHeart: "心跳 · 呼吸", bit: "一小段一小段地判断", restLight: "其余：浅睡", remNote: "快速眼动睡眠",
    hospital: "医院", watch: "手表", demo: "示意", asleep: "睡着", awake: "清醒", tipTag: "小提示", weeks: "看几周的变化",
    stages: ["清醒", "快速眼动", "浅睡", "深睡"],
    end: ["你每天都在用，", "但你不知道", "它[怎么工作]"], epNum: "EP.12", epName: "手表睡眠",
  };
  const ORDER = ["h1", "a1", "a2", "q1", "a3", "a4", "q2", "a5", "a6", "q6", "q3", "a7", "a8", "q4", "a9", "a10", "q5", "a11", "a12", "a13", "tip"];
  const STYLE = { a8: "slam", a9: "slam", a13: "slam" };
  const SUBS = ORDER.map((k, i) => ({ key: k, t0: T[k], t1: i + 1 < ORDER.length ? T[ORDER[i + 1]] : T.end, lines: COPY[k], style: STYLE[k] || "blur" }));

  // sound cues (music/score.mjs)
  const QUESTIONS = ["h1", "q1", "q2", "q6", "q3", "q4", "q5"].map((k) => T[k]);
  const HITS = {
    lift: [T.liftEnd], whoosh: [T.toHead, T.night, T.back], dive: [T.dive], flip: [T.flip], led: [T.led],
    question: QUESTIONS.slice(1), deep: [T.a8], rem: [T.a9], phone: [T.phoneAns], guess: [T.a13], sting: [T.sting],
    stop: [T.a8 - E8, T.a13 - E8],   // the reveals land with the subtitle slam; the picture has already moved 0.5 s before
  };
  const TL = { BPM, BEAT, E8, S16, BAR, FPS, DUR, W, H, T, COPY, SUBS, HITS, QUESTIONS };
  if (typeof module !== "undefined" && module.exports) module.exports = TL;
  else root.TL = TL;
})(typeof window !== "undefined" ? window : globalThis);
