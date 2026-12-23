import { publicAssetUrl } from '../config/assets'
import { BACKGROUND_INTERVAL_MS, BACKGROUND_SLIDES } from '../config/backgrounds'
import { requireElement } from '../utils/dom'

/**
 * 背景轮播（参考仓库 BackgroundCarousel.astro 的适配版）。
 * 公共目录：public/backgrounds/。
 */
export function initBackgroundCarousel(): void {
  const carousel = requireElement<HTMLElement>('background-carousel')
  const overlay = carousel.querySelector<HTMLElement>('.backdrop-overlay')
  const slides: HTMLElement[] = []

  for (const [index, item] of BACKGROUND_SLIDES.entries()) {
    const slide = document.createElement('div')
    slide.className = `carousel-slide${index === 0 ? ' active' : ''}`
    slide.dataset.index = String(index)
    const caption = document.createElement('div')
    caption.className = 'text'
    caption.textContent = item.text
    slide.appendChild(caption)
    carousel.insertBefore(slide, overlay)
    slides.push(slide)
  }

  function load(slide: HTMLElement, index: number): void {
    if (slide.style.backgroundImage) return
    slide.style.backgroundImage = `url("${publicAssetUrl(BACKGROUND_SLIDES[index].image)}")`
  }

  let current = 0
  load(slides[0], 0)
  // 空闲时预加载下一张，避免切到下一张时白屏。
  const preloadNext = (): void => {
    const next = (current + 1) % slides.length
    load(slides[next], next)
  }
  const idleCallback = (window as unknown as {
    requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
  }).requestIdleCallback
  if (idleCallback) idleCallback.call(window, preloadNext, { timeout: 2000 })
  else window.setTimeout(preloadNext, 1000)

  window.setInterval(() => {
    if (slides.length < 2) return
    load(slides[(current + 1) % slides.length], (current + 1) % slides.length)
    slides[current].classList.remove('active')
    current = (current + 1) % slides.length
    slides[current].classList.add('active')
    preloadNext()
  }, BACKGROUND_INTERVAL_MS)
}
