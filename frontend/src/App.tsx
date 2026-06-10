import { useRef, useCallback, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import ParticleSystem from './components/ParticleSystem'
import ControlPanel from './components/ControlPanel'
import StatsOverlay from './components/StatsOverlay'
import { useSimStore } from './store/simulation'

function CanvasRecorder() {
  const { gl } = useThree()
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const mimeTypeRef = useRef<string>('')
  const isRecording = useSimStore(s => s.isRecording)
  const setRecordingTime = useSimStore(s => s.setRecordingTime)

  const cleanupTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const startRecording = useCallback(() => {
    const canvas = gl.domElement
    const stream = canvas.captureStream(30)
    chunksRef.current = []

    const mimeTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    let mimeType = ''
    for (const type of mimeTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        mimeType = type
        break
      }
    }
    mimeTypeRef.current = mimeType

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    mediaRecorderRef.current = recorder

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data)
      }
    }

    recorder.onstop = () => {
      try {
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current || 'video/webm' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `particle-simulation-${Date.now()}.webm`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }
      } catch (e) {
        console.error('Failed to save recording:', e)
      } finally {
        chunksRef.current = []
        mediaRecorderRef.current = null
      }
    }

    recorder.start(100)

    let seconds = 0
    setRecordingTime(0)
    timerRef.current = window.setInterval(() => {
      seconds++
      setRecordingTime(seconds)
    }, 1000)
  }, [gl, setRecordingTime])

  const stopRecording = useCallback(() => {
    cleanupTimer()
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop()
      } catch (e) {
        console.warn('Failed to stop MediaRecorder:', e)
        chunksRef.current = []
        mediaRecorderRef.current = null
      }
    } else {
      chunksRef.current = []
      mediaRecorderRef.current = null
    }
  }, [cleanupTimer])

  useEffect(() => {
    if (isRecording) {
      if (!mediaRecorderRef.current) {
        startRecording()
      }
    } else {
      if (mediaRecorderRef.current) {
        stopRecording()
      }
    }
  }, [isRecording, startRecording, stopRecording])

  useEffect(() => {
    return () => {
      cleanupTimer()
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop()
        } catch (e) {
          // ignore
        }
      }
      chunksRef.current = []
      mediaRecorderRef.current = null
    }
  }, [cleanupTimer])

  return null
}

export default function App() {
  return (
    <div className="flex w-full h-full">
      <div className="flex-1 relative">
        <Canvas camera={{ position: [0, 0, 30], fov: 60 }}>
          <color attach="background" args={['#050510']} />
          <ambientLight intensity={0.5} />
          <pointLight position={[10, 10, 10]} />
          <Stars radius={80} depth={50} count={1000} factor={3} />
          <ParticleSystem />
          <OrbitControls makeDefault enableDamping />
          <CanvasRecorder />
        </Canvas>
        <StatsOverlay />
      </div>
      <ControlPanel />
    </div>
  )
}
