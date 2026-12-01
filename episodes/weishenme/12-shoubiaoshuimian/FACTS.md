# EP.12 手表睡眠 · FACTS（草稿，节点 ① 由审核用最强模型逐条核对）

状态：2026-12-01 初稿。标「待核」的条目还没读到原文全文，只读到摘要或二手转述。

| # | 片中说法 | 事实 | 来源 | 状态 |
|---|---|---|---|---|
| 1 | 医院测睡眠，要在头上贴电极、看脑电波 | 医院的多导睡眠监测（PSG）以脑电（EEG）为分期主依据，配合眼动（EOG）和下巴肌电（EMG）；按 AASM 判读手册，每 30 秒一格，分为清醒、N1、N2、N3、REM | AASM Scoring Manual（https://aasm.org/resources/scoring-manual/）；AASM 判读者一致性研究（https://pubmed.ncbi.nlm.nih.gov/23319910/） | 待核（手册正文要付费，靠二手描述） |
| 2 | 手表看两样：动没动；心跳、呼吸稳不稳；「各家用的信号不完全一样」 | Fitbit：用动作和心率模式（含心率变异性）估计睡眠阶段，早上同步后算出。Apple：睡眠阶段算法以加速度计信号为输入，加速度计也能捕捉呼吸带来的微小运动 | Fitbit 帮助页（https://support.google.com/fitbit/answer/14236712）；Apple《Estimating Sleep Stages from Apple Watch》2025-10（https://www.apple.com/health/pdf/Estimating_Sleep_Stages_from_Apple_Watch_Oct_2025.pdf） | 待核（Apple 白皮书本环境下载不了，只读到摘要；要确认 Apple 是否用心率） |
| 3 | 每 30 秒判断一次 | Apple 算法把每 30 秒一格分为清醒 / REM / 深睡 / 核心睡眠；PSG 也是 30 秒一格 | 同 #1、#2 | 待核（其他品牌是否也是 30 秒，未查到；字幕只放在通用画面上时要改成「每隔几十秒」或标「以某品牌为例」） |
| 4 | 动 → 醒着；一直不动 → 睡着 | 腕动计（actigraphy）的基本原理：用手腕活动量区分睡 / 醒。Fitbit：静止一段时间后开始判断为睡眠，翻身等小动作帮助确认 | Fitbit 帮助页（同 #2）；Chinoy et al., Sleep 2021（https://pmc.ncbi.nlm.nih.gov/articles/PMC8120339） | 待核 |
| 5 | 深睡：心跳慢下来，呼吸也变匀了 | 非快速眼动睡眠里副交感调节增强，心率变慢、更规律；越深越明显，慢波睡眠（N3）心率低于 N1/N2。NINDS：N3 时心跳和呼吸降到最慢 | PMC9584568（https://pmc.ncbi.nlm.nih.gov/articles/PMC9584568/）；NINDS Brain Basics: Understanding Sleep（https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep） | 待核（v2 已去掉「深」字；「匀」= 非快速眼动睡眠呼吸规律，要找原文） |
| 6 | 做梦（快速眼动睡眠）：身体几乎动不了，心跳、呼吸又快又乱 | NINDS：REM 时手臂和腿的肌肉暂时瘫软，防止你把梦演出来；呼吸变快、不规律，心率和血压升到接近清醒水平 | NINDS（同 #5） | 待核（「做梦」≈ REM 是通俗说法：非 REM 期也会做梦，但 REM 期的梦最多、最生动；字幕用「做梦」，小字标「快速眼动睡眠」） |
| 7 | 睡没睡着，大多猜得对；分到深睡、做梦，常常对不上 | Chinoy 2021（7 款设备 vs PSG，34 名健康年轻人）：设备判「睡着」的灵敏度高、判「醒着」的特异度低；分期结果不一致，都高估浅睡，部分高估深睡。Walch 2019（Apple Watch 加速度计 + 心率 vs PSG）：清醒 / 非 REM / REM 三分类约 72% | Chinoy（同 #4）；Walch et al., Sleep 2019（https://pmc.ncbi.nlm.nih.gov/articles/PMC6930135） | 待核（具体数字不上屏） |
| 8 | 躺着不动刷手机，它可能以为你睡着了 | 由 #7「判醒的特异度低」推出：清醒但不动的时段容易被算成睡眠 | 同 #7 | 待核（是推论，审核看能否找到直接说「静卧清醒被判为睡眠」的原文） |
| 9 | 绿光测心跳 | 见 EP.07 `07-shoubiaolvguang/FACTS.md` | — | 沿用 |
| 10 | 小提示：一晚的分数，别太当真；看几周的变化 | ① 分期本身对不上（#7）；② 睡眠医生提出「orthosomnia」：有人为了追求追踪器上的完美分数反而更焦虑、睡得更差；③ 睡眠医生 / 研究者建议看较长时间的趋势而不是单晚 | Baron et al., J Clin Sleep Med 2017「Orthosomnia: are some patients taking the quantified self too far?」（https://jcsm.aasm.org/doi/10.5664/jcsm.6472）；RAND 评论 2025-02（https://www.rand.org/pubs/commentary/2025/02/when-my-sleep-tracker-glitched-a-wake-up-call-on-trusting.html） | 待核（②③ 要读原文确认措辞；「看几周」是建议，不是测量结论） |
