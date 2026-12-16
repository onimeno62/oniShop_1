export {}

declare global {
  interface Window {
    /** Injected by the Oniisho Android wrapper shell. */
    Capacitor?: { isNative?: boolean }
    BarcodeDetector?: new (options?: { formats?: string[] }) => {
      detect: (source: HTMLVideoElement | ImageBitmapSource) => Promise<{ rawValue: string }[]>
    }
  }
}
