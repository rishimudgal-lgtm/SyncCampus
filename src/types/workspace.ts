export type StudioTheme = 'dark' | 'light'
export type WorkspaceMode = 'canvas' | 'split' | 'document'
export type ToolId = 'select' | 'hand' | 'comment' | 'text' | 'shape' | 'connector' | 'sticky' | 'frame'
export type ModalId = 'share' | 'shortcuts' | 'palette' | null

export type ShapeType = 'rectangle' | 'rounded' | 'ellipse' | 'diamond' | 'hexagon' | 'pill'
export type LineStyle = 'solid' | 'dashed' | 'dotted'
export type ConnectorType = 'straight' | 'elbow' | 'curved'

export type CanvasItem = {
  id: string
  title: string
  kind: 'board' | 'sticky' | 'prototype' | 'shape' | 'text' | 'frame'
  x: number
  y: number
  width: number
  height: number
  description: string
  color: 'violet' | 'blue' | 'amber' | 'mint' | 'neutral'
  opacity?: number
  shape?: ShapeType
  fillColor?: string
  strokeColor?: string
  strokeWidth?: number
  lineStyle?: LineStyle
  sourceBlockId?: string
}

export type CanvasConnection = { id: string; from: string; to: string; type?: ConnectorType; color?: string; width?: number; lineStyle?: LineStyle; arrow?: boolean }

export type DocumentBlock = {
  id: string
  type: 'title' | 'paragraph' | 'heading' | 'callout' | 'checklist' | 'code' | 'table' | 'canvas'
  text: string
  canvasItemId?: string
}

export type WorkspaceComment = { id: string; targetId: string; text: string; createdAt: string }

export type WorkspaceSnapshot = {
  title: string
  canvasItems: CanvasItem[]
  documentBlocks: DocumentBlock[]
  connections: CanvasConnection[]
  comments?: WorkspaceComment[]
}

