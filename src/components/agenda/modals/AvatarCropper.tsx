import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { tr } from '@/components/agenda/i18n'

const MAX_ZOOM = 4
const OUTPUT_SIZE = 256

/** Geser (offset) dibatasi agar lingkaran potong selalu tertutup penuh oleh gambar. */
export function clampOffset(
  offset: { x: number; y: number },
  image: { width: number; height: number },
  scale: number,
  diameter: number,
) {
  const maxX = Math.max(0, (image.width * scale - diameter) / 2)
  const maxY = Math.max(0, (image.height * scale - diameter) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  }
}

/** Area gambar asli (piksel) yang berada di dalam lingkaran potong. */
export function cropRegion(
  offset: { x: number; y: number },
  image: { width: number; height: number },
  scale: number,
  diameter: number,
) {
  const size = diameter / scale
  return {
    sx: image.width / 2 - offset.x / scale - size / 2,
    sy: image.height / 2 - offset.y / scale - size / 2,
    size,
  }
}

/**
 * Pemotong foto profil bulat ala Instagram: geser untuk memosisikan, cubit / geser slider / scroll untuk zoom.
 * Hasil: JPEG persegi 256x256 (dipotong bulat oleh tampilan avatar).
 */
export function AvatarCropper({
  file,
  onCancel,
  onDone,
}: {
  file: File
  onCancel: () => void
  onDone: (dataUrl: string) => void
}) {
  const [src, setSrc] = useState('')
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [error, setError] = useState('')
  const [diameter, setDiameter] = useState(280)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ offset: { x: number; y: number }; zoom: number; distance: number } | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    const fit = () => setDiameter(Math.max(200, Math.min(320, window.innerWidth - 64)))
    fit()
    window.addEventListener('resize', fit)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('resize', fit)
      document.body.style.overflow = previous
    }
  }, [])

  const baseScale = useMemo(
    () => (natural ? Math.max(diameter / natural.width, diameter / natural.height) : 1),
    [natural, diameter],
  )
  const scale = baseScale * zoom

  const move = useCallback(
    (next: { x: number; y: number }, nextScale = scale) => {
      if (!natural) return
      setOffset(clampOffset(next, natural, nextScale, diameter))
    },
    [natural, scale, diameter],
  )

  const applyZoom = useCallback(
    (nextZoom: number) => {
      if (!natural) return
      const clamped = Math.min(MAX_ZOOM, Math.max(1, nextZoom))
      setZoom(clamped)
      setOffset((current) => clampOffset(current, natural, baseScale * clamped, diameter))
    },
    [natural, baseScale, diameter],
  )

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = Array.from(pointers.current.values())
    gesture.current = {
      offset,
      zoom,
      distance: points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0,
    }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId)
    if (!previous || !gesture.current) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = Array.from(pointers.current.values())
    if (points.length >= 2 && gesture.current.distance > 0) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      applyZoom(gesture.current.zoom * (distance / gesture.current.distance))
      return
    }
    move({
      x: offset.x + (event.clientX - previous.x),
      y: offset.y + (event.clientY - previous.y),
    })
  }

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    gesture.current = null
    const rest = Array.from(pointers.current.values())
    if (rest.length === 1) {
      gesture.current = { offset, zoom, distance: 0 }
    }
  }

  const confirm = () => {
    const image = imageRef.current
    if (!image || !natural) return
    const { sx, sy, size } = cropRegion(offset, natural, scale, diameter)
    const canvas = document.createElement('canvas')
    canvas.width = OUTPUT_SIZE
    canvas.height = OUTPUT_SIZE
    const context = canvas.getContext('2d')
    if (!context) return setError(tr('Foto tidak dapat diproses.'))
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
    context.drawImage(image, sx, sy, size, size, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
    onDone(canvas.toDataURL('image/jpeg', 0.85))
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/70 backdrop-blur-sm sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Potong foto profil')}
    >
      <div className="w-full max-w-sm rounded-t-3xl bg-slate-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-300">
            {tr('Batal')}
          </button>
          <h2 className="text-sm font-bold">{tr('Potong Foto')}</h2>
          <button
            type="button"
            onClick={confirm}
            disabled={!natural}
            className="text-sm font-bold text-sky-400 disabled:opacity-40"
          >
            {tr('Selesai')}
          </button>
        </div>

        <div
          className="relative mx-auto touch-none select-none overflow-hidden rounded-xl bg-black"
          style={{ width: diameter, height: diameter, cursor: 'grab' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(event) => applyZoom(zoom - event.deltaY * 0.002)}
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imageRef}
              src={src}
              alt="Foto yang akan dipotong"
              draggable={false}
              onLoad={(event) => {
                const target = event.currentTarget
                setNatural({ width: target.naturalWidth, height: target.naturalHeight })
              }}
              onError={() => setError(tr('Gambar tidak dapat dibaca. Coba foto lain.'))}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={
                natural
                  ? {
                      width: natural.width,
                      height: natural.height,
                      transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                      transformOrigin: 'center',
                    }
                  : { opacity: 0 }
              }
            />
          )}
          {/* Lubang lingkaran: area di luar lingkaran digelapkan seperti pada Instagram. */}
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ boxShadow: '0 0 0 9999px rgba(2,6,23,0.62)', border: '2px solid rgba(255,255,255,0.85)' }}
          />
        </div>

        <div className="mt-5 flex items-center gap-3">
          <span className="text-xs text-slate-400">−</span>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(event) => applyZoom(Number(event.target.value))}
            aria-label={tr('Perbesar foto')}
            className="h-1.5 w-full cursor-pointer accent-sky-400"
          />
          <span className="text-xs text-slate-400">+</span>
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-400">
          {tr('Geser foto untuk mengatur posisi. Cubit atau geser slider untuk memperbesar.')}
        </p>
        {error && <p className="mt-2 text-center text-xs font-semibold text-red-400">{error}</p>}
      </div>
    </div>
  )
}
