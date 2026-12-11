import { entityMeta } from '../../lib/entities'

/** Small SVG glyph matching the Cytoscape node shape, so the legend encodes shape + color. */
export function EntityShape({ type, size = 14 }: { type: string; size?: number }) {
  const { color, shape } = entityMeta(type)
  const s = size
  const h = s / 2
  const poly = (n: number, rot = -Math.PI / 2) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n
      return `${h + h * 0.92 * Math.cos(a)},${h + h * 0.92 * Math.sin(a)}`
    }).join(' ')
  let el
  switch (shape) {
    case 'star': {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 === 0 ? h * 0.95 : h * 0.42
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        return `${h + r * Math.cos(a)},${h + r * Math.sin(a)}`
      }).join(' ')
      el = <polygon points={pts} />
      break
    }
    case 'round-rectangle':
      el = <rect x={1} y={2.5} width={s - 2} height={s - 5} rx={3} />
      break
    case 'barrel':
      el = <rect x={2} y={1} width={s - 4} height={s - 2} rx={s / 3} />
      break
    case 'hexagon':
      el = <polygon points={poly(6, 0)} />
      break
    case 'octagon':
      el = <polygon points={poly(8, Math.PI / 8)} />
      break
    case 'pentagon':
      el = <polygon points={poly(5)} />
      break
    case 'triangle':
      el = <polygon points={poly(3)} />
      break
    case 'diamond':
    case 'round-diamond':
      el = <polygon points={`${h},1 ${s - 1},${h} ${h},${s - 1} 1,${h}`} />
      break
    case 'vee':
      el = <polygon points={`1,2 ${h},${s * 0.42} ${s - 1},2 ${h},${s - 1}`} />
      break
    case 'round-tag':
      el = <polygon points={`2,2 ${s * 0.65},2 ${s - 1},${h} ${s * 0.65},${s - 2} 2,${s - 2}`} />
      break
    default:
      el = <circle cx={h} cy={h} r={h - 1} />
  }
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} fill={color} aria-hidden className="shrink-0">
      {el}
    </svg>
  )
}
