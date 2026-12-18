import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { Button } from '@/components/ui/button'

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorConstructor = {
  new (options: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

// Pakai BarcodeDetector bawaan browser bila ada (Chrome/Android), selain itu jsQR.
async function createDetector(): Promise<Detector | null> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector
  if (!Native) return null
  try {
    const formats = (await Native.getSupportedFormats?.()) ?? ['qr_code']
    return formats.includes('qr_code') ? new Native({ formats: ['qr_code'] }) : null
  } catch {
    return null
  }
}

function cameraErrorMessage(err: unknown) {
  if (!window.isSecureContext) {
    return 'Kamera hanya bisa dipakai lewat http://localhost atau HTTPS. Buka aplikasi dari komputer yang menjalankannya, atau pakai kolom SKU.'
  }
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError') return 'Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Kamera tidak ditemukan di perangkat ini.'
  if (name === 'NotReadableError') return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.'
  return 'Kamera tidak bisa dibuka.'
}

// Kode yang sama diabaikan selama jeda ini, supaya satu QR tidak terbaca berkali-kali.
const REPEAT_DELAY_MS = 2000

export default function QrScanner({ onDetect, onClose }: { onDetect: (text: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onDetectRef = useRef(onDetect)
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [error, setError] = useState('')

  useEffect(() => {
    onDetectRef.current = onDetect
  }, [onDetect])

  useEffect(() => {
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false
    let last = { text: '', at: 0 }
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })

    function report(text: string) {
      const now = Date.now()
      if (text === last.text && now - last.at < REPEAT_DELAY_MS) return
      last = { text, at: now }
      onDetectRef.current(text)
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia tidak tersedia')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (stopped) return
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        const detector = await createDetector()
        setStatus('scanning')

        const tick = async () => {
          if (stopped) return
          if (video.readyState >= video.HAVE_ENOUGH_DATA) {
            try {
              if (detector) {
                const codes = await detector.detect(video)
                if (codes[0]?.rawValue) report(codes[0].rawValue)
              } else if (context) {
                // Perkecil gambar supaya decoding cepat di HP.
                const scale = Math.min(1, 640 / video.videoWidth)
                canvas.width = Math.round(video.videoWidth * scale)
                canvas.height = Math.round(video.videoHeight * scale)
                context.drawImage(video, 0, 0, canvas.width, canvas.height)
                const image = context.getImageData(0, 0, canvas.width, canvas.height)
                const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
                if (code?.data) report(code.data)
              }
            } catch {
              // Frame gagal dibaca; lanjut ke frame berikutnya.
            }
          }
          frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
      } catch (err) {
        if (stopped) return
        setError(cameraErrorMessage(err))
        setStatus('error')
      }
    }

    void start()
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {status === 'starting' && 'Membuka kamera...'}
          {status === 'scanning' && 'Arahkan kamera ke QR barang'}
          {status === 'error' && 'Kamera tidak tersedia'}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>Tutup kamera</Button>
      </div>
      {status === 'error' ? (
        <p className="text-sm text-red-600" role="alert">{error}</p>
      ) : (
        <div className="relative overflow-hidden rounded-md bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-white/80" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
