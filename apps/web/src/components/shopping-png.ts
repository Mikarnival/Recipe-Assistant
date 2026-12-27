const width = 720
const margin = 44
const headerHeight = 154
// Keep each canvas comfortably within mobile canvas limits.
const contentHeight = 1600 - headerHeight - margin
const fontFamily = 'system-ui, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const styles = {
  name: { font: `650 34px ${fontFamily}`, height: 45, color: '#172f2a' },
  detail: { font: `27px ${fontFamily}`, height: 37, color: '#52635c' },
}

type ExportRow = { name: string; detail: string }
type Line = { text: string; style: keyof typeof styles; gap: number }

function wrap(text: string, context: CanvasRenderingContext2D, graphemes: Intl.Segmenter) {
  const lines: string[] = []
  let line = ''
  const fits = (value: string) => context.measureText(value).width <= width - 2 * margin
  for (const word of text.trim().split(/\s+/u)) {
    const next = line ? `${line} ${word}` : word
    if (fits(next)) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const { segment } of graphemes.segment(word)) {
      if (line && !fits(line + segment)) {
        lines.push(line)
        line = ''
      }
      line += segment
    }
  }
  if (line) lines.push(line)
  return lines
}

function paginate(context: CanvasRenderingContext2D, rows: ExportRow[], language: string) {
  const graphemes = new Intl.Segmenter(language, { granularity: 'grapheme' })
  const lineHeight = (line: Line) => styles[line.style].height + line.gap
  const pages: { lines: Line[]; height: number }[] = []
  let page = { lines: [] as Line[], height: 0 }

  function nextPage() {
    pages.push(page)
    page = { lines: [], height: 0 }
  }

  for (const row of rows) {
    context.font = styles.name.font
    const names = wrap(row.name, context, graphemes)
    context.font = styles.detail.font
    const details = wrap(row.detail, context, graphemes)
    const lines: Line[] = [
      ...names.map((text, index): Line => ({ text, style: 'name', gap: index === 0 ? 14 : 0 })),
      ...details.map((text): Line => ({ text, style: 'detail', gap: 0 })),
    ]
    const rowHeight = lines.reduce((total, line) => total + lineHeight(line), 0)
    if (page.height && rowHeight <= contentHeight && page.height + rowHeight > contentHeight) nextPage()
    for (const line of lines) {
      if (page.height + lineHeight(line) > contentHeight) nextPage()
      page.lines.push(line)
      page.height += lineHeight(line)
    }
  }
  nextPage()
  return pages
}

export async function exportShoppingPng({ title, heading, day, language, rows, signal }: {
  title: string; heading: string; day: string; language: string; rows: ExportRow[]; signal: AbortSignal
}) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable')

  const pages = paginate(context, rows, language)
  const files: File[] = []
  try {
    for (const [index, page] of pages.entries()) {
      signal.throwIfAborted()
      canvas.height = headerHeight + page.height + margin
      context.fillStyle = '#fffefa'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.textBaseline = 'top'
      context.fillStyle = '#16483d'
      context.font = `650 44px ${fontFamily}`
      context.fillText(title, margin, 36)
      context.font = styles.detail.font
      context.fillStyle = styles.detail.color
      context.fillText(`${day} · ${heading}`, margin, 96)
      if (pages.length > 1) {
        context.textAlign = 'right'
        context.fillText(`${index + 1} / ${pages.length}`, width - margin, 96)
        context.textAlign = 'left'
      }
      context.fillStyle = '#dedfd3'
      context.fillRect(margin, 143, width - 2 * margin, 2)

      let y = headerHeight
      for (const line of page.lines) {
        const style = styles[line.style]
        y += line.gap
        context.font = style.font
        context.fillStyle = style.color
        context.fillText(line.text, margin, y)
        y += style.height
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result)
          else reject(new Error('PNG encoding failed'))
        }, 'image/png')
      })
      const suffix = pages.length > 1 ? `-${index + 1}-of-${pages.length}` : ''
      files.push(new File([blob], `shopping-list-${day}${suffix}.png`, { type: 'image/png' }))
    }
    return files
  } finally {
    canvas.width = canvas.height = 0
  }
}
