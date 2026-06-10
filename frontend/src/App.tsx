import React, { useRef, useCallback, useEffect } from 'react'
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
  const isRecording = useSimStore(s => s.isRecording)
  const setRecording = useSimStore(s => s.setRecording)
  const setRecordingTime = useSimStore(s => s.setRecordingTime)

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

    mediaRecorderRef.current = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)

    mediaRecorderRef.current.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data)
      }
    }

    mediaRecorderRef.current.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `particle-simulation-${Date.now()}.webm`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      chunksRef.current = []
    }

    mediaRecorderRef.current.start()
    setRecording(true)

    let seconds = 0
    timerRef.current = window.setInterval(() => {
      seconds++
      setRecordingTime(seconds)
    }, 1000)
  }, [gl, setRecording, setRecordingTime])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setRecording(false)
  }, [setRecording])

  useEffect(() => {
    if (isRecording && !mediaRecorderRef.current) {
      startRecording()
    } else if (!isRecording && mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      stopRecording()
    }
  }, [isRecording, startRecording, stopRecording])

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop()
      }
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [])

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
