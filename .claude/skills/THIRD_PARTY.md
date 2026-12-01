# 第三方 skill 安装记录

2026-12-01 安装。**CLAUDE.md 的「先选系列，再加载它的 skill」路由表仍然优先**：这些 skill 是工具和素材来源，不替代系列 skill。

| skill | 上游 | commit | 许可 | 本地改动 |
|---|---|---|---|---|
| `video-shotcraft` | github.com/Vincentwei1021/video-shotcraft | 28c4648（2026-11-29） | Apache-2.0 | 删掉 `publish/`（自动发布到社交平台，违反 CLAUDE.md「发布由用户手动完成」）、5 首 BGM mp3（本工作室音乐用代码合成；需要时从 `assets/audio/ATTRIBUTION.md` 里的 Mixkit 链接下载）、README 宣传图和多语种 README |
| `openmotion`、`openmotion-director`、`openmotion-production`、`openmotion-recreate`、`openmotion-template-to-video`、`openmotion-video-to-template`、`openmotion-media`、`openmotion-design`、`openmotion-game` | github.com/nexu-io/openmotion `skills/` | 1765dd0（2026-11-30） | Apache-2.0 | 无。另有 104 个风格 skill（`library/skills/`）未装，按需挑 |
| `react-bits` | github.com/DavidHDev/react-bits | 8252a56（2026-11-28） | MIT + Commons Clause | 上游没有 skill，这是自写的入口说明；组件源码用时现取，不存进仓库（许可不允许再分发组件本身） |

注意：
- OpenMotion 的 skill 只是说明书，真正干活靠它的云端 MCP（open-design.ai，OAuth 登录）。没连接前这些 skill 用不了；连接会把素材上传到第三方，需用户同意。
- video-shotcraft 的 Freesound 音效搜索需要 Freesound API key，当前云端网络连不上 freesound.org。
