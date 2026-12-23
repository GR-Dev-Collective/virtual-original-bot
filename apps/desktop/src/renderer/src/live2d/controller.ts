import * as PIXI from 'pixi.js'
import { ShaderSystem } from '@pixi/core'
import { install as installCspSupport } from '@pixi/unsafe-eval'
import type { Live2DModel as Live2DModelType } from 'pixi-live2d-display/cubism4'

import type { Live2DMotionSlot } from '../config/live2d'

declare global {
  interface Window {
    Live2DCubismCore?: unknown
  }
}

export interface Live2DControllerOptions {
  modelUrl: string
  coreUrl: string
  lipSyncParameters: string[]
}

type ParameterModel = {
  getParameterIndex(parameterId: string): number
  getParameterDefaultValue(parameterIndex: number): number
  getParameterMaximumValue(parameterIndex: number): number
  setParameterValueByIndex(parameterIndex: number, value: number, weight?: number): void
}

type FocusableInternalModel = {
  focusController?: { focus(x: number, y: number, instant?: boolean): void }
}

type Live2DModelInstance = InstanceType<typeof Live2DModelType>

const coreLoaders = new Map<string, Promise<void>>()

function loadCubismCore(url: string): Promise<void> {
  if (window.Live2DCubismCore) return Promise.resolve()
  const existing = coreLoaders.get(url)
  if (existing) return existing

  const loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = url
    script.async = true
    script.onload = () => {
      if (window.Live2DCubismCore) resolve()
      else reject(new Error('Cubism Core 已加载但未注册全局对象'))
    }
    script.onerror = () => {
      coreLoaders.delete(url)
      reject(new Error('Cubism Core 加载失败'))
    }
    document.head.appendChild(script)
  })
  coreLoaders.set(url, loader)
  return loader
}

/**
 * Live2D 加载、动作、表情、眼神跟随、拖拽、双击缩放和口型状态。
 *
 * 与参考仓库（PingGuoMiaoMiao.github.io）保持同样的 pixi-live2d-display +
 * Cubism Core + /live2d-samples 思路；区别是这里使用 cubism4 专用入口，不
 * monkey-patch 内部 MotionManager，并改用 focusController 做眼神跟随。
 */
export class Live2DController {
  private app: PIXI.Application | null = null
  private model: Live2DModelInstance | null = null
  private live2DModelClass: typeof Live2DModelType | null = null
  private speaking = false
  private lipSyncIndex = -1
  private baseScale = 1
  private zoom = 1
  private naturalWidth = 1
  private naturalHeight = 1
  private interactionAbort: AbortController | null = null
  private resizeObserver: ResizeObserver | null = null

  constructor(private readonly options: Live2DControllerOptions) {}

  async mount(canvas: HTMLCanvasElement): Promise<void> {
    if (this.app) return
    await loadCubismCore(this.options.coreUrl)
    const { Live2DModel } = await import('pixi-live2d-display/cubism4')
    installCspSupport({ ShaderSystem })
    this.live2DModelClass = Live2DModel
    Live2DModel.registerTicker(PIXI.Ticker)

    this.app = new PIXI.Application({
      view: canvas,
      backgroundAlpha: 0,
      antialias: true,
      autoStart: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: canvas.parentElement ?? undefined,
    })
    await this.load()
    this.bindInteractions(canvas)
    this.resizeObserver = new ResizeObserver(() => this.fit())
    if (canvas.parentElement) this.resizeObserver.observe(canvas.parentElement)
  }

  async load(): Promise<void> {
    if (!this.app) throw new Error('Live2D 画布尚未初始化')
    if (!this.live2DModelClass) throw new Error('Cubism 4 运行时尚未加载')

    if (this.model) {
      this.model.internalModel.off('beforeModelUpdate', this.updateMouth)
      this.app.stage.removeChild(this.model)
      this.model.destroy({ children: true, texture: false, baseTexture: false })
      this.model = null
    }

    const model = await this.live2DModelClass.from(this.options.modelUrl, { autoInteract: false })
    model.anchor.set(0.5, 1)
    this.model = model
    this.lipSyncIndex = this.resolveLipSyncIndex()
    model.internalModel.on('beforeModelUpdate', this.updateMouth)
    this.app.stage.addChild(model)
    // model.width / height follow the current scale; remember the natural size
    // once so ResizeObserver callbacks don't feed the scaled size back into fit().
    this.naturalWidth = model.width
    this.naturalHeight = model.height
    this.fit()
    this.zoom = 1

    try {
      await model.motion('Idle', 0)
    } catch {
      // 模型没有 Idle 动作组时保持静默，手动动作按钮仍可用
    }
  }

  /** 播放动作面板中的一个槽位。 */
  async playMotion(slot: Live2DMotionSlot): Promise<boolean> {
    if (!this.model) return false
    try {
      return await this.model.motion(slot.group, slot.index)
    } catch {
      return false
    }
  }

  async setExpression(expressionId: string): Promise<boolean> {
    if (!this.model) return false
    try {
      return await this.model.expression(expressionId)
    } catch {
      return false
    }
  }

  setSpeaking(speaking: boolean): void {
    this.speaking = speaking
    this.updateMouth()
  }

  destroy(): void {
    this.interactionAbort?.abort()
    this.interactionAbort = null
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    if (this.model) {
      this.model.internalModel.off('beforeModelUpdate', this.updateMouth)
      this.model.destroy({ children: true, texture: false, baseTexture: false })
    }
    this.app?.destroy(false, { children: true, texture: false, baseTexture: false })
    this.model = null
    this.live2DModelClass = null
    this.app = null
  }

  private resolveLipSyncIndex(): number {
    if (!this.model) return -1
    const coreModel = this.model.internalModel.coreModel as unknown as ParameterModel
    for (const id of this.options.lipSyncParameters) {
      const index = coreModel.getParameterIndex(id)
      if (index >= 0) return index
    }
    return -1
  }

  private readonly updateMouth = (): void => {
    if (!this.model || this.lipSyncIndex < 0) return
    const coreModel = this.model.internalModel.coreModel as unknown as ParameterModel
    const index = this.lipSyncIndex
    if (index < 0) return
    const defaultValue = coreModel.getParameterDefaultValue(index)
    const maxValue = coreModel.getParameterMaximumValue(index)
    if (!this.speaking) {
      coreModel.setParameterValueByIndex(index, defaultValue, 1)
      return
    }
    // 没有真实振幅分析时，用平滑的开合波形让口型在朗读时保持自然起伏。
    const wave = 0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 110))
    coreModel.setParameterValueByIndex(index, defaultValue + (maxValue - defaultValue) * wave, 1)
  }

  private bindInteractions(canvas: HTMLCanvasElement): void {
    this.interactionAbort?.abort()
    const abort = new AbortController()
    this.interactionAbort = abort
    const { signal } = abort

    let dragging = false
    let dragStartX = 0
    let dragStartY = 0
    let modelStartX = 0
    let modelStartY = 0

    canvas.style.cursor = 'grab'

    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (!this.model || event.button !== 0) return
        dragging = true
        dragStartX = event.clientX
        dragStartY = event.clientY
        modelStartX = this.model.x
        modelStartY = this.model.y
        canvas.style.cursor = 'grabbing'
        canvas.setPointerCapture?.(event.pointerId)
        event.preventDefault()
      },
      { signal },
    )

    const finishDrag = (event?: PointerEvent): void => {
      if (!dragging) return
      dragging = false
      canvas.style.cursor = 'grab'
      if (event) canvas.releasePointerCapture?.(event.pointerId)
    }

    window.addEventListener(
      'pointermove',
      (event) => {
        if (!this.model) return
        if (dragging) {
          this.model.x = modelStartX + (event.clientX - dragStartX)
          this.model.y = modelStartY + (event.clientY - dragStartY)
          return
        }
        this.focusFromPointer(event, canvas)
      },
      { signal, passive: true },
    )
    window.addEventListener('pointerup', finishDrag, { signal })
    canvas.addEventListener('pointercancel', finishDrag, { signal })
    window.addEventListener(
      'blur',
      () => {
        this.focusPoint(0, 0, true)
      },
      { signal },
    )

    canvas.addEventListener(
      'dblclick',
      () => {
        this.zoom = this.zoom === 1 ? 1.5 : 1
        this.applyScale()
      },
      { signal },
    )
  }

  private focusFromPointer(event: PointerEvent, canvas: HTMLCanvasElement): void {
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const x = (event.clientX - rect.left) / rect.width * 2 - 1
    const y = (event.clientY - rect.top) / rect.height * 2 - 1
    this.focusPoint(x, -y, false)
  }

  private focusPoint(x: number, y: number, instant: boolean): void {
    if (!this.model) return
    const internal = this.model.internalModel as unknown as FocusableInternalModel
    internal.focusController?.focus(
      Math.max(-1, Math.min(1, x)),
      Math.max(-1, Math.min(1, y)),
      instant,
    )
  }

  private readonly fit = (): void => {
    if (!this.model || !this.app?.view) return
    const canvas = this.app.view as HTMLCanvasElement
    const width = canvas.clientWidth || canvas.width
    const height = canvas.clientHeight || canvas.height
    if (width <= 0 || height <= 0) return
    this.baseScale = Math.min(width / this.naturalWidth, height / this.naturalHeight) * 0.9
    this.model.x = width / 2
    this.model.y = height * 0.98
    this.applyScale()
  }

  private applyScale(): void {
    this.model?.scale.set(this.baseScale * this.zoom)
  }
}
