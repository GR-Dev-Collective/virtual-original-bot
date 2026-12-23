# Live2D 页面与参考仓库对齐说明

参考仓库：<https://github.com/PingGuoMiaoMiao/PingGuoMiaoMiao.github.io>

本次工作把该仓库的 Live2D 页面实现思路迁移到 `virtual-original-bot` 的 Electron 桌面端：
保留现有 FastAPI / Ollama / GPT-SoVITS / ASR 对话链路和当前丛雨语音配置，
只替换并补全 Live2D 页面、资源组织和交互。

## 结构与资源对应

| 参考仓库（Astro 博客） | 本项目（Electron 桌面端） | 说明 |
|---|---|---|
| `public/cubism-sdk/` | `apps/desktop/public/cubism-sdk/` | 原样复制 Cubism Core、许可与说明文件 |
| `public/live2d-samples/hiyori_pro_en/runtime/` | `apps/desktop/public/live2d-samples/hiyori_pro_en/runtime/` | 默认模型 Hiyori Pro；模型、纹理、10 个动作均随仓库分发 |
| `public/wallhaven-*.png`、`public/小南娘图.jpg` | `apps/desktop/public/backgrounds/` | 背景轮播素材；参考仓库放在 public 根目录，这里收进子目录便于管理 |
| `src/components/Live2D.astro` | `src/renderer/index.html` + `src/renderer/src/ui/styles.css` | 无 Astro 组件系统，改用原生 HTML + TS + CSS；保留 `live2d-container`/`live2d-canvas`/`live2d-toggle` 等命名 |
| `src/utils/live2d-client.ts` | `src/renderer/src/live2d/client.ts` + `controller.ts` | 初始化和页面绑定放在 `client.ts`，PIXI 与模型生命周期放在 `controller.ts` |
| `src/components/BackgroundCarousel.astro` | `src/renderer/src/ui/background.ts` + `config/backgrounds.ts` | 沿用四张图、淡入淡出轮播与 `data-bg-image` 延迟加载思路 |
| `src/components/SettingsPanel.astro` | `src/renderer/src/ui/settings.ts` | 沿用同一组设置、`site-settings` localStorage key、`--gradient`/`--radius` CSS 变量和 `hide-carousel` 类 |
| `src/components/Greeting.jsx` | `src/renderer/src/ui/bubble.ts` + `config/character.ts` | 介绍的呈现改为 Live2D 舞台上的角色回复气泡（同时承载 `agent.text` 回复） |
| `src/layouts/BaseLayout.astro` | `src/renderer/index.html` | 背景轮播、页头、主内容、页脚、Live2D 舞台的结构顺序保持一致 |
| Astro / Preact / 博客文章 / 搜索 / 评论 / RSS | 不迁移 | 属于博客业务，不是虚拟角色功能；CSP 也不允许外部字体/CDN |

## Live2D 核心功能

- 通过动态脚本加载 `cubism-sdk/live2dcubismcore.min.js`，再动态导入
  `pixi-live2d-display/cubism4`，加载
  `live2d-samples/hiyori_pro_en/runtime/hiyori_pro_t11.model3.json`。
- 1–10 号动作按钮来自 `config/live2d.ts` 的 `motions` 映射，对应 Hiyori 的
  `Idle / Flick / FlickDown / FlickUp / Tap / Tap@Body / Flick@Body`；点击动作面板按钮会播放对应动作。
- 显示/隐藏切换、鼠标眼神跟随、按住拖拽、双击 1×/1.5× 缩放。
- 朗读状态用模型 LipSync 参数（Hiyori：`ParamMouthOpenY`，Mao：`ParamA`）驱动口型；
  保留当前 GPT-SoVITS 音频与 `AudioPlayer` 播放链路不变。
- 背景轮播、主题渐变/圆角/隐藏轮播设置（`site-settings`）与参考仓库保持一致。
- 角色介绍和最新回复显示在 Live2D 舞台顶部的气泡中，左侧 `messages` 继续作为可回看的对话记录。

## 配置方式

- 前端模型选择：`apps/desktop/.env.example` 中的 `VITE_VOB_LIVE2D_MODEL`；
  默认 `hiyori_pro_en`（参考仓库样例模型，资源随仓库提交）；设为 `mao` 可使用旧的
  `public/live2d/mao` 本地素材（该目录仍在 `.gitignore` 中，不随仓库分发）。
- 模型、动作、口型参数、表情集中在 `src/renderer/src/config/live2d.ts`；
  参考仓库把 Hiyori 路径写死在客户端脚本里，这里改为配置 + 环境变量覆盖。
- 背景图列表集中在 `src/renderer/src/config/backgrounds.ts`。
- 主题设置通过 `localStorage["site-settings"]` 持久化，与参考仓库同名。

## 与参考实现的必要差异及原因

1. **不移植 Astro/Preact/博客模块**：本项目是 Electron + vanilla TypeScript 桌面应用；直接照搬 Astro
   会引入第二套构建系统。博客文章、搜索、评论、RSS、导航社交链接属于博客业务，不是虚拟角色功能。
2. **使用 `pixi-live2d-display/cubism4` 专用入口，而不是参考仓库的完整入口 + Cubism 2 占位符**：
   本项目依赖固定为 `pixi.js 6.5.10` + `pixi-live2d-display 0.4.0`，只加载 Cubism 4 模型，
   不需要参考脚本中的 `Live2D/Live2DMotion` 占位和大量 `motionManager` monkey-patch；
   直接使用库的 `model.motion()`/`model.expression()`，更稳定也更容易维护。
3. **眼神跟随改用库的 `focusController`**：参考仓库手动搜索并写入 `ParamEyeBall*`/`ParamAngle*`；
   本项目调用 `internalModel.focusController.focus(x, y)`，由库按模型已有参数统一驱动，
   对 Hiyori 与 Mao 都更通用。
4. **动作面板改为显式按钮开关**：参考仓库通过点击 canvas 同时切换动作面板，且与拖拽/双击交互
   争抢事件；这里使用独立的“动作”按钮，并在控制区保留按钮面板的 1–10 号布局，避免误触。
5. **口型使用平滑波形而非真实振幅分析**：当前 `AudioPlayer` 通过跨源的 `<audio>` 播放后端音频，
   做 Web Audio 分析需要额外的 CORS/媒体源处理；本次保持现有声音配置和播放链路不变，
   先使用朗读状态的平滑开合波形。后续可在不更换音色资源的前提下接入真实振幅分析。
6. **CSP/CORS 适配**：参考仓库是同源 GitHub Pages，原 CSP 只有 `'self'`；Electron Renderer
   还要访问 `127.0.0.1:8090` 的 TTS 音频与 ASR HTTP，所以放开了本机 HTTP origin，并在
   FastAPI 增加仅对本地开发使用的 CORS middleware。外部来源仍被 CSP 拒绝。
7. **气泡位置**：参考仓库没有对话气泡；按本项目需求把介绍/回复放到 Live2D 舞台顶部，
   给气泡预留独立区域，避免遮挡角色头脸；聊天记录列表仍保留，作为历史回看。
8. **字体**：参考仓库通过 Google Fonts 引入 `Bebas Neue`/`Roboto Mono`；本应用离线运行且 CSP
   不允许外部字体，改用系统等宽/展示字体回退，视觉风格保留 Neo-Brutalist 的黑边与硬阴影。
9. **不修改现有语音配置**：`control_ws.py` 中的 GPT-SoVITS 参考音频、`prompt_text`、Docker
   模型、`AudioPlayer`/录音链路均保持原样；本次只改 Live2D 页面与本地模型/ASR 的跨源可达性。
