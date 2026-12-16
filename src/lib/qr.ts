'use client'

/** Offline QR code generation (node-qrcode, pure JS, no network). */
import QRCode from 'qrcode'

export async function makeQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 220,
    color: { dark: '#134e4a', light: '#ffffff' },
  })
}
