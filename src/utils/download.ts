export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // 直後に破棄すると、ダウンロードが始まらないブラウザがある
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
