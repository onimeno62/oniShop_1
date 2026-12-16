'use client'

import { useFmt } from './ui'

export interface ChartDatum {
  label: string
  value: number
  hint?: string
}

/** Hand-rolled SVG bar chart, teal, RTL-safe (chart itself reads LTR). */
export function BarChart({
  data,
  height = 190,
  labelEvery = 1,
}: {
  data: ChartDatum[]
  height?: number
  labelEvery?: number
}) {
  const { num } = useFmt()
  const max = Math.max(...data.map((d) => d.value), 1)
  const W = 800
  const H = 210
  const padX = 10
  const labelH = 34
  const gap = Math.min(8, (W / Math.max(data.length, 1)) * 0.18)
  const bw = (W - padX * 2) / Math.max(data.length, 1)

  return (
    <div dir="ltr" className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={height}
        role="img"
        aria-label="نمودار فروش روزانه"
        preserveAspectRatio="xMidYMid meet"
      >
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line
            key={g}
            x1={0}
            x2={W}
            y1={(H - labelH) * (1 - g)}
            y2={(H - labelH) * (1 - g)}
            stroke="#e7e5e4"
            strokeWidth={1}
            strokeDasharray="5 6"
          />
        ))}
        {data.map((d, i) => {
          const h = d.value > 0 ? Math.max((d.value / max) * (H - labelH - 14), 4) : 0
          const x = padX + i * bw + gap / 2
          const w = Math.max(bw - gap, 2)
          const cx = x + w / 2
          const isTop = d.value === max && d.value > 0
          return (
            <g key={i}>
              {h > 0 ? (
                <rect x={x} y={H - labelH - h} width={w} height={h} rx={4} fill="#0F766E">
                  <title>{`${d.hint || d.label}: ${num(d.value)} تومان`}</title>
                </rect>
              ) : (
                <rect x={x} y={H - labelH - 2} width={w} height={2} rx={1} fill="#d6d3d1">
                  <title>{`${d.hint || d.label}: 0`}</title>
                </rect>
              )}
              {isTop && (
                <text x={cx} y={H - labelH - h - 8} textAnchor="middle" fontSize={22} fill="#0F766E" fontWeight="700">
                  {num(d.value)}
                </text>
              )}
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={cx} y={H - 10} textAnchor="middle" fontSize={22} fill="#78716c">
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
