'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Share2, Download, Loader2 } from 'lucide-react'
import { getDecisions, getDashboardStats, formatMoney } from '@/lib/decisions'
import type { Decision, DashboardStats } from '@/lib/types'

async function generateSummaryCard(
  stats: DashboardStats,
  decisions: Decision[],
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

  // Subtle grid pattern
  ctx.strokeStyle = '#1a1a1a'
  ctx.lineWidth = 1
  for (let x = 0; x < W; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke()
  }
  for (let y = 0; y < H; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
  }

  const centerY = format === 'square' ? 220 : 340

  // Headline
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 72px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('I just moved smarter.', W / 2, centerY)

  // Divider
  ctx.strokeStyle = '#2a2a2a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(80, centerY + 40)
  ctx.lineTo(W - 80, centerY + 40)
  ctx.stroke()

  // Stats rows
  const rows = [
    { emoji: '🗑️', label: `${stats.trashCount} items trashed`, value: `${formatMoney(stats.moneySaved)} saved`, color: '#ef4444' },
    { emoji: '💰', label: `${stats.sellCount} items to sell`, value: `${formatMoney(stats.moneyRecoverable)} recoverable`, color: '#f59e0b' },
    { emoji: '💛', label: `${stats.donateCount} items donated`, value: `${stats.cfSaved.toFixed(1)} cf cleared`, color: '#3b82f6' },
    { emoji: '✅', label: `${stats.keepCount} items kept`, value: `${stats.totalItems} total evaluated`, color: '#22c55e' },
  ]

  const rowStartY = centerY + 100
  const rowH = format === 'square' ? 130 : 160

  rows.forEach((row, i) => {
    const y = rowStartY + i * rowH
    ctx.font = `54px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(row.emoji, 80, y + 54)

    ctx.fillStyle = '#cccccc'
    ctx.font = `40px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`
    ctx.fillText(row.label, 160, y + 52)

    ctx.fillStyle = row.color
    ctx.font = `bold 40px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`
    ctx.textAlign = 'right'
    ctx.fillText(row.value, W - 80, y + 52)
  })

  // Thumbnail strip (last 4 items with photos)
  const itemsWithPhotos = decisions.filter(d => d.photoDataUrl).slice(0, 4)
  if (itemsWithPhotos.length > 0) {
    const thumbY = rowStartY + rows.length * rowH + (format === 'square' ? 60 : 100)
    const thumbSize = format === 'square' ? 180 : 220
    const thumbGap = 20
    const totalThumbW = itemsWithPhotos.length * thumbSize + (itemsWithPhotos.length - 1) * thumbGap
    const thumbStartX = (W - totalThumbW) / 2

    await Promise.all(itemsWithPhotos.map(async (d, i) => {
      return new Promise<void>(resolve => {
        const img = new Image()
        img.onload = () => {
          const x = thumbStartX + i * (thumbSize + thumbGap)
          ctx.save()
          ctx.beginPath()
          ctx.roundRect(x, thumbY, thumbSize, thumbSize, 16)
          ctx.clip()
          ctx.drawImage(img, x, thumbY, thumbSize, thumbSize)
          ctx.restore()
          resolve()
        }
        img.onerror = () => resolve()
        img.src = d.photoDataUrl
      })
    }))
  }

  // Watermark
  ctx.fillStyle = '#444444'
  ctx.font = '32px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('Should I Even Take This?', W / 2, H - 52)

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))), 'image/jpeg', 0.92)
  )
}

async function shareSummary(
  stats: DashboardStats,
  decisions: Decision[],
  format: 'square' | 'portrait'
) {
  const blob = await generateSummaryCard(stats, decisions, format)
  const file = new File([blob], 'move-summary.jpg', { type: 'image/jpeg' })

  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'My Move Summary' })
  } else {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
  }
}

export default function SummaryPage() {
  const router = useRouter()
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [sharing, setSharing] = useState<'square' | 'portrait' | null>(null)

  useEffect(() => {
    setDecisions(getDecisions())
  }, [])

  const stats = getDashboardStats(decisions)

  async function handleShare(format: 'square' | 'portrait') {
    setSharing(format)
    try {
      await shareSummary(stats, decisions, format)
    } catch (e) {
      console.error(e)
    } finally {
      setSharing(null)
    }
  }

  return (
    <main className="min-h-screen flex flex-col safe-top safe-bottom max-w-lg mx-auto px-5">
      <header className="flex items-center gap-2 pt-5 pb-6">
        <button onClick={() => router.back()} className="p-2 -ml-2 text-muted">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold">Move Summary</h1>
      </header>

      {/* Summary card preview */}
      <div className="rounded-2xl bg-surface-2 border border-border p-6 mb-6">
        <h2 className="text-xl font-bold mb-4 text-center">I just moved smarter.</h2>

        <div className="flex flex-col gap-3">
          {[
            { emoji: '🗑️', count: stats.trashCount, label: 'trashed', value: `${formatMoney(stats.moneySaved)} saved`, color: '#ef4444' },
            { emoji: '💰', count: stats.sellCount, label: 'to sell', value: `${formatMoney(stats.moneyRecoverable)} recoverable`, color: '#f59e0b' },
            { emoji: '💛', count: stats.donateCount, label: 'donated', value: `${stats.cfSaved.toFixed(1)} cf cleared`, color: '#3b82f6' },
            { emoji: '✅', count: stats.keepCount, label: 'kept', value: `${stats.totalItems} total`, color: '#22c55e' },
          ].map(row => (
            <div key={row.label} className="flex items-center justify-between">
              <span className="text-sm">
                {row.emoji} <span className="font-bold">{row.count} items</span>{' '}
                <span className="text-muted">{row.label}</span>
              </span>
              <span className="text-sm font-bold" style={{ color: row.color }}>{row.value}</span>
            </div>
          ))}
        </div>

        {/* Photo strip */}
        {decisions.slice(0, 4).length > 0 && (
          <div className="flex gap-2 mt-5">
            {decisions.slice(0, 4).map(d => (
              <div key={d.id} className="flex-1 aspect-square rounded-lg overflow-hidden bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.photoDataUrl} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Share buttons */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted text-center mb-1">Share your summary card:</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleShare('square')}
            disabled={!!sharing}
            className="flex items-center justify-center gap-2 py-4 rounded-xl bg-surface-2 border border-border text-sm font-medium disabled:opacity-40"
          >
            {sharing === 'square' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
            Square (feed)
          </button>
          <button
            onClick={() => handleShare('portrait')}
            disabled={!!sharing}
            className="flex items-center justify-center gap-2 py-4 rounded-xl bg-surface-2 border border-border text-sm font-medium disabled:opacity-40"
          >
            {sharing === 'portrait' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Portrait (story)
          </button>
        </div>

        <button
          onClick={() => router.push('/capture')}
          className="w-full py-4 rounded-xl bg-white text-black font-bold text-sm mt-2"
        >
          Keep evaluating items
        </button>
      </div>
    </main>
  )
}
