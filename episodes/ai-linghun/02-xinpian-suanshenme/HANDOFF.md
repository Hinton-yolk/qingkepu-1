# 交接（额度用完被打断时，从这里接着做）

更新：2026-12-01 晚（北京时间约 23 点）。额度预计北京时间 12-02 02:30 重置，已设定时任务在 02:35 唤醒本会话继续。

## 已定
- 开头 A、只上字幕不配音、画风保留关键帧（见 `script.md`「用户已定」）。
- 用户要求直接出 **50–60 秒全片**（跳过 15 秒样片）。只出一个视频，封面 / publish.md 等视频确认后再做。

## 全片要做的事（按顺序）
1. 动画打磨（`scene.js`）：镜头之间的转场带一个东西过去（字 → 数字牌、数字 → HBM 顶面、拉远连续镜头）；等待段和拼车段镜头连续；乘加逐行按 0.5 秒（120 BPM 一拍）一行。
2. 音乐（`music/score.mjs`，代码合成，120 BPM）：开头 / 讲解 / 揭晓三段织体不同，揭晓（33.4 秒「可算完，它还得等」）前停半拍；音效卡动作（逐行乘加的「嗒」、计数器、计时条）。-14 LUFS。
3. 渲染：`node render.mjs video out/full_silent.mp4 0 58.6`（约 1760 帧，约 1.5 秒 / 帧，后台跑约 45 分钟），再混音乐。
4. 自检：接触表亲眼看；`python3 tools/motion_check.py out/full.mp4 full --end=<片尾卡秒数>` 必须 PASS；`tools/frame_stats.py` 测色度。
5. 审核（最强模型）写「通过」；监督复核要求清单；观众 = Codex（要用户先 `codex login --device-auth` 登录，未登录则交付时说明）。
6. 交付：只发一个 mp4 + 审核 / 监督 / 观众结果。

## 进度（2026-12-01 23:1x 北京时间）
- [x] 转场打磨、乘加一拍一行（已提交）
- [x] 音乐 `music/score.mjs` → `out/score.wav`（-13.8 LUFS，33.15–33.4 真静音）
- [ ] 渲染中：`out/full_silent.mp4`（日志 `out/render.log`）。若被打断，容器重启会丢 out/，需要重渲：`npm install && node render.mjs video out/full_silent.mp4 0 58.6`
- [ ] 混音：`ffmpeg -i out/full_silent.mp4 -i out/score.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest out/xinpian.mp4`
- [ ] 自检、审核、监督、观众（Codex 已请用户登录，验证码可能过期）
- 字幕时间表：`captions.md`

## 进度（北京时间约 00:10）
- [x] 全片 v2 渲完、混音：`out/xinpian.mp4`，motion_check PASS（见 `交付检查.md`）
- [x] 监督复核（`要求清单.md` J 节）
- [ ] 审核终审（运行中）→ 按必改修 → 重渲受影响段落 → 复核写「通过」
- [ ] react-bits 解码效果已写进 scene.js（4.4–6 秒数字牌），需要重渲 4.4–13.4 段并拼接：
      `node render.mjs video out/p_a.mp4 4.4 13.4` 后用 ffmpeg concat（帧号 132–402）替换
- [ ] 观众：Codex 未登录
- 闹钟：trig_01K6ArwxMNTDuDDiKYRjAsR5（北京时间 02:35）

## 进度（北京时间 12-02 02:36，额度重置后）
- [x] v3 成片 `out/xinpian.mp4`：按审核终审修完 4 条必改 + 建议；-14.0 LUFS，真峰值 -1.7 dBFS；motion_check PASS（静止 1%，最长 0.37 秒）
- [ ] 审核复核 v3（只看改动）：额度用完时中断，已在 02:36 恢复
- [ ] Gemini 听声画：flash 模型全部 503、pro 429，未成功
- [ ] 观众：Codex 未登录
