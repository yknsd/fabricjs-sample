import { canvasToFile } from './canvas-file'

export function createBlankImage(): File {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 1200
  // すぐに読み出すため、GPU との往復を避ける
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is not supported')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvasToFile(canvas, 'drawing.png', 'image/png')
}
