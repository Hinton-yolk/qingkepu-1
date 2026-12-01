---
name: react-bits
description: 从 React Bits（DavidHDev/react-bits，215+ 个开源动画组件）里找现成的文字动画、背景、光效、卡片动效，取出源码，改成可逐帧渲染的版本，放进视频画面（Remotion / HTML 渲染 / Canvas）。用户点名 React Bits、要某个现成的文字动效或动态背景（如 SplitText、DecryptedText、LightRays、Aurora、Hyperspeed、Particles）时使用。
---

# React Bits：动画组件素材库

React Bits 不是工作流 skill，是一个**组件源码库**。本 skill 只记录怎么找、怎么取、怎么改成视频能用的版本。
上游：https://github.com/DavidHDev/react-bits（本地安装时对应 commit 8252a56，2026-11-28）。

## 组件清单（按类别）

- **TextAnimations（33）**：ASCIIText BlurText CircularText CountUp CurvedLoop DecryptedText DepthText EchoText FallingText FoldText FuzzyText GlitchText GradientText MaskedHeading ParticleText RotatingText ScrambledText ScrollFloat ScrollReveal ScrollVelocity ShinyText Shuffle SplitFlapText SplitText StrokeText TechText TextCursor TextLoop TextPressure TextType TrueFocus VariableProximity WarpText
- **Backgrounds（63）**：AcidSquares AeroShards Antigravity Aurora Balatro Ballpit Beams CRTWarp ColorBends DarkVeil Dither DotField DotGrid EvilEye FaultyTerminal Ferrofluid FloatingLines FluxLines Galaxy GhostFibers GradientASCII GradientBlinds GradientWaves Grainient GridDistortion GridMotion GridScan HoloMosaic Hyperspeed Iridescence LetterGlitch LightPillar LightRays LightTunnel Lightfall Lightning LineWaves LiquidChrome LiquidEther MagicRings MagnetLines MicroSlats MoltenMetal NeonGlyphs Orb Particles PatternWaves PixelBlast PixelSnow Plasma PlasmaWave Prism PrismaticBurst Radar RippleGrid Scanner ShapeGrid ShapeWaves SideRays Silk SlicedWaves SoftAurora Threads Topography Waves WebThreads
- **Animations（38）**：AnimatedContent BlobCursor ClickSpark Crosshair CrystalizedBall Cubes CursorGrid DitherVeil ElasticMesh ElectricBorder ElectricLogo FadeContent GhostCursor GlareHover GlowCursor GradualBlur HalftoneReveal ImageTrail LaserFlow LogoLoop Magnet MetaBalls MetallicPaint NeonLogo Noise OrbitImages PixelSwap PixelTrail PixelTransition Ribbons RippleDistortion ScrollExpand ShapeBlur SplashCursor StarBorder StickerPeel Strands SwarmCursor TargetCursor
- **Components（48）**、**Micro（34）**：卡片、轮播、菜单、按钮等网页交互件，做视频很少用到；需要时在源码目录里查。

在线预览（带参数面板）：https://reactbits.dev （云端环境可能连不上，需要时请用户在自己电脑上看）。

## 怎么取源码

云端环境连不上 reactbits.dev，用 GitHub 稀疏克隆，只取要的组件：

```bash
D=$(mktemp -d) && git clone --depth 1 --filter=blob:none --sparse https://github.com/DavidHDev/react-bits.git "$D/rb" \
  && git -C "$D/rb" sparse-checkout set src/content/Backgrounds/LightRays src/content/TextAnimations/DecryptedText
```

源码在 `src/content/<类别>/<组件>/`，默认是 JS + CSS 版本。依赖看 import：
文字动画多用 `gsap`（含 SplitText 插件）或 `motion`；背景多用 `ogl`（WebGL）或 `three` / `@react-three/fiber`；物理类用 `matter-js`。

## 放进视频前必须改的地方

React Bits 是给网页做的：动画按真实时钟（`requestAnimationFrame`、`performance.now()`、gsap 时间线）跑，还常常跟着鼠标、滚动走。直接录屏会掉帧、每次渲染结果不同。所以：

1. **时间改成由帧号驱动**：把内部的 `time` / `uTime` 换成 `frame / fps`（Remotion 用 `useCurrentFrame()`；手写 Canvas / render.mjs 用渲染循环里的 t）。gsap 时间线改成 `tl.pause(); tl.seek(t)`。
2. **去掉交互**：鼠标跟随、hover、scroll 触发全部删掉或改成脚本化的路径。
3. **随机数固定种子**，保证每次渲染同一帧一样。
4. **竖屏 1080×1920** 下重新调字号和密度，手机上要看得清。
5. 渲染后照常跑 `tools/motion_check.py`。

## 和本工作室规则的关系

- 系列画风以系列 skill 为准（CLAUDE.md 路由表）。React Bits 只是**素材来源**，不改变系列用哪个制作 skill。
- 颜色要换成系列色板：青色只给光，金色只给电；「为什么」系列是浅灰底、克制动效，大多数炫光背景不适合。
- 光效类背景（LightRays、LaserFlow、Beams）用来画光时，仍要守 CLAUDE.md「光要画成光，但要守物理」：光约束在芯区，不能读成漏光。
- 许可：MIT + Commons Clause。可以用在自己的视频里（包括商业用途）；**不能把组件或导出物单独再分发或出售**。所以源码用时现取，不整库存进本仓库。
