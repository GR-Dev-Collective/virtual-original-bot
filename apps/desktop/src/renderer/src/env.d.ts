interface VobBridge {
  controlUrl: string
}

interface Window {
  vob?: VobBridge
}

interface ImportMetaEnv {
  /** Live2D model id, e.g. hiyori_pro_en / mao. Defaults to hiyori_pro_en. */
  readonly VITE_VOB_LIVE2D_MODEL?: string
}
