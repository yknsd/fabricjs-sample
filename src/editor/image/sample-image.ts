/** 手元に画像がなくても試せるように、サンプルの風景を描く */
export async function createSampleImage(): Promise<File> {
  const width = 1600
  const height = 1067
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported')

  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#6d8fc4')
  sky.addColorStop(0.45, '#f3b69b')
  sky.addColorStop(0.7, '#fbe3c0')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)

  context.fillStyle = '#fff4dc'
  context.beginPath()
  context.arc(1130, 430, 70, 0, Math.PI * 2)
  context.fill()

  const ridges = [
    { base: 610, amplitude: 90, color: '#b58fa0', phase: 0.4 },
    { base: 710, amplitude: 80, color: '#7f6f92', phase: 2.1 },
    { base: 820, amplitude: 70, color: '#4b5478', phase: 4 },
    { base: 940, amplitude: 50, color: '#252f4d', phase: 5.3 },
  ]
  for (const { base, amplitude, color, phase } of ridges) {
    context.fillStyle = color
    context.beginPath()
    context.moveTo(0, height)
    for (let x = 0; x <= width; x += 4) {
      const wave =
        Math.sin(x / 210 + phase) + Math.sin(x / 83 + phase * 2) / 3 + Math.sin(x / 31) / 12
      context.lineTo(x, base - amplitude * wave)
    }
    context.lineTo(width, height)
    context.fill()
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  })
  if (!blob) throw new Error('Failed to create the sample image')
  return new File([blob], 'sample.jpg', { type: blob.type })
}
