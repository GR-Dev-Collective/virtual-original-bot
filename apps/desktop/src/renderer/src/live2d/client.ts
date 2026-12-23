import type { Live2DMotionSlot } from '../config/live2d'
import { LIVE2D_CONFIG } from '../config/live2d'
import { publicAssetUrl } from '../config/assets'
import { requireElement, optionalElement } from '../utils/dom'
import { Live2DController } from './controller'

/**
 * Live2D 初始化与页面控制绑定（参考仓库 Live2D.astro + live2d-client.ts 的适配版）。
 *
 * - 资源：live2d-samples/hiyori_pro_en，Cubism Core 在 cubism-sdk/
 * - 控制：显示切换、1–10 动作面板、可选表情
 * - 画布内交互由 Live2DController 处理（眼神跟随、拖拽、双击缩放）
 */
export function initLive2D(): Live2DController {
  const canvas = requireElement<HTMLCanvasElement>('live2d-canvas')
  const container = requireElement<HTMLElement>('live2d-container')
  const status = requireElement<HTMLElement>('live2d-status')
  const toggle = requireElement<HTMLButtonElement>('live2d-toggle')
  const motionToggle = requireElement<HTMLButtonElement>('live2d-motion-toggle')
  const motionPanel = optionalElement<HTMLElement>('live2d-motion-panel')
  const motionButtons = optionalElement<HTMLElement>('live2d-motion-buttons')
  const expressionField = optionalElement<HTMLElement>('live2d-expression-field')
  const expressionSelect = optionalElement<HTMLSelectElement>('live2d-expression')
  const modelLabel = optionalElement<HTMLElement>('live2d-model-label')
  const stage = optionalElement<HTMLElement>('live2d-stage')

  if (modelLabel) modelLabel.textContent = `Live2D · ${LIVE2D_CONFIG.displayName}`
  if (expressionField) expressionField.hidden = true
  if (motionPanel) motionPanel.hidden = true
  motionToggle.setAttribute('aria-expanded', 'false')

  const controller = new Live2DController({
    modelUrl: publicAssetUrl(LIVE2D_CONFIG.modelPath),
    coreUrl: publicAssetUrl(LIVE2D_CONFIG.corePath),
    lipSyncParameters: LIVE2D_CONFIG.lipSyncParameters,
  })

  // 动作面板：按配置生成编号按钮，映射 model3.json 中的动作组。
  if (motionButtons) {
    for (const slot of LIVE2D_CONFIG.motions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'motion-btn'
      button.textContent = slot.label
      button.title = slot.title
      button.dataset.motion = slot.label
      button.addEventListener('click', () => {
        void playSlot(slot, button)
      })
      motionButtons.appendChild(button)
    }
  }

  async function playSlot(slot: Live2DMotionSlot, button: HTMLButtonElement): Promise<void> {
    motionButtons?.querySelectorAll('.motion-btn.playing').forEach((item) => item.classList.remove('playing'))
    button.classList.add('playing')
    status.textContent = `播放动作 ${slot.label}…`
    const played = await controller.playMotion(slot)
    button.classList.toggle('playing', played)
    status.textContent = played
      ? `${LIVE2D_CONFIG.displayName} · 动作 ${slot.label} 已播放`
      : `${LIVE2D_CONFIG.displayName} · 动作组 ${slot.group || '(默认)'} 不可用`
  }

  motionToggle.addEventListener('click', () => {
    if (!motionPanel) return
    const visible = motionPanel.hidden
    motionPanel.hidden = !visible
    motionToggle.setAttribute('aria-expanded', String(visible))
  })

  // 只有模型配置了表情（如本地 Mao 素材）才显示表情下拉框。
  if (expressionSelect && expressionField && LIVE2D_CONFIG.expressions.length > 0) {
    expressionField.hidden = false
    const placeholder = document.createElement('option')
    placeholder.value = ''
    placeholder.textContent = '选择表情'
    expressionSelect.appendChild(placeholder)
    for (const id of LIVE2D_CONFIG.expressions) {
      const option = document.createElement('option')
      option.value = id
      option.textContent = id
      expressionSelect.appendChild(option)
    }
    expressionSelect.addEventListener('change', () => {
      if (!expressionSelect.value) return
      void controller.setExpression(expressionSelect.value).then((applied) => {
        status.textContent = applied
          ? `${LIVE2D_CONFIG.displayName} · 表情 ${expressionSelect.value} 已应用`
          : `${LIVE2D_CONFIG.displayName} · 表情未能应用`
      })
    })
  }

  toggle.addEventListener('click', () => {
    const hidden = container.classList.toggle('hidden')
    toggle.setAttribute('aria-pressed', String(!hidden))
    toggle.textContent = hidden ? '🚫' : '👁️'
    toggle.title = hidden ? '显示角色' : '隐藏角色'
    status.textContent = hidden ? '角色已隐藏' : `${LIVE2D_CONFIG.displayName} 已显示`
  })

  stage?.classList.add('loading')
  void controller
    .mount(canvas)
    .then(() => {
      stage?.classList.remove('loading')
      stage?.classList.add('loaded')
      status.textContent = `${LIVE2D_CONFIG.displayName} 已加载`
    })
    .catch((error: unknown) => {
      stage?.classList.remove('loading')
      stage?.classList.add('load-failed')
      status.textContent = `Live2D 加载失败：${error instanceof Error ? error.message : String(error)}`
    })

  return controller
}
