import React, { useEffect, useRef, useState } from 'react'
import { Text, TextInput } from 'react-native'
import jsQR from 'jsqr'
import { Button, Label, Sheet, s } from './ui'

export function WebScanner({ onCode, onClose }: { onCode: (v: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const mounted = useRef(true)
  const callback = useRef(onCode)
  callback.current = onCode
  const [running, setRunning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [manual, setManual] = useState('')
  function stop() {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; stop() }
  }, [])
  function accept(value: string) {
    if (!value.trim()) return
    stop()
    onClose()
    callback.current(value.trim())
  }
  async function start() {
    if (starting || stream.current) return
    setStarting(true)
    setError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires a secure connection.')
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      if (!mounted.current) { media.getTracks().forEach((track) => track.stop()); return }
      stream.current = media
      if (!video.current) { stop(); return }
      video.current.srcObject = media
      await video.current.play()
      if (!mounted.current) { stop(); return }
      setRunning(true)
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      timer.current = setInterval(() => {
        const el = video.current
        if (!el || !ctx || !el.videoWidth || el.readyState < 2) return
        const scale = Math.min(1, 960 / el.videoWidth)
        canvas.width = Math.round(el.videoWidth * scale)
        canvas.height = Math.round(el.videoHeight * scale)
        ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })
        if (result) accept(result.data)
      }, 250)
    } catch {
      stop()
      if (mounted.current) setError('Camera unavailable. Allow camera access or enter the code below.')
    } finally {
      if (mounted.current) setStarting(false)
    }
  }
  return (
    <Sheet title="Scan QR" onClose={onClose}>
      <video ref={video} autoPlay playsInline muted
        style={{ display: running ? 'block' : 'none', width: '100%', maxHeight: 300, borderRadius: 12 }} />
      {!running && <Button disabled={starting} onPress={() => void start()}>Allow camera</Button>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <Label>Or enter a code</Label>
      <TextInput accessibilityLabel="Code" value={manual} onChangeText={setManual} style={s.input} />
      <Button kind="secondary" disabled={!manual.trim()} onPress={() => accept(manual)}>Use code</Button>
    </Sheet>
  )
}
