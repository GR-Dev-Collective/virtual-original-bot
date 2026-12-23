/** 背景轮播资源（沿用参考仓库的四张图，放到 backgrounds/ 子目录）。 */
export interface BackgroundSlide {
  image: string
  text: string
}

export const BACKGROUND_SLIDES: BackgroundSlide[] = [
  { image: 'backgrounds/wallhaven-5g99w9_3840x1600.png', text: 'First Slide' },
  { image: 'backgrounds/wallhaven-jxkrzy_3840x1600.png', text: 'Second Slide' },
  { image: 'backgrounds/wallhaven-we7767_3440x1440.png', text: 'Third Slide' },
  { image: 'backgrounds/小南娘图.jpg', text: 'Fourth Slide' },
]

export const BACKGROUND_INTERVAL_MS = 6500
