import type { CanvasConnection, CanvasItem, StudioTheme } from '../types/workspace'
import { connectorPath, nodeColors } from './canvasStyle'
import { downloadText, fileName } from './markdown'

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)
export function canvasSvg(items: CanvasItem[], connections: CanvasConnection[], theme: StudioTheme, grid = false) {
  const left = Math.min(0, ...items.map(i => i.x)) - 24, top = Math.min(0, ...items.map(i => i.y)) - 24
  const width = Math.max(300, Math.max(0, ...items.map(i => i.x + i.width)) - left + 24)
  const height = Math.max(200, Math.max(0, ...items.map(i => i.y + i.height)) - top + 24)
  const lines = connections.map(c => {
    const a = items.find(i => i.id === c.from), b = items.find(i => i.id === c.to)
    if (!a || !b) return ''
    const color = c.color && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#64748b'
    const dash = c.lineStyle === 'dashed' ? '8 5' : c.lineStyle === 'dotted' ? '2 5' : ''
    return '<path d="' + connectorPath(a, b, c.type) + '" fill="none" stroke="' + color + '" stroke-width="' + (c.width ?? 2.5) + '" stroke-dasharray="' + dash + '"' + (c.arrow === false ? '' : ' marker-end="url(#arrow)"') + '/>'
  }).join('')
  const nodes = [...items].sort((a, b) => Number(b.kind === 'frame') - Number(a.kind === 'frame')).map(i => {
    const { fill, stroke, ink } = nodeColors(i, theme)
    const w = i.width, h = i.height, shape = i.shape ?? (i.kind === 'shape' ? 'rectangle' : 'rounded')
    const attrs = ' fill="' + (i.kind === 'frame' ? 'none' : fill) + '" stroke="' + stroke + '" stroke-width="' + (i.strokeWidth ?? 2) + '" stroke-dasharray="' + (i.lineStyle === 'dashed' ? '7 4' : i.lineStyle === 'dotted' ? '2 4' : '') + '"'
    const outline = shape === 'ellipse' || shape === 'pill'
      ? '<ellipse cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + w / 2 + '" ry="' + h / 2 + '"' + attrs + '/>'
      : shape === 'diamond' || shape === 'hexagon'
        ? '<polygon points="' + (shape === 'diamond' ? [w/2+',0',w+','+h/2,w/2+','+h,'0,'+h/2] : [w*.22+',0',w*.78+',0',w+','+h/2,w*.78+','+h,w*.22+','+h,'0,'+h/2]).join(' ') + '"' + attrs + '/>'
        : '<rect width="' + w + '" height="' + h + '" rx="' + (shape === 'rounded' ? 12 : 1) + '"' + attrs + '/>'
    const label = i.title.length > 36 ? i.title.slice(0, 35) + '…' : i.title
    return '<g transform="translate(' + i.x + ' ' + i.y + ')" opacity="' + (i.opacity ?? 1) + '">' + outline +
      '<text x="' + w / 2 + '" y="' + h / 2 + '" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif" font-size="15" font-weight="600" fill="' + ink + '">' + escape(label) + '</text></g>'
  }).join('')
  const background = grid ? '<defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#94a3b8"/></pattern></defs><rect x="' + left + '" y="' + top + '" width="' + width + '" height="' + height + '" fill="url(#dots)"/>' : ''
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="' + [left, top, width, height].join(' ') + '"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#64748b"/></marker></defs>' + background + lines + nodes + '</svg>'
}
export function exportSvg(title: string, items: CanvasItem[], connections: CanvasConnection[], theme: StudioTheme, grid = false) {
  downloadText(fileName(title) + '.svg', canvasSvg(items, connections, theme, grid), 'image/svg+xml')
}
export async function exportPng(title: string, items: CanvasItem[], connections: CanvasConnection[], theme: StudioTheme, grid = false) {
  const svg = canvasSvg(items, connections, theme, grid)
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(2, 8192 / image.width, 8192 / image.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(image.width * scale); canvas.height = Math.ceil(image.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas export is unavailable.')
    ctx.scale(scale, scale); ctx.drawImage(image, 0, 0)
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed.')), 'image/png'))
    const href = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = href; a.download = fileName(title) + '.png'; a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  } finally { URL.revokeObjectURL(url) }
}
