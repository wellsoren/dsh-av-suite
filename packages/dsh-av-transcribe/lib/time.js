/**
 * Timezone-consistent task ID and ISO 8601 timestamp helpers.
 * Uses Intl.DateTimeFormat so behavior is independent of OS TZ env vars.
 */
import { randomBytes } from 'node:crypto'

function getParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'longOffset',
  })
  const parts = {}
  for (const p of formatter.formatToParts(date)) {
    parts[p.type] = p.value
  }
  const hour = parts.hour === '24' ? '00' : parts.hour
  let offset = '+00:00'
  if (parts.timeZoneName && parts.timeZoneName !== 'GMT' && parts.timeZoneName !== 'UTC') {
    const m = parts.timeZoneName.match(/GMT([+-]\d{2}):?(\d{2})/)
    if (m) offset = `${m[1]}:${m[2]}`
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour,
    minute: parts.minute,
    second: parts.second,
    offset,
  }
}

/**
 * Format an ISO 8601 timestamp with explicit numeric offset for the given IANA timezone.
 * @param {Date} [date]
 * @param {string} [timeZone]
 * @returns {string}
 */
export function formatIsoInTimeZone(date = new Date(), timeZone = 'Asia/Shanghai') {
  const p = getParts(date, timeZone)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${p.offset}`
}

/**
 * Generate a task ID formatted as YYYYMMDD-HHMMSS-<4-hex>.
 * @param {Date} [date]
 * @param {string} [timeZone]
 * @param {string} [hexSuffix]
 * @returns {string}
 */
export function generateTaskId(date = new Date(), timeZone = 'Asia/Shanghai', hexSuffix) {
  const p = getParts(date, timeZone)
  const suffix = (hexSuffix ?? randomBytes(2).toString('hex')).toLowerCase().slice(0, 4).padStart(4, '0')
  return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}-${suffix}`
}
