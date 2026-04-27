import type { Decision, Verdict } from '@/lib/types'

const VERDICT_COLORS: Record<Verdict, string> = {
  KEEP: '#22c55e',
  SELL: '#f59e0b',
  DONATE: '#3b82f6',
  TRASH: '#ef4444',
  UNCLEAR: '#6b7280',
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ')
  let line = ''
  let currentY = y

  for (const word of words) {
    const testLine = line + (line ? ' ' : '') + word
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY)
      line = word
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  if (line) ctx.fillText(line, x, currentY)
  return currentY + lineHeight
}

export async function generateShareCard(
  decision: Decision,
  format: 'square' | 'portrait'
): Promise<Blob> {
  const W = 1080
  const H = format === 'square' ? 1080 : 1920

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Background
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, W, H)

  // Load & draw photo (cover-fit)
  const photoH = format === 'square' ? 500 : 750
  try {
    const img = await loadImage(decision.photoDataUrl)
    const imgAspect = img.width / img.height
    const targetAspect = W / photoH
    let sx = 0, sy = 0, sw = img.width, sh = img.height

    if (imgAspect > targetAspect) {
      sw = img.height * targetAspect
      sx = (img.width - sw) / 2
    } else {
      sh = img.width / targetAspect
      sy = (img.height - sh) / 2
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, photoH)
  } catch {
    ctx.fillStyle = '#1e1e1e'
    ctx.fillRect(0, 0, W, photoH)
  }

  // Gradient overlay on photo
  const grad = ctx.createLinearGradient(0, photoH * 0.4, 0, photoH)
  grad.addColorStop(0, 'rgba(10,10,10,0)')
  grad.addColorStop(1, 'rgba(10,10,10,1)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, photoH)

  // Verdict badge
  const badgeColor = VERDICT_COLORS[decision.userVerdict] ?? '#6b7280'
  const badgeW = 440
  const badgeH = 116
  const badgeX = (W - badgeW) / 2
  const badgeY = photoH + 56

  ctx.fillStyle = badgeColor
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 22)
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 64px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(decision.userVerdict, W / 2, badgeY + badgeH / 2)

  // Item name
  ctx.fillStyle = '#888888'
  ctx.font = '34px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const itemNameY = badgeY + badgeH + 58
  ctx.fillText(
    decision.itemName.length > 48 ? decision.itemName.slice(0, 46) + '…' : decision.itemName,
    W / 2, itemNameY
  )

  // Reasoning (word-wrapped)
  ctx.fillStyle = '#eeeeee'
  ctx.font = `${format === 'square' ? 40 : 46}px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const reasoningY = itemNameY + 64
  const reasoningEndY = wrapText(ctx, `"${decision.reasoning}"`, W / 2, reasoningY, W - 120, 58)

  // Stat chips
  const statsY = format === 'square' ? Math.max(reasoningEndY + 48, 860) : Math.max(reasoningEndY + 48, 1380)
  const chipW = 290
  const chipH = 110
  const chipGap = 30
  const totalChipsW = chipW * 3 + chipGap * 2
  const chipStartX = (W - totalChipsW) / 2

  const chips = [
    { label: 'Move Cost', value: `$${Math.round(decision.moveCostUsd)}`, color: '#ef4444' },
    { label: 'Resale Value', value: `$${Math.round(decision.resaleValueUsd)}`, color: '#f59e0b' },
    { label: 'Buy New', value: `$${Math.round(decision.replacementCostUsd)}`, color: '#22c55e' },
  ]

  chips.forEach((chip, i) => {
    const cx = chipStartX + i * (chipW + chipGap)
    ctx.fillStyle = '#1a1a1a'
    roundRect(ctx, cx, statsY, chipW, chipH, 16)
    ctx.fill()

    ctx.fillStyle = chip.color
    ctx.font = 'bold 40px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(chip.value, cx + chipW / 2, statsY + 56)

    ctx.fillStyle = '#666666'
    ctx.font = '26px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
    ctx.fillText(chip.label, cx + chipW / 2, statsY + 90)
  })

  // Watermark
  ctx.fillStyle = '#444444'
  ctx.font = '30px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('Should I Even Take This?', W / 2, H - 48)

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))), 'image/jpeg', 0.92)
  )
}

export async function shareCard(
  decision: Decision,
  format: 'square' | 'portrait'
): Promise<void> {
  const blob = await generateShareCard(decision, format)
  const file = new File([blob], `verdict-${decision.userVerdict.toLowerCase()}.jpg`, { type: 'image/jpeg' })

  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: `${decision.userVerdict}: ${decision.itemName}`,
      text: decision.reasoning,
    })
  } else {
    // Fallback: download
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
  }
}
