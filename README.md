# virtual-original-bot

虚拟机器人原型机：一个基于 Electron、FastAPI 和多模态模型的桌面虚拟角色项目。

项目目标是让虚拟角色能够通过文本、语音和视觉输入理解用户，并通过语音、Live2D 表情、情绪状态和可控动作进行反馈。

项目处于桌面原型阶段。基础通信、Ollama 对话、GPT-SoVITS TTS、ASR 接口、Live2D Hiyori Pro 页面（按 [PingGuoMiaoMiao.github.io](https://github.com/PingGuoMiaoMiao/PingGuoMiaoMiao.github.io) 的 Live2D 方案对齐）和 Live2D 回复气泡已接入；Electron 语音播放/取消的最终人工验收仍在进行。

## 当前状态

当前仓库已经包含：

- FastAPI 控制通道 WebSocket：`backend/app/transport/control_ws.py`
- 文本 Agent：经 Ollama 调用 `qwen3:8b`
- GPT-SoVITS Docker 推理服务：`docker/gpt-sovits/`
- GPT-SoVITS TTS Adapter、音频资源接口和 TTS 生命周期事件
- Electron 文本聊天、TTS 播放、停止语音和单次录音按钮
- faster-whisper ASR HTTP 接口：`POST /asr`
- Live2D Cubism 5 + pixi-live2d-display（Cubism4 入口）：参考仓库的公开资源目录与页面组织，默认 Hiyori Pro 样例模型；1–10 动作面板、显示切换、眼神跟随、拖拽、双击缩放
- Live2D 舞台回复气泡：角色介绍与最新 `agent.text` 回复在角色旁的气泡显示；左侧消息列表保留作对话记录
- 背景轮播、主题渐变/圆角/隐藏背景设置（`site-settings`，适配自参考仓库的 `BackgroundCarousel` / `SettingsPanel`）
- 共享控制协议：`shared/contracts/`

当前已接入并通过接口检查的流程：

```text
文本输入 → Ollama → GPT-SoVITS → 音频资源接口
音频上传 → faster-whisper → Ollama → GPT-SoVITS → 音频资源接口
```

ASR 需要本地存在 `ASR_MODEL_PATH` 指向的 faster-whisper 模型。Live2D 默认模型 Hiyori Pro 的 Cubism Core、模型与背景资源随仓库提交在 `apps/desktop/public/cubism-sdk/`、`apps/desktop/public/live2d-samples/hiyori_pro_en/` 和 `apps/desktop/public/backgrounds/`，可直接运行；Agent 设定与语音仍是丛雨。旧的 Mao PRO 素材保留为本地可选项（`public/live2d/mao/`，被 `.gitignore` 忽略，不随仓库分发），通过 `VITE_VOB_LIVE2D_MODEL=mao` 切换。参考方案与差异见 [docs/live2d-reference-alignment.md](docs/live2d-reference-alignment.md)。使用模型前需遵守 Live2D Free Material License Agreement / Terms of Use；Cubism Core 受 Live2D SDK 许可条款约束。

渲染器 CSP 已允许本机 FastAPI 的 `fetch` 与媒体播放，后端也增加了仅用于本地跨端口调用的 CORS 中间件；Electron 窗口已验证 Hiyori 加载、气泡、动作面板与设置面板。接到真实 GPT-SoVITS 后，桌面端自动播放、停止/取消与口型联动仍需在应用窗口做最终人工验收。

当前 ASR 默认使用 CPU `int8`，不依赖主机上的 CUDA 动态库。需要 GPU 时，可通过 `ASR_DEVICE` 和 `ASR_COMPUTE_TYPE` 配置；Windows GPU 推理还需要安装 CUDA 12.x 与对应的 cuDNN。

已实现的 Live2D 交互以参考仓库为基础：动作面板、显示切换、鼠标眼神跟随、拖拽、双击缩放和朗读口型；尚未实现 VAD、实时音频流、丛雨专属 Live2D 资源、情绪驱动的表情/动作、真实音频振幅口型、Vision、Memory 和 Action Controller。

## 技术栈

### 前端

- Electron：桌面应用容器
- HTML / CSS / JavaScript：界面实现
- Live2D：虚拟角色展示与动作表现
- TypeScript：桌面 Renderer

### 后端

- FastAPI：HTTP API 和服务入口
- WebSocket：实时控制消息和状态推送
- `asyncio`：异步任务和并发处理
- Python：模型适配、Agent 编排和业务逻辑

## 当前目录结构

```text
virtual-original-bot/
├─ apps/desktop/                 # Electron 桌面端（electron-vite）
│  ├─ public/
│  │  ├─ cubism-sdk/             # Cubism Core（来自参考仓库）
│  │  ├─ live2d-samples/         # hiyori_pro_en 样例模型（动作/纹理/表情）
│  │  └─ backgrounds/            # 背景轮播图片（来自参考仓库）
│  ├─ src/main/                  # 主进程：窗口与生命周期
│  ├─ src/preload/               # contextBridge 安全桥
│  └─ src/renderer/
│     ├─ index.html              # 页头/对话/角色舞台/设置面板结构
│     └─ src/
│        ├─ config/              # live2d / backgrounds / character 配置
│        ├─ live2d/              # client.ts（页面绑定）+ controller.ts（PIXI/模型/交互）
│        ├─ ui/                  # chat / bubble / background / settings / styles
│        ├─ audio/               # 播放与录音
│        └─ transport/           # 控制通道协议与客户端
│
├─ backend/                      # FastAPI 后端
│  ├─ app/
│  │  ├─ main.py                 # 应用装配
│  │  ├─ config.py               # 配置
│  │  ├─ transport/              # 控制通道与消息模型
│  │  ├─ agent/                  # Agent 决策与编排
│  │  ├─ state/                  # 会话状态
│  │  ├─ models/                 # 模型适配器与路由（规划）
│  │  ├─ memory/                 # 记忆（规划）
│  │  ├─ actions/                # 动作（规划）
│  │  └─ workers/                # 后台任务（规划）
│  └─ tests/
│
├─ shared/contracts/             # 前后端共享协议（schema + 说明）
├─ docker/gpt-sovits/            # GPT-SoVITS 推理服务
├─ docs/                         # 规划：架构与设计文档
│  └─ live2d-reference-alignment.md  # 本次参考方案对齐与差异说明
├─ scripts/                      # 规划：启动、检查和构建脚本
├─ .gitignore
├─ LICENSE
└─ README.md
```

## 运行

### 前置：本地 LLM

后端通过 Ollama 调用本地模型，默认 `qwen3:8b`：

```powershell
ollama pull qwen3:8b
ollama serve
```

模型名与服务地址可在 `backend/.env` 中用 `OLLAMA_MODEL`、`OLLAMA_BASE_URL` 覆盖。
关掉模型思考输出（`think=false`）是刻意选择：qwen3 的思考内容对本项目没有价值，
却会把首字延迟从约 3 秒拉到 15 秒以上。

### 后端

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8090
```

- 健康检查：`http://127.0.0.1:8090/health`
- 控制通道：`ws://127.0.0.1:8090/ws/control`

> 默认端口是 8090 而非 8080：本机 8080 被系统占用且无法绑定（bind 返回 WinError 10013）。可用 `backend/.env` 覆盖。

### 桌面端

```powershell
Set-Location apps\desktop
npm install
npm run dev
```

窗口左侧输入文本或录音，后端返回 `agent.text`；回复会显示在右侧 Live2D 舞台的气泡里，并保留在左侧对话记录中。后端地址可用 `VOB_CONTROL_URL` 环境变量覆盖。

Live2D 默认加载 `public/live2d-samples/hiyori_pro_en/runtime/hiyori_pro_t11.model3.json`，动作面板 1–10 与 Hiyori 的 `Idle/Flick/Tap` 等动作组对应；模型可通过 `VITE_VOB_LIVE2D_MODEL` 覆盖（见 `apps/desktop/.env.example`）。背景轮播、主题色、圆角和“隐藏背景轮播”在右下角 ⚙️ 设置面板中调整并自动保存到 `localStorage["site-settings"]`。

### GPT-SoVITS 推理服务

```powershell
Set-Location docker\gpt-sovits
docker compose up -d
```

### 测试

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest
```

### 端口和配置

- FastAPI：`127.0.0.1:8090`
- GPT-SoVITS API：`127.0.0.1:9880`
- GPT-SoVITS WebUI：当前镜像存在 Gradio/Jinja2 兼容问题，默认不启动
- Ollama：`127.0.0.1:11434`
- ASR 模型路径、TTS 地址和音频目录可在 `backend/.env` 覆盖，模板见 `backend/.env.example`

默认启动顺序：

```powershell
# 1. Ollama
ollama serve

# 2. GPT-SoVITS
Set-Location docker\\gpt-sovits
docker compose up -d

# 3. FastAPI
Set-Location ..\\..\\backend
.\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8090

# 4. Electron（另开终端）
Set-Location ..\\apps\\desktop
npm run dev
```

## 目标架构

项目采用：

- Modular Monolith：模块化单体
- Layered Architecture：分层架构
- Event-driven：事件驱动
- Ports and Adapters：Ports and Adapters 架构

```text
┌─────────────────────────────────────────────────────────┐
│ Electron Desktop                                         │
│ UI / Live2D / Audio Input / Audio Output / User Actions  │
└───────────────────────┬─────────────────────────────────┘
                        │ Control WebSocket
                        │ Optional Voice WebSocket
┌───────────────────────▼─────────────────────────────────┐
│ FastAPI Backend                                           │
│ Transport / Session / Event Routing                       │
└──────────┬──────────────┬──────────────┬────────────────┘
           │              │              │
┌──────────▼──────┐ ┌─────▼────────┐ ┌───▼────────────────┐
│ Agent Core      │ │ Model Router │ │ Action Controller  │
│ 决策与编排       │ │ 模型适配与选择 │ │ 动作校验与执行      │
└──────────┬──────┘ └─────┬────────┘ └───────────────────┘
           │              │
┌──────────▼──────┐ ┌─────▼──────────────────────────────┐
│ Memory          │ │ ASR / TTS / LLM / Vision / OCR     │
│ 对话与长期记忆   │ │ Whisper / GPT-SoVITS / 其他模型适配器 │
└─────────────────┘ └────────────────────────────────────┘
```

## 输入与输出流程

### 音频输入

```text
麦克风 → VAD → ASR → Agent Core → LLM → TTS → 音频播放
```

- VAD：检测用户是否正在说话
- ASR：将语音转换为文本
- `interrupt`：在用户重新说话或主动操作时中断当前回复
- TTS：将回复文本转换为语音

### 文本输入

```text
键盘文本 → Agent Core → LLM → TTS 或文本回复
```

文本输入不经过 VAD 和 ASR。

### 视频输入

```text
摄像头/视频 → Video → Vision / OCR → State → Agent Core
```

视频应该先进行采样或抽帧，再交给 Vision 或 OCR 处理，避免持续把每一帧直接送入模型。

### 动作和角色表现

```text
Agent Core → Action Controller → 外部设备或系统动作
Agent Core → Emotion / State → Live2D 表情与动作
Agent Core → TTS → 音频播放
```

Agent Core 只负责决定行为，不直接操作设备。所有外部动作都经过 Action Controller 的注册、参数校验、执行和结果回传。

## 后端模块规划

以下目录是目标布局，不代表当前仓库已经全部实现：

```text
backend/
└─ app/
   ├─ main.py                    # FastAPI 启动入口
   ├─ transport/
   │  ├─ control_ws.py           # 控制、状态和事件消息
   │  └─ voice_ws.py             # 音频流通道
   ├─ agent/
   │  └─ agent_core.py           # Agent 决策和流程编排
   ├─ models/
   │  ├─ router.py               # Model Router
   │  ├─ asr/                    # Whisper 等 ASR 适配器
   │  ├─ tts/                    # GPT-SoVITS 等 TTS 适配器
   │  ├─ llm/                    # 本地或远程 LLM 适配器
   │  ├─ vision/                 # Vision 模型适配器
   │  └─ ocr/                    # Tesseract / EasyOCR 适配器
   ├─ memory/
   │  ├─ reader.py               # 记忆读取
   │  ├─ writer.py               # 记忆写入
   │  └─ relationship.py         # Relationship 规划模块
   ├─ actions/
   │  ├─ registry.py             # Action 注册
   │  ├─ validator.py            # Action 参数校验
   │  └─ dispatcher.py           # Action 执行
   ├─ state/
   │  ├─ session.py              # 会话状态
   │  └─ emotion.py              # 情绪状态
   └─ workers/
      ├─ audio.py                # 音频任务
      └─ vision.py               # Vision / OCR 任务
```

## 前端目录规划

```text
apps/desktop/
├─ main/                         # Electron 主进程
├─ preload/                      # 安全 IPC 桥接
└─ renderer/
   ├─ ui/                        # 页面和交互组件
   ├─ live2d/                    # Live2D 加载、表情和动作
   ├─ audio/                     # 录音、播放和打断
   └─ transport/                 # WebSocket 客户端
```

Renderer 负责界面和角色表现；模型调用、Memory、Action 和设备控制由后端负责。

## 前后端协议规划

协议统一放在 `shared/contracts/`，前后端不应该各自猜测消息字段。

```text
shared/
└─ contracts/
   ├─ control-message.schema.json
   ├─ action.schema.json
   └─ protocol.md
```

控制消息至少需要支持：

- 用户文本输入
- ASR 中间结果和最终结果
- Agent 回复文本
- TTS 播放状态
- 情绪和 Live2D 状态
- Action 请求和 Action 结果
- 错误、取消和超时

语音数据可以使用独立的 Voice WebSocket，避免音频流阻塞控制消息。普通控制消息使用 JSON；语音通道的具体音频格式需要在协议文档中明确。

## MVP 开发顺序

### Phase 1：基础通信

- Electron 启动
- FastAPI 启动
- Electron 与 FastAPI 建立 WebSocket
- 文本消息发送和接收

### Phase 2：最小对话闭环

```text
文本/麦克风 → ASR → LLM → TTS → Electron 播放
```

先接入一个 ASR、一个 LLM 和一个 TTS，不同时实现多个模型供应商。

当前实现已包含文本到语音、音频上传到 ASR 的接口和桌面录音交互；ASR→对话→TTS 的接口链路已在本机通过生成音频完成检查。真实麦克风采集、Electron 播放和取消仍待本地验收。

### Phase 3：角色表现

- Live2D 页面已按参考仓库方案对齐：Hiyori Pro 样例（Cubism Core/模型/背景资源随仓库提交），动作面板 1–10、显示切换、眼神跟随、拖拽、双击缩放；Mao 为可选本地素材
- TTS 期间使用 LipSync 参数（Hiyori：`ParamMouthOpenY`；Mao：`ParamA`）驱动口型；真实音频播放仍需最终验收
- 角色介绍与最新回复在 Live2D 舞台气泡中显示；左侧消息列表保留为对话记录
- 丛雨专属 Live2D 资源、情绪映射和真实振幅口型仍待完成
- 情绪状态
- 用户打断
- 字幕显示

### Phase 4：扩展能力

- Vision
- OCR
- Video 抽帧
- Memory
- Relationship
- Action Controller
- 外部设备控制

如果后续要实现类似持续运行的虚拟角色，再增加 `World` 模块，负责时间、环境、角色状态和主动行为；不要把持续生活循环直接塞进 `Agent Core`。

## 参考项目

- [my-neuro](https://github.com/morettt/my-neuro)：参考桌面虚拟角色、Live2D、语音、视觉、长期记忆和情绪功能范围。
- [neuro-sdk](https://github.com/VedalAI/neuro-sdk)：参考 WebSocket 协议、Action 注册、Action Schema、参数校验和 Action Result。
- [yuiju](https://github.com/yixiaojiu/yuiju)：参考 `World`、`Message`、`Memory`、`Web` 的职责分离，以及持续运行角色的设计思路。

本项目只选择性借鉴这些项目的边界和协议设计，不直接复制其部署方式或全部基础设施。

## 开发原则

- Electron Renderer 不直接调用模型服务。
- Agent Core 不直接操作外部设备。
- 模型通过统一 Adapter 接入，由 Model Router 负责选择。
- Action 必须有明确的名称、描述、参数结构和执行结果。
- 长期记忆和当前会话状态分开保存。
- Vision 和 Video 任务采用抽帧或异步 Worker，避免阻塞 WebSocket。
- 尚未实现的功能在文档中标记为规划，不提前宣称完成。
