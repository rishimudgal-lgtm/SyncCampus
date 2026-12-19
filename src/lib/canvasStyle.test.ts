import { describe, expect, it } from 'vitest'
import { connectorPath, inkFor, isHex, nodeColors } from './canvasStyle'
import type { CanvasItem } from '../types/workspace'

const node: CanvasItem = { id: 'a', title: 'A', description: '', kind: 'shape', color: 'blue', x: 0, y: 0, width: 100, height: 60 }
describe('canvas styles', () => {
  it('uses custom colors and contrasting text in both themes', () => {
    expect(nodeColors({ ...node, fillColor: '#ffffff', strokeColor: '#dc2626' }, 'dark')).toEqual({
      fill: '#ffffff', stroke: '#dc2626', ink: '#000000',
    })
    expect(inkFor('#000000')).toBe('#ffffff')
    expect(isHex('red')).toBe(false)
  })
  it('routes connectors between facing edges', () => {
    const target = { ...node, x: 250, y: 100 }
    expect(connectorPath(node, target, 'straight')).toBe('M100 30 L250 130')
    expect(connectorPath(node, target, 'elbow')).toContain(' H')
    expect(connectorPath(node, target, 'curved')).toContain(' C')
  })
})

