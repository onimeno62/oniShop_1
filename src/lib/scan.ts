import jsQR from 'jsqr'

/**
 * Start a barcode scan loop on a <video> element.
 * Uses the native BarcodeDetector when available (Chrome/Android WebView),
 * otherwise falls back to getUserMedia + jsQR decoding on canvas frames.
 *
 * Returns a stop() function that releases the camera. Throws Error with a
 * Persian message when camera access is impossible, so the UI can show a
 * toast and the user can always type the code manually.
 */
export async function startBarcodeScan(
  video: HTMLVideoElement,
  onDetected: (code: string) => void,
): Promise<() => void> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('دسترسی به دوربین در این محیط امکان‌پذیر نیست')
  }
  if (!window.isSecureContext && !(window as Window & { Capacitor?: unknown }).Capacitor) {
    throw new Error('برای استفاده از دوربین، صفحه باید در محیط امن باز شود')
  }

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    })
  } catch (err) {
    const name = (err as DOMException)?.name
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new Error('دسترسی به دوربین رد شد — لطفاً از تنظیمات مرورگر اجازه دهید')
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new Error('دوربینی یافت نشد')
    }
    throw new Error('روشن کردن دوربین ناموفق بود')
  }

  video.srcObject = stream
  video.setAttribute('playsinline', 'true')
  try {
    await video.play()
  } catch {
    /* autoplay guard — frame loop still works once metadata loads */
  }

  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const stop = () => {
    stopped = true
    if (timer !== null) clearTimeout(timer)
    stream.getTracks().forEach((t) => t.stop())
    video.srcObject = null
  }

  const finish = (code: string) => {
    if (stopped) return
    stop()
    onDetected(code)
  }

  if ('BarcodeDetector' in window) {
    const detector = new (
      window as Window & {
        BarcodeDetector: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>
        }
      }
    ).BarcodeDetector({
      formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'itf', 'qr_code'],
    })
    const loop = async () => {
      if (stopped) return
      try {
        if (video.readyState >= 2) {
          const codes = await detector.detect(video)
          if (codes && codes.length > 0 && codes[0].rawValue) {
            finish(codes[0].rawValue)
            return
          }
        }
      } catch {
        /* transient decode errors — keep looping */
      }
      timer = setTimeout(loop, 150)
    }
    loop()
  } else {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) {
      stop()
      throw new Error('پشتیبانی از دوربین در این مرورگر وجود ندارد')
    }
    const loop = () => {
      if (stopped) return
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        ctx.drawImage(video, 0, 0)
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const res = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
        if (res && res.data) {
          finish(res.data)
          return
        }
      }
      timer = setTimeout(loop, 120)
    }
    loop()
  }

  return stop
}
