import { fitScale } from './geometry'

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg']
export const MAX_FILE_SIZE = 10 * 1024 * 1024

/** Fabric の WebGL フィルターが扱えるテクスチャの上限（4096px）を超えないようにする */
const MAX_SOURCE_EDGE = 4096

export class ImageFileError extends Error {
  override name = 'ImageFileError'
}

export function validateImageFile(file: Pick<File, 'type' | 'size'>): void {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new ImageFileError('Choose a PNG or JPEG image.')
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new ImageFileError('Choose an image smaller than 10 MB.')
  }
}

export async function loadImageFile(file: File): Promise<HTMLCanvasElement> {
  validateImageFile(file)

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch (cause) {
    throw new ImageFileError('This image could not be read. Try another file.', { cause })
  }

  try {
    const scale = Math.min(1, fitScale(bitmap, { max: MAX_SOURCE_EDGE }))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new ImageFileError('Canvas is not supported in this browser.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    bitmap.close()
  }
}

export function baseName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '') || filename
}
