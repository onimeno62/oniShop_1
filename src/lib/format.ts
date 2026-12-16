/**
 * Formatting helpers for Oniisho — Persian (Jalali) dates, money, digits.
 * Jalali conversion uses the well-known jalaali algorithm (div/mod based),
 * fully offline, no Intl dependence for calendar math.
 */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function toPersianDigits(v: string | number): string {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)])
}

/** Convert Persian/Arabic-Indic digits to latin digits. */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
}

/** Parse a user-typed number (accepts Persian digits, commas, spaces). */
export function parseNum(s: string | number): number {
  if (typeof s === 'number') return isFinite(s) ? s : 0
  const cleaned = normalizeDigits(s).replace(/[^\d.-]/g, '')
  const n = parseFloat(cleaned)
  return isNaN(n) ? 0 : n
}

/** Grouped number, e.g. 1,433,500 (or ۱٬۴۳۳٬۵۰۰ with persian digits). */
export function formatNum(n: number, persian = false): string {
  if (!isFinite(n)) n = 0
  const rounded = Math.round(n * 100) / 100
  const s = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(rounded)
  if (!persian) return s
  return toPersianDigits(s).replace(/,/g, '٬')
}

/** Money with currency word, e.g. "۲۵٬۰۰۰ تومان". */
export function formatMoney(n: number, persian = false, currency = 'تومان'): string {
  return `${formatNum(n, persian)} ${currency}`
}

/* ------------------------------------------------------------------ */
/* Jalali (Solar Hijri) calendar conversion — jalaali-js algorithm     */
/* ------------------------------------------------------------------ */

function div(a: number, b: number): number {
  return Math.trunc(a / b)
}
function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b
}

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394,
  2456, 3178,
]

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length
  const gy = jy + 621
  let leapJ = -14
  let jp = BREAKS[0]
  let jm = 0
  let jump = 0
  if (jy < jp || jy >= BREAKS[bl - 1]) throw new Error('Invalid Jalaali year ' + jy)
  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i]
    jump = jm - jp
    if (jy < jm) break
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }
  let n = jy - jp
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) leap = 4
  return { leap, gy, march }
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy)
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
}

function d2j(jdn: number): { jy: number; jm: number; jd: number } {
  const gy = d2g(jdn).gy
  let jy = gy - 621
  const r = jalCal(jy)
  const jdn1f = g2d(gy, 3, r.march)
  let k = jdn - jdn1f
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }
    }
    k -= 186
  } else {
    jy -= 1
    k += 179
    if (r.leap === 1) k += 1
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 }
}

export interface JalaliDate {
  jy: number
  jm: number
  jd: number
}

/** Convert a JS Date (local time) to Jalali date parts. */
export function toJalaali(date: Date): JalaliDate {
  return d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()))
}

/** Convert Jalali parts to Gregorian {gy, gm, gd}. */
export function jalaaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd))
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
]

export function jalaliMonthLength(jy: number, jm: number): number {
  const ny = jm === 12 ? jy + 1 : jy
  const nm = jm === 12 ? 1 : jm + 1
  const start = j2d(jy, jm, 1)
  return j2d(ny, nm, 1) - start
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** "۱۵ آذر ۱۴۰۴" */
export function formatDate(iso: string, persian = true): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  const { jy, jm, jd } = toJalaali(d)
  if (persian) return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`
  return `${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`
}

/** "۱۴۰۴/۰۹/۱۵" */
export function formatDateShort(iso: string, persian = true): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  const { jy, jm, jd } = toJalaali(d)
  const s = `${jy}/${pad2(jm)}/${pad2(jd)}`
  return persian ? toPersianDigits(s) : s
}

/** "۱۴۰۴/۰۹/۱۵ — ۱۴:۳۰" */
export function formatDateTime(iso: string, persian = true): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return `${formatDateShort(iso, persian)} — ${persian ? toPersianDigits(t) : t}`
}

/** "۱۴:۳۰" */
export function formatTime(iso: string, persian = true): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return persian ? toPersianDigits(t) : t
}

/* ------------------------------------------------------------------ */
/* Period helpers for reports                                          */
/* ------------------------------------------------------------------ */

export function todayJalali(): JalaliDate {
  return toJalaali(new Date())
}

export function lastJalaliMonth(jy: number, jm: number): { jy: number; jm: number } {
  return jm === 1 ? { jy: jy - 1, jm: 12 } : { jy, jm: jm - 1 }
}

/** Gregorian [start, end] (inclusive) of a Jalali month, in local time. */
export function jalaliMonthRange(jy: number, jm: number): { start: Date; end: Date } {
  const g1 = jalaaliToGregorian(jy, jm, 1)
  const start = new Date(g1.gy, g1.gm - 1, g1.gd, 0, 0, 0, 0)
  const ny = jm === 12 ? jy + 1 : jy
  const nm = jm === 12 ? 1 : jm + 1
  const g2 = jalaaliToGregorian(ny, nm, 1)
  const end = new Date(g2.gy, g2.gm - 1, g2.gd, 23, 59, 59, 999)
  return { start, end }
}

/** Last N days including today, in local time. */
export function lastDaysRange(days: number): { start: Date; end: Date } {
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  const start = new Date()
  start.setDate(start.getDate() - (days - 1))
  start.setHours(0, 0, 0, 0)
  return { start, end }
}

export function todayRange(): { start: Date; end: Date } {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

/** yyyy-mm-dd for native <input type="date"> value of a Date (local). */
export function toDateInputValue(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
