/**
 * Compress an image file to a small JPEG data URL (offline, canvas-based).
 * Used for product photos (max 480px, q 0.7) and shop logo (max 240px).
 */
export function compressImageFile(file: File, maxSize = 480, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('فایل انتخاب‌شده تصویر نیست'))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('تصویر قابل خواندن نیست'))
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            reject(new Error('پردازش تصویر پشتیبانی نمی‌شود'))
            return
          }
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0, w, h)
          resolve(canvas.toDataURL('image/jpeg', quality))
        } catch {
          reject(new Error('پردازش تصویر ناموفق بود'))
        }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
