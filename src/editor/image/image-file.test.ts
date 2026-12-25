import { describe, expect, it } from 'vitest'

import { baseName, ImageFileError, MAX_FILE_SIZE, validateImageFile } from './image-file'

describe('validateImageFile', () => {
  it.each(['image/png', 'image/jpeg'])('accepts %s up to the size limit', (type) => {
    expect(() => {
      validateImageFile({ type, size: MAX_FILE_SIZE })
    }).not.toThrow()
  })

  it.each(['image/svg+xml', 'application/pdf', ''])('rejects the type "%s"', (type) => {
    expect(() => {
      validateImageFile({ type, size: 1 })
    }).toThrow(ImageFileError)
  })

  it('rejects a file over the size limit', () => {
    expect(() => {
      validateImageFile({ type: 'image/png', size: MAX_FILE_SIZE + 1 })
    }).toThrow(ImageFileError)
  })
})

describe('baseName', () => {
  it.each([
    ['photo.png', 'photo'],
    ['my.holiday.photo.jpg', 'my.holiday.photo'],
    ['photo', 'photo'],
    ['.png', '.png'],
  ])('turns %s into %s', (filename, expected) => {
    expect(baseName(filename)).toBe(expected)
  })
})
