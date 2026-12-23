/**
 * Ekspor Rekap Jadwal: PDF (Gantt + tabel) dan Excel .xlsx (Gantt + tabel).
 * Berjalan di browser; pustaka berat dimuat hanya saat tombol unduh ditekan.
 */
import type { ScheduleItem } from './types'
import { formatShortDate, spanOf } from '@/lib/time'
import {
  dayCount,
  formatDuration,
  isActive,
  isMultiDay,
  lastDate,
  segmentsByDay,
  toMinutes,
} from './timeline'
import { dateKey, statusLabel } from './utils'

export type RekapData = {
  /** Bulan YYYY-MM */
  month: string
  /** Nama kalender, atau "Semua kalender" */
  calendar: string
  /** Jadwal yang ditampilkan (sudah difilter kalender) */
  items: ScheduleItem[]
  /** id jadwal yang bentrok */
  conflictIds: Set<string>
}

type Rgb = [number, number, number]

const STATUS_COLOR: Record<string, { hex: string; rgb: Rgb; soft: Rgb; softHex: string }> = {
  pending: { hex: '1E3A8A', rgb: [30, 58, 138], soft: [254, 243, 199], softHex: 'FEF3C7' },
  confirmed: { hex: '059669', rgb: [5, 150, 105], soft: [209, 250, 229], softHex: 'D1FAE5' },
  cancelled: { hex: '94A3B8', rgb: [148, 163, 184], soft: [254, 226, 226], softHex: 'FEE2E2' },
}
const colorOf = (item: ScheduleItem) => STATUS_COLOR[item.status || 'pending'] ?? STATUS_COLOR.pending

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
export const monthTitle = (month: string) => {
  const [year, mon] = month.split('-').map(Number)
  return `${MONTHS[(mon || 1) - 1]} ${year}`
}

const longDate = (key: string) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${key}T12:00:00Z`))

const shortDateYear = (key: string) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${key}T12:00:00Z`))

const stamp = () =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date()) + ' WIB'

const monthRange = (month: string) => {
  const [year, mon] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

/** Satu baris tabel jadwal (satu jadwal utuh, bukan potongan per hari). */
function tableRows(data: RekapData) {
  const sorted = [...data.items].sort(
    (a, b) => spanOf(a).start - spanOf(b).start || a.title.localeCompare(b.title),
  )
  return sorted.map((item, index) => {
    const span = spanOf(item)
    return {
      item,
      cells: {
        no: index + 1,
        startDate: shortDateYear(dateKey(item.date)),
        startTime: item.startTime,
        endDate: shortDateYear(lastDate(item)),
        endTime: item.endTime,
        duration: formatDuration(span.end - span.start) + (isMultiDay(item) ? ` (${dayCount(item)} hari)` : ''),
        title: item.title,
        location: item.location || '-',
        calendar: item.leaderName,
        status: statusLabel[item.status || 'pending'] || item.status || '-',
        createdBy: item.createdBy || '-',
        conflict: data.conflictIds.has(String(item.id)) && isActive(item) ? 'Bentrok' : '-',
      },
    }
  })
}

function stats(data: RekapData) {
  const count = (status: string) =>
    data.items.filter((item) => (item.status || 'pending') === status).length
  return {
    total: data.items.length,
    confirmed: count('confirmed'),
    pending: count('pending'),
    cancelled: count('cancelled'),
    conflicts: data.items.filter((item) => data.conflictIds.has(String(item.id)) && isActive(item))
      .length,
  }
}

/** Rentang jam sumbu Gantt (default 07–17, melebar mengikuti kegiatan). */
function hourRange(days: Map<string, ScheduleItem[]>) {
  let min = 7
  let max = 17
  for (const list of days.values()) {
    for (const item of list) {
      min = Math.min(min, Math.floor(toMinutes(item.startTime) / 60))
      max = Math.max(max, Math.ceil(toMinutes(item.endTime) / 60))
    }
  }
  return { min: Math.max(0, min), max: Math.min(24, max) }
}

/** Susun kegiatan tumpang-tindih ke jalur (lane) berbeda. */
function assignLanes(list: ScheduleItem[]) {
  const ordered = [...list].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
  const ends: number[] = []
  const placed = ordered.map((item) => {
    const start = toMinutes(item.startTime)
    let lane = ends.findIndex((end) => end <= start)
    if (lane === -1) lane = ends.length
    ends[lane] = toMinutes(item.endTime)
    return { item, lane }
  })
  return { placed, lanes: Math.max(1, ends.length) }
}

const segmentLabel = (item: ScheduleItem) =>
  `${item.continuesFrom ? '‹ ' : `${item.startTime} `}${item.title}${item.continuesTo ? ' ›' : ''}`

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

export async function buildPdf(data: RekapData): Promise<ArrayBuffer> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 12
  const navy: Rgb = [30, 58, 138]
  const slate: Rgb = [100, 116, 139]
  const range = monthRange(data.month)
  const days = segmentsByDay(data.items, range.from, range.to)
  const summary = stats(data)

  /* --- Judul --- */
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(...navy)
  doc.text('Rekap Jadwal AgendaIn', M, 16)
  doc.setFontSize(11)
  doc.setTextColor(30, 41, 59)
  doc.text(`${monthTitle(data.month)}  ·  ${data.calendar}`, M, 23)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...slate)
  doc.text(`Dibuat ${stamp()}`, W - M, 16, { align: 'right' })

  /* --- Kartu statistik --- */
  const boxes: Array<[string, number, Rgb]> = [
    ['Total Kegiatan', summary.total, [15, 23, 42]],
    ['Hadir', summary.confirmed, [5, 150, 105]],
    ['Menunggu', summary.pending, [217, 119, 6]],
    ['Dibatalkan', summary.cancelled, [220, 38, 38]],
    ['Bentrok', summary.conflicts, [220, 38, 38]],
  ]
  const boxW = (W - M * 2 - 4 * 4) / 5
  boxes.forEach(([label, value, color], index) => {
    const x = M + index * (boxW + 4)
    doc.setDrawColor(226, 232, 240)
    doc.setFillColor(248, 250, 252)
    doc.roundedRect(x, 28, boxW, 15, 2, 2, 'FD')
    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...slate)
    doc.text(label.toUpperCase(), x + 3, 33)
    doc.setFontSize(14)
    doc.setTextColor(...color)
    doc.text(String(value), x + 3, 40)
  })

  /* --- Diagram Gantt --- */
  const LABEL_W = 36
  const chartX = M + LABEL_W
  const chartW = W - M - chartX
  const { min, max } = hourRange(days)
  const total = Math.max(1, (max - min) * 60)
  const xAt = (minutes: number) => chartX + ((minutes - min * 60) / total) * chartW
  const LANE_H = 6.5
  const BOTTOM = H - 16

  let y = 52
  const sectionTitle = (text: string, at: number) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...navy)
    doc.text(text, M, at)
  }
  const drawAxis = (at: number) => {
    doc.setFillColor(241, 245, 249)
    doc.rect(M, at, W - M * 2, 6, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...slate)
    doc.text('Tanggal', M + 2, at + 4)
    for (let hour = min; hour <= max; hour += 1) {
      doc.text(String(hour).padStart(2, '0'), xAt(hour * 60), at + 4, { align: 'center' })
    }
    return at + 6
  }
  const legend = (at: number) => {
    let x = M
    const entries: Array<[string, Rgb, boolean?]> = [
      ['Menunggu konfirmasi', STATUS_COLOR.pending.rgb],
      ['Hadir', STATUS_COLOR.confirmed.rgb],
      ['Dibatalkan', STATUS_COLOR.cancelled.rgb],
      ['Bentrok (garis merah)', [220, 38, 38], true],
      ['Jam kosong', [167, 243, 208], true],
    ]
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    for (const [label, color, outline] of entries) {
      if (outline) {
        doc.setDrawColor(...color)
        doc.setLineWidth(0.5)
        doc.rect(x, at - 2.6, 5, 3, 'S')
        doc.setLineWidth(0.2)
      } else {
        doc.setFillColor(...color)
        doc.roundedRect(x, at - 2.6, 5, 3, 0.6, 0.6, 'F')
      }
      doc.setTextColor(...slate)
      doc.text(label, x + 7, at)
      x += 7 + doc.getTextWidth(label) + 6
    }
  }

  sectionTitle('Diagram Gantt', y)
  legend(y + 5.5)
  y += 9
  y = drawAxis(y)

  if (days.size === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...slate)
    doc.text('Tidak ada kegiatan pada bulan ini.', M + 2, y + 8)
    y += 12
  }

  for (const [key, list] of days) {
    const { placed, lanes } = assignLanes(list)
    const rowH = lanes * LANE_H + 3
    if (y + rowH > BOTTOM) {
      doc.addPage()
      y = 14
      y = drawAxis(y)
    }
    // garis & label baris
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.2)
    doc.line(M, y + rowH, W - M, y + rowH)
    for (let hour = min; hour <= max; hour += 1) {
      doc.setDrawColor(241, 245, 249)
      doc.line(xAt(hour * 60), y, xAt(hour * 60), y + rowH)
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(30, 41, 59)
    doc.text(formatShortDate(key), M + 2, y + 5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...slate)
    doc.text(`${list.length} kegiatan`, M + 2, y + 9)

    // jam kosong di antara kegiatan
    const merged: Array<[number, number]> = []
    for (const [s, e] of list
      .filter(isActive)
      .map((i) => [toMinutes(i.startTime), toMinutes(i.endTime)] as [number, number])
      .sort((a, b) => a[0] - b[0])) {
      const last = merged[merged.length - 1]
      if (last && s <= last[1]) last[1] = Math.max(last[1], e)
      else merged.push([s, e])
    }
    for (let i = 1; i < merged.length; i += 1) {
      const gap = merged[i][0] - merged[i - 1][1]
      if (gap >= 30) {
        doc.setFillColor(236, 253, 245)
        doc.setDrawColor(167, 243, 208)
        doc.setLineDashPattern([0.8, 0.8], 0)
        doc.rect(xAt(merged[i - 1][1]), y + 1, xAt(merged[i][0]) - xAt(merged[i - 1][1]), rowH - 2, 'FD')
        doc.setLineDashPattern([], 0)
      }
    }

    for (const { item, lane } of placed) {
      const x1 = xAt(toMinutes(item.startTime))
      const x2 = xAt(toMinutes(item.endTime))
      const w = Math.max(x2 - x1, 3)
      const top = y + 1.5 + lane * LANE_H
      const color = colorOf(item)
      doc.setFillColor(...color.rgb)
      doc.roundedRect(x1, top, w, LANE_H - 1, 1, 1, 'F')
      if (data.conflictIds.has(String(item.id)) && isActive(item)) {
        doc.setDrawColor(220, 38, 38)
        doc.setLineWidth(0.6)
        doc.roundedRect(x1, top, w, LANE_H - 1, 1, 1, 'S')
        doc.setLineWidth(0.2)
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.5)
      doc.setTextColor(255, 255, 255)
      let label = segmentLabel(item)
      const room = w - 2
      while (label.length > 1 && doc.getTextWidth(label) > room) label = label.slice(0, -2)
      if (label.length > 1 && room > 4) {
        doc.text(label.length < segmentLabel(item).length ? `${label.trimEnd()}…` : label, x1 + 1, top + 3.9)
      }
    }
    y += rowH
  }

  /* --- Tabel jadwal --- */
  doc.addPage()
  sectionTitle('Jadwal Terjadwal', 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...slate)
  doc.text(
    `${monthTitle(data.month)} · ${data.calendar} · diurutkan berdasarkan waktu mulai`,
    M,
    21,
  )
  const rows = tableRows(data)
  autoTable(doc, {
    startY: 25,
    margin: { left: M, right: M, bottom: 14 },
    head: [
      [
        'No',
        'Tgl Mulai',
        'Mulai',
        'Tgl Selesai',
        'Selesai',
        'Durasi',
        'Kegiatan',
        'Lokasi',
        'Kalender',
        'Status',
        'Bentrok',
      ],
    ],
    body: rows.map(({ cells: c }) => [
      c.no,
      c.startDate,
      c.startTime,
      c.endDate,
      c.endTime,
      c.duration,
      c.title,
      c.location,
      c.calendar,
      c.status,
      c.conflict,
    ]),
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.8, lineColor: [226, 232, 240], lineWidth: 0.15, valign: 'middle' },
    headStyles: { fillColor: navy, textColor: 255, fontStyle: 'bold', halign: 'left' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 27 },
      2: { cellWidth: 14, halign: 'center' },
      3: { cellWidth: 27 },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 22 },
      6: { cellWidth: 'auto' },
      7: { cellWidth: 30 },
      8: { cellWidth: 28 },
      9: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      10: { cellWidth: 16, halign: 'center' },
    },
    didParseCell: (hook) => {
      if (hook.section !== 'body') return
      const source = rows[hook.row.index]?.item
      if (!source) return
      if (hook.column.index === 9) {
        const color = colorOf(source)
        hook.cell.styles.fillColor = color.soft
        hook.cell.styles.textColor = source.status === 'cancelled' ? [185, 28, 28] : source.status === 'confirmed' ? [4, 120, 87] : [180, 83, 9]
      }
      if (hook.column.index === 10 && hook.cell.raw === 'Bentrok') {
        hook.cell.styles.textColor = [220, 38, 38]
        hook.cell.styles.fontStyle = 'bold'
      }
    },
  })
  if (rows.length === 0) {
    doc.setFontSize(9)
    doc.text('Tidak ada kegiatan pada bulan ini.', M + 2, 36)
  }

  /* --- Footer --- */
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...slate)
    doc.setDrawColor(226, 232, 240)
    doc.line(M, H - 10, W - M, H - 10)
    doc.text('AgendaIn · Rekap Jadwal', M, H - 6)
    doc.text(`Halaman ${page} / ${pages}`, W - M, H - 6, { align: 'right' })
  }
  return doc.output('arraybuffer')
}

/* ------------------------------------------------------------------ */
/* Excel (.xlsx)                                                       */
/* ------------------------------------------------------------------ */

export async function buildXlsx(data: RekapData): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'AgendaIn'
  workbook.created = new Date()
  const range = monthRange(data.month)
  const days = segmentsByDay(data.items, range.from, range.to)
  const summary = stats(data)
  const thin = { style: 'thin' as const, color: { argb: 'FFE2E8F0' } }
  const box = { top: thin, left: thin, bottom: thin, right: thin }
  const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })

  /* --- Sheet 1: Ringkasan --- */
  const info = workbook.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] })
  info.columns = [{ width: 24 }, { width: 40 }]
  info.mergeCells('A1:B1')
  info.getCell('A1').value = 'Rekap Jadwal AgendaIn'
  info.getCell('A1').font = { size: 18, bold: true, color: { argb: 'FF1E3A8A' } }
  info.getRow(1).height = 28
  const meta: Array<[string, string | number]> = [
    ['Bulan', monthTitle(data.month)],
    ['Kalender', data.calendar],
    ['Dibuat', stamp()],
    ['', ''],
    ['Total Kegiatan', summary.total],
    ['Hadir', summary.confirmed],
    ['Menunggu', summary.pending],
    ['Dibatalkan', summary.cancelled],
    ['Kegiatan bentrok', summary.conflicts],
  ]
  meta.forEach(([label, value], index) => {
    const row = info.getRow(3 + index)
    row.getCell(1).value = label
    row.getCell(2).value = value
    if (label) {
      row.getCell(1).font = { bold: true, color: { argb: 'FF475569' } }
      row.getCell(2).alignment = { horizontal: 'left' }
      row.getCell(1).border = box
      row.getCell(2).border = box
    }
  })
  info.getCell('B8').font = { bold: true, color: { argb: 'FF059669' } }
  info.getCell('B9').font = { bold: true, color: { argb: 'FFB45309' } }
  info.getCell('B10').font = { bold: true, color: { argb: 'FFDC2626' } }
  info.getCell('B11').font = { bold: true, color: { argb: 'FFDC2626' } }
  info.getCell('A13').value = 'Keterangan warna Gantt'
  info.getCell('A13').font = { bold: true }
  ;[
    ['Menunggu konfirmasi', STATUS_COLOR.pending.hex],
    ['Hadir', STATUS_COLOR.confirmed.hex],
    ['Dibatalkan', STATUS_COLOR.cancelled.hex],
  ].forEach(([label, hex], index) => {
    info.getCell(14 + index, 1).value = label
    info.getCell(14 + index, 2).fill = fill(hex)
  })
  info.getCell('A17').value = 'Bentrok'
  info.getCell('B17').value = 'Batang diberi garis tepi merah'
  info.getCell('B17').border = {
    top: { style: 'medium', color: { argb: 'FFDC2626' } },
    bottom: { style: 'medium', color: { argb: 'FFDC2626' } },
    left: { style: 'medium', color: { argb: 'FFDC2626' } },
    right: { style: 'medium', color: { argb: 'FFDC2626' } },
  }

  /* --- Sheet 2: Gantt --- */
  const gantt = workbook.addWorksheet('Gantt', {
    views: [{ state: 'frozen', xSplit: 4, ySplit: 2, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  const { min, max } = hourRange(days)
  const slots = (max - min) * 2 // kolom per 30 menit
  const FIXED = 4
  gantt.getColumn(1).width = 16
  gantt.getColumn(2).width = 34
  gantt.getColumn(3).width = 15
  gantt.getColumn(4).width = 12
  for (let i = 0; i < slots; i += 1) gantt.getColumn(FIXED + 1 + i).width = 3.4

  const hr1 = gantt.getRow(1)
  const hr2 = gantt.getRow(2)
  ;['Tanggal', 'Kegiatan', 'Waktu', 'Status'].forEach((label, index) => {
    gantt.mergeCells(1, index + 1, 2, index + 1)
    const cell = gantt.getCell(1, index + 1)
    cell.value = label
  })
  for (let hour = min; hour < max; hour += 1) {
    const col = FIXED + 1 + (hour - min) * 2
    gantt.mergeCells(1, col, 1, col + 1)
    gantt.getCell(1, col).value = `${String(hour).padStart(2, '0')}:00`
    gantt.getCell(2, col).value = '00'
    gantt.getCell(2, col + 1).value = '30'
  }
  for (const row of [hr1, hr2]) {
    row.height = 16
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill = fill('1E3A8A')
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 }
      cell.alignment = { horizontal: 'center', vertical: 'middle' }
      cell.border = box
    })
  }
  for (let c = FIXED + 1; c <= FIXED + slots; c += 1) gantt.getCell(2, c).font = { size: 7, color: { argb: 'FFCBD5E1' } }

  let rowIndex = 3
  for (const [key, list] of days) {
    const ordered = [...list].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
    ordered.forEach((item, index) => {
      const row = gantt.getRow(rowIndex)
      row.height = 18
      const color = colorOf(item)
      const isConflict = data.conflictIds.has(String(item.id)) && isActive(item)
      row.getCell(1).value = index === 0 ? shortDateYear(key) : ''
      row.getCell(2).value = `${item.continuesFrom ? '‹ ' : ''}${item.title}${item.continuesTo ? ' ›' : ''}`
      row.getCell(3).value = `${item.startTime}–${item.endTime === '24:00' ? '24:00' : item.endTime}`
      row.getCell(4).value = statusLabel[item.status || 'pending'] || ''
      for (let c = 1; c <= FIXED + slots; c += 1) {
        const cell = row.getCell(c)
        cell.border = {
          ...box,
          top: index === 0 ? { style: 'thin', color: { argb: 'FF94A3B8' } } : thin,
        }
        cell.font = { size: 9 }
        cell.alignment = { vertical: 'middle', wrapText: false }
      }
      row.getCell(1).font = { size: 9, bold: true }
      row.getCell(4).fill = fill(color.softHex)
      row.getCell(4).font = { size: 9, bold: true, color: { argb: `FF${color.hex}` } }
      // batang Gantt: kolom 30 menit yang tercakup
      const startSlot = Math.floor((toMinutes(item.startTime) - min * 60) / 30)
      const endSlot = Math.ceil((toMinutes(item.endTime) - min * 60) / 30)
      const red = { style: 'medium' as const, color: { argb: 'FFDC2626' } }
      for (let slot = Math.max(0, startSlot); slot < Math.min(slots, endSlot); slot += 1) {
        const cell = row.getCell(FIXED + 1 + slot)
        cell.fill = fill(color.hex)
        if (isConflict) {
          cell.border = {
            top: red,
            bottom: red,
            left: slot === Math.max(0, startSlot) ? red : undefined,
            right: slot === Math.min(slots, endSlot) - 1 ? red : undefined,
          }
        }
      }
      rowIndex += 1
    })
  }
  if (days.size === 0) {
    gantt.getCell(3, 1).value = 'Tidak ada kegiatan pada bulan ini.'
    gantt.getCell(3, 1).font = { italic: true, color: { argb: 'FF64748B' } }
  }

  /* --- Sheet 3: Jadwal (tabel) --- */
  const table = workbook.addWorksheet('Jadwal', {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  const cols: Array<[string, number]> = [
    ['No', 5],
    ['Tanggal Mulai', 20],
    ['Jam Mulai', 10],
    ['Tanggal Selesai', 20],
    ['Jam Selesai', 11],
    ['Durasi', 20],
    ['Kegiatan', 36],
    ['Lokasi', 28],
    ['Kalender', 22],
    ['Status', 14],
    ['Diinput oleh', 18],
    ['Bentrok', 10],
  ]
  table.columns = cols.map(([header, width]) => ({ header, width }))
  const head = table.getRow(1)
  head.height = 22
  head.eachCell((cell) => {
    cell.fill = fill('1E3A8A')
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.border = box
  })
  const rows = tableRows(data)
  rows.forEach(({ item, cells: c }, index) => {
    const row = table.addRow([
      c.no,
      c.startDate,
      c.startTime,
      c.endDate,
      c.endTime,
      c.duration,
      c.title,
      c.location,
      c.calendar,
      c.status,
      c.createdBy,
      c.conflict,
    ])
    row.height = 20
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.border = box
      cell.alignment = {
        vertical: 'middle',
        wrapText: true,
        horizontal: [1, 3, 5, 10, 12].includes(col) ? 'center' : 'left',
      }
      if (index % 2 === 1) cell.fill = fill('F8FAFC')
    })
    const color = colorOf(item)
    const statusCell = row.getCell(10)
    statusCell.fill = fill(color.softHex)
    statusCell.font = { bold: true, color: { argb: `FF${color.hex === '94A3B8' ? 'B91C1C' : color.hex}` } }
    if (c.conflict === 'Bentrok') row.getCell(12).font = { bold: true, color: { argb: 'FFDC2626' } }
  })
  table.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } }

  const buffer = await workbook.xlsx.writeBuffer()
  return buffer as ArrayBuffer
}
