import { CHARACTER_NAME } from '../config/character'
import { optionalElement } from '../utils/dom'

export interface BubbleView {
  /** 显示介绍或最新一条回复；内容继续保留直到下一条。 */
  show(text: string): void
  hide(): void
}

/**
 * Live2D 回复气泡（参考仓库 Greeting.jsx 的适配：介绍/回复不在聊天列表里抢焦点，
 * 而是贴近角色展示；原消息列表仍保留为对话记录）。
 */
export function createBubbleView(): BubbleView {
  const bubble = optionalElement<HTMLElement>('live2d-bubble')
  const textElement = optionalElement<HTMLElement>('live2d-bubble-text')
  if (!bubble || !textElement) {
    return { show: () => undefined, hide: () => undefined }
  }
  const speaker = bubble.querySelector<HTMLElement>('.live2d-bubble__speaker')
  if (speaker) speaker.textContent = CHARACTER_NAME

  return {
    show(text) {
      const message = text.trim()
      if (!message) return
      textElement.textContent = message
      bubble.hidden = false
      bubble.classList.remove('visible')
      // 触发一次布局，让恢复显示时有淡入/上浮动画。
      void bubble.offsetWidth
      bubble.classList.add('visible')
      bubble.scrollTop = 0
    },
    hide() {
      bubble.classList.remove('visible')
      bubble.hidden = true
    },
  }
}
