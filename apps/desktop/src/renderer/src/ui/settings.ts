import { optionalElement } from '../utils/dom'

type Settings = {
  gradient: string
  radius: number
  hideCarousel: boolean
}

const DEFAULT_GRADIENT = 'linear-gradient(120deg, #bd34fe, #e0321b 30%, #41d1ff 60%)'
const STORAGE_KEY = 'site-settings'

function defaults(): Settings {
  const styles = getComputedStyle(document.documentElement)
  return {
    gradient: styles.getPropertyValue('--gradient').trim() || DEFAULT_GRADIENT,
    radius: Number.parseInt(styles.getPropertyValue('--radius'), 10) || 14,
    hideCarousel: false,
  }
}

/**
 * 站点设置面板（参考仓库 SettingsPanel.astro 的适配版）。
 * 保留同样的三组设置、localStorage key `site-settings`、CSS 变量 --gradient / --radius
 * 与 hide-carousel 类。
 */
export function initSettingsPanel(): void {
  const panel = optionalElement<HTMLElement>('settingsPanel')
  const button = optionalElement<HTMLButtonElement>('settingsBtn')
  if (!panel || !button) return

  const accentSelect = optionalElement<HTMLSelectElement>('accentSelect')
  const radiusRange = optionalElement<HTMLInputElement>('radiusRange')
  const bgToggle = optionalElement<HTMLInputElement>('bgToggle')
  const closeButton = optionalElement<HTMLButtonElement>('closeSettings')
  if (!accentSelect || !radiusRange || !bgToggle || !closeButton) return

  function load(): Settings {
    try {
      return { ...defaults(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<Settings>) }
    } catch {
      return defaults()
    }
  }

  function apply(settings: Settings): void {
    const root = document.documentElement
    root.style.setProperty('--gradient', settings.gradient)
    root.style.setProperty('--radius', `${settings.radius}px`)
    root.classList.toggle('hide-carousel', settings.hideCarousel)
  }

  function save(settings: Settings): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // 隐私模式 / 存储不可用时忽略，设置在当前会话仍然生效
    }
  }

  const settings = load()
  apply(settings)
  accentSelect.value = settings.gradient
  radiusRange.value = String(settings.radius)
  bgToggle.checked = settings.hideCarousel

  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden
    button.setAttribute('aria-expanded', String(!panel.hidden))
  })
  closeButton.addEventListener('click', () => {
    panel.hidden = true
    button.setAttribute('aria-expanded', 'false')
  })
  accentSelect.addEventListener('change', () => {
    settings.gradient = accentSelect.value
    apply(settings)
    save(settings)
  })
  radiusRange.addEventListener('input', () => {
    settings.radius = Number.parseInt(radiusRange.value, 10)
    apply(settings)
    save(settings)
  })
  bgToggle.addEventListener('change', () => {
    settings.hideCarousel = bgToggle.checked
    apply(settings)
    save(settings)
  })

  // 参考面板在氛围背景上默认隐藏；同步 aria-expanded。
  button.setAttribute('aria-expanded', String(!panel.hidden))
}
