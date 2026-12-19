import type { CanvasConnection, CanvasItem, ShapeType, StudioTheme } from '../types/workspace'

export const shapes: ShapeType[] = ['rectangle', 'rounded', 'ellipse', 'diamond', 'hexagon', 'pill']
export const palette = ['#4f46e5', '#7c3aed', '#2563eb', '#0891b2', '#0f766e', '#15803d', '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#475569', '#ffffff']
const tones: Record<CanvasItem['color'], { light: [string, string]; dark: [string, string] }> = {
  neutral: { light: ['#ffffff', '#64748b'], dark: ['#202636', '#94a3b8'] },
  violet: { light: ['#ede9fe', '#6d28d9'], dark: ['#302154', '#a78bfa'] },
  blue: { light: ['#dbeafe', '#1d4ed8'], dark: ['#18365a', '#60a5fa'] },
  amber: { light: ['#fef3c7', '#a16207'], dark: ['#45321b', '#fbbf24'] },
  mint: { light: ['#d1fae5', '#047857'], dark: ['#163a32', '#34d399'] },
}
export const isHex = (value?: string) => !!value && /^#[0-9a-f]{6}$/i.test(value)
export function inkFor(fill: string) {
  const rgb = [1, 3, 5].map(i => parseInt(fill.slice(i, i + 2), 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]
  return luminance > .179 ? '#000000' : '#ffffff'
}
export function nodeColors(item: CanvasItem, theme: StudioTheme) {
  const tone = (tones[item.color] ?? tones.neutral)[theme]
  const fill = isHex(item.fillColor) ? item.fillColor! : tone[0]
  const stroke = isHex(item.strokeColor) ? item.strokeColor! : tone[1]
  return { fill, stroke, ink: inkFor(fill) }
}
type Bounds = Pick<CanvasItem, 'x' | 'y' | 'width' | 'height'>
export function connectorPath(from: Bounds, to: Bounds, type: CanvasConnection['type'] = 'curved') {
  const a = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  const b = { x: to.x + to.width / 2, y: to.y + to.height / 2 }
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
  const sign = horizontal ? (b.x >= a.x ? 1 : -1) : (b.y >= a.y ? 1 : -1)
  const x1 = horizontal ? a.x + sign * from.width / 2 : a.x
  const y1 = horizontal ? a.y : a.y + sign * from.height / 2
  const x2 = horizontal ? b.x - sign * to.width / 2 : b.x
  const y2 = horizontal ? b.y : b.y - sign * to.height / 2
  const start = 'M' + x1 + ' ' + y1
  if (type === 'straight') return start + ' L' + x2 + ' ' + y2
  if (horizontal) {
    const mid = (x1 + x2) / 2
    return type === 'elbow' ? start + ' H' + mid + ' V' + y2 + ' H' + x2 : start + ' C' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2
  }
  const mid = (y1 + y2) / 2
  return type === 'elbow' ? start + ' V' + mid + ' H' + x2 + ' V' + y2 : start + ' C' + x1 + ' ' + mid + ' ' + x2 + ' ' + mid + ' ' + x2 + ' ' + y2
}

