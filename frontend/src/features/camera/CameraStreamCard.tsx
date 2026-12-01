import { CameraOff, RefreshCw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Card } from '../../components/Card'

interface CameraStreamCardProps {
  streamUrl: string
  onDeactivate: () => Promise<void>
}

type StreamState = 'connecting' | 'live' | 'error'

const connectTimeoutMs = 15_000
const freezeTimeoutMs = 8_000

function playbackPosition(video: {
  currentTime: number
  getVideoPlaybackQuality?: () => VideoPlaybackQuality
}) {
  const quality = video.getVideoPlaybackQuality?.()
  return quality ? quality.totalVideoFrames - quality.droppedVideoFrames : video.currentTime
}

export function CameraStreamCard({ streamUrl, onDeactivate }: CameraStreamCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const retryDelayRef = useRef(1_000)
  const [state, setState] = useState<StreamState>('connecting')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = videoRef.current
    if (!element) return
    const video = element

    let playbackCheck: number | undefined
    let retryTimeout: number | undefined
    let failed = false

    function fail() {
      if (failed) return
      failed = true
      window.clearTimeout(connectTimeout)
      window.clearInterval(playbackCheck)
      setState('error')
      retryTimeout = window.setTimeout(() => {
        retryDelayRef.current = Math.min(retryDelayRef.current * 2, 30_000)
        setAttempt((current) => current + 1)
      }, retryDelayRef.current)
    }

    function playing() {
      if (failed || playbackCheck !== undefined) return
      window.clearTimeout(connectTimeout)
      retryDelayRef.current = 1_000
      setState('live')

      let lastPosition = playbackPosition(video)
      let lastAdvance = performance.now()
      playbackCheck = window.setInterval(() => {
        const position = playbackPosition(video)
        const now = performance.now()
        if (position !== lastPosition) {
          lastPosition = position
          lastAdvance = now
        } else if (now - lastAdvance >= freezeTimeoutMs) {
          fail()
        }
      }, 1_000)
    }

    const connectTimeout = window.setTimeout(fail, connectTimeoutMs)
    setState('connecting')

    video.addEventListener('playing', playing)
    video.addEventListener('error', fail)
    video.addEventListener('ended', fail)
    video.src = streamUrl
    return () => {
      window.clearTimeout(connectTimeout)
      window.clearInterval(playbackCheck)
      window.clearTimeout(retryTimeout)
      video.removeEventListener('playing', playing)
      video.removeEventListener('error', fail)
      video.removeEventListener('ended', fail)
      video.removeAttribute('src')
      video.load()
    }
  }, [attempt, streamUrl])

  return (
    <Card className="camera-card" aria-label="Tapo Live Stream">
      <video
        key={attempt}
        ref={videoRef}
        className={`camera-video ${state === 'live' ? 'is-visible' : ''}`}
        autoPlay
        muted
        playsInline
        preload="auto"
      />
      <div className="camera-card-scrim" aria-hidden="true" />
      <header className="camera-card-header">
        {state === 'live' && (
          <span className="live-badge">
            <i aria-hidden="true" /> LIVE
          </span>
        )}
        <span>Kamera</span>
      </header>
      {state !== 'live' && (
        <div className="camera-stream-state" role={state === 'error' ? 'alert' : 'status'}>
          {state === 'error' ? <CameraOff aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
          <strong>
            {state === 'error' ? 'Kamera momentan nicht erreichbar' : 'Kamera wird verbunden'}
          </strong>
          {state === 'error' && (
            <button
              type="button"
              onClick={() => {
                retryDelayRef.current = 1_000
                setAttempt((current) => current + 1)
              }}
            >
              <RefreshCw aria-hidden="true" /> Erneut verbinden
            </button>
          )}
        </div>
      )}
      <button className="camera-stop-button" type="button" onClick={() => void onDeactivate()}>
        <X aria-hidden="true" /> Kamera beenden
      </button>
    </Card>
  )
}
