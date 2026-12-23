/**
 * Live2D 资源与动作配置。
 *
 * 目录约定参考 PingGuoMiaoMiao.github.io：
 *   public/cubism-sdk/                 Cubism Core
 *   public/live2d-samples/<id>/runtime/<name>.model3.json
 *
 * 参考仓库把 hiyori_pro_en 写死在客户端脚本里；这里保留同一套样例模型与
 * 1–10 号动作映射，并把模型选择收敛到配置 + VITE_VOB_LIVE2D_MODEL。
 */
export interface Live2DMotionSlot {
  /** 面板上的编号（参考仓库是 1–10）。 */
  label: string
  group: string
  index: number
  /** 鼠标悬停时显示的真实动作组。 */
  title: string
}

export interface Live2DModelConfig {
  id: string
  displayName: string
  modelPath: string
  corePath: string
  lipSyncParameters: string[]
  motions: Live2DMotionSlot[]
  expressions: string[]
}

const CORE = 'cubism-sdk/live2dcubismcore.min.js'

const HiyoriPro: Live2DModelConfig = {
  id: 'hiyori_pro_en',
  displayName: 'Hiyori Pro',
  modelPath: 'live2d-samples/hiyori_pro_en/runtime/hiyori_pro_t11.model3.json',
  corePath: CORE,
  lipSyncParameters: ['ParamMouthOpenY', 'ParamA'],
  motions: [
    { label: '1', group: 'Idle', index: 0, title: 'Idle #0' },
    { label: '2', group: 'Idle', index: 1, title: 'Idle #1' },
    { label: '3', group: 'Flick', index: 0, title: 'Flick' },
    { label: '4', group: 'FlickDown', index: 0, title: 'FlickDown' },
    { label: '5', group: 'Idle', index: 2, title: 'Idle #2' },
    { label: '6', group: 'FlickUp', index: 0, title: 'FlickUp' },
    { label: '7', group: 'Tap', index: 0, title: 'Tap #0' },
    { label: '8', group: 'Tap', index: 1, title: 'Tap #1' },
    { label: '9', group: 'Tap@Body', index: 0, title: 'Tap@Body' },
    { label: '10', group: 'Flick@Body', index: 0, title: 'Flick@Body' },
  ],
  expressions: [],
}

// 保留原项目的 Mao 验证素材作为可选模型；它不在参考仓库里，默认不加载。
const MaoPro: Live2DModelConfig = {
  id: 'mao',
  displayName: 'Mao Pro',
  modelPath: 'live2d/mao/mao_pro.model3.json',
  corePath: 'live2d/mao/live2dcubismcore.min.js',
  lipSyncParameters: ['ParamA', 'ParamMouthOpenY'],
  motions: [
    { label: '1', group: 'Idle', index: 0, title: 'Idle' },
    { label: '2', group: '', index: 0, title: 'Mao 动作 1' },
    { label: '3', group: '', index: 1, title: 'Mao 动作 2' },
    { label: '4', group: '', index: 2, title: 'Mao 动作 3' },
    { label: '5', group: '', index: 3, title: 'Mao 动作 4' },
    { label: '6', group: '', index: 4, title: 'Mao 动作 5' },
    { label: '7', group: '', index: 5, title: 'Mao 动作 6' },
  ],
  expressions: ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05', 'exp_06', 'exp_07', 'exp_08'],
}

export const LIVE2D_MODELS: Record<string, Live2DModelConfig> = {
  hiyori_pro_en: HiyoriPro,
  mao: MaoPro,
}

export const DEFAULT_LIVE2D_MODEL = 'hiyori_pro_en'

/** 运行时选择的模型；可选值：hiyori_pro_en（参考样例）或 mao（本地旧素材）。 */
export const requestedLive2DModel = (import.meta.env.VITE_VOB_LIVE2D_MODEL || DEFAULT_LIVE2D_MODEL).trim()

export const LIVE2D_CONFIG: Live2DModelConfig = (() => {
  const selected = LIVE2D_MODELS[requestedLive2DModel]
  if (selected) return selected
  console.warn(`[live2d] 未找到模型配置 "${requestedLive2DModel}"，回退到 ${DEFAULT_LIVE2D_MODEL}`)
  return LIVE2D_MODELS[DEFAULT_LIVE2D_MODEL]
})()
