import './ui/styles.css'

import { AudioPlayer } from './audio/player'
import { AudioRecorder } from './audio/recorder'
import { INTRO_MESSAGE } from './config/character'
import { initLive2D } from './live2d/client'
import { ControlClient } from './transport/control-client'
import { initBackgroundCarousel } from './ui/background'
import { createBubbleView } from './ui/bubble'
import { createChatView } from './ui/chat'
import { initSettingsPanel } from './ui/settings'
import { optionalElement } from './utils/dom'

const DEFAULT_CONTROL_URL = 'ws://127.0.0.1:8090/ws/control'

type CharacterState = 'idle' | 'thinking' | 'speaking' | 'offline'

// 参考仓库页面初始化顺序：背景轮播 → 设置面板 → 页面主体与 Live2D。
initBackgroundCarousel()
initSettingsPanel()

const chat = createChatView()
const bubble = createBubbleView()
const player = new AudioPlayer()
const recorder = new AudioRecorder()
const live2d = initLive2D()
const characterStatus = optionalElement<HTMLElement>('character-status')

function setCharacterStatus(state: CharacterState, label: string): void {
  if (!characterStatus) return
  characterStatus.className = `character-status character-status--${state}`
  characterStatus.textContent = label
}

// 参考仓库的 Greeting 这里改为 Live2D 舞台上的展示气泡：先显示角色介绍。
bubble.show(INTRO_MESSAGE)
setCharacterStatus('idle', '空闲')

const controlUrl = window.vob?.controlUrl
if (!controlUrl) {
  chat.appendMessage('system', '未读到 preload 桥，回退到默认后端地址。')
}

const client = new ControlClient(controlUrl ?? DEFAULT_CONTROL_URL, {
  onStatus: (status) => {
    chat.setStatus(status)
    if (status === 'offline') {
      live2d.setSpeaking(false)
      setCharacterStatus('offline', '离线')
    } else if (status === 'online') {
      setCharacterStatus('idle', '空闲')
    }
  },
  onSessionReady: (payload) => {
    chat.appendMessage('system', `会话已建立：${payload.session_id.slice(0, 8)}`)
  },
  onAgentText: (payload) => {
    chat.appendMessage('agent', payload.text)
    bubble.show(payload.text)
    setCharacterStatus('thinking', '准备语音…')
  },
  onTtsStarted: () => {
    chat.appendMessage('system', '正在生成语音…')
    setCharacterStatus('thinking', '生成语音…')
  },
  onTtsReady: (payload) => {
    const baseUrl = (controlUrl ?? DEFAULT_CONTROL_URL).replace(/^ws/, 'http').replace(/\/ws\/control$/, '')
    player.play(payload.tts_id, new URL(payload.audio_url, `${baseUrl}/`).toString(), {
      onStarted: () => {
        live2d.setSpeaking(true)
        setCharacterStatus('speaking', '说话中')
      },
      onEnded: () => {
        chat.setAudioPlaying(false)
        live2d.setSpeaking(false)
        setCharacterStatus('idle', '空闲')
      },
      onError: () => {
        chat.setAudioPlaying(false)
        live2d.setSpeaking(false)
        setCharacterStatus('idle', '空闲')
        chat.appendMessage('system', '语音播放失败。')
      },
    })
    chat.setAudioPlaying(true)
  },
  onTtsCancelled: () => {
    player.stop()
    live2d.setSpeaking(false)
    chat.setAudioPlaying(false)
    setCharacterStatus('idle', '空闲')
  },
  onError: (payload) => {
    chat.setAudioPlaying(false)
    live2d.setSpeaking(false)
    setCharacterStatus('idle', '空闲')
    chat.appendMessage('system', `错误 ${payload.code}：${payload.message}`)
  },
})

chat.onSend((text) => {
  setCharacterStatus('thinking', '思考中')
  client.sendUserText(text)
})

chat.onStopAudio(() => {
  const ttsId = player.stop()
  live2d.setSpeaking(false)
  if (ttsId) {
    client.sendTtsCancel(ttsId)
  }
  chat.setAudioPlaying(false)
  setCharacterStatus('idle', '空闲')
})

chat.onRecord(async (recording) => {
  try {
    if (recording) {
      await recorder.start()
      chat.setRecording(true)
      chat.appendMessage('system', '正在录音…')
      return
    }

    chat.setRecording(false)
    chat.appendMessage('system', '正在转写…')
    const audio = await recorder.stop()
    const baseUrl = (controlUrl ?? DEFAULT_CONTROL_URL).replace(/^ws/, 'http').replace(/\/ws\/control$/, '')
    const form = new FormData()
    form.append('audio', audio, 'recording.webm')
    const response = await fetch(`${baseUrl}/asr`, { method: 'POST', body: form })
    if (!response.ok) throw new Error(`ASR HTTP ${response.status}`)
    const result = (await response.json()) as { text: string }
    chat.appendMessage('user', result.text)
    setCharacterStatus('thinking', '思考中')
    client.sendUserText(result.text)
  } catch (error) {
    chat.setRecording(false)
    chat.appendMessage('system', `录音失败：${error instanceof Error ? error.message : String(error)}`)
  }
})

client.connect()
