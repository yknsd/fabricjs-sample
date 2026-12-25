/**
 * toBlob は、ブラウザーの手が空くまで 1 秒以上待たされることがある。
 * 小さい画像だけを扱うため、その場で変換する
 */
export function canvasToFile(canvas: HTMLCanvasElement, name: string, type: string): File {
  const base64 = canvas.toDataURL(type, 0.92).split(',')[1] ?? ''
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
  return new File([bytes], name, { type })
}
