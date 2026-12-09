export const MASK = '••••••'

export const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toLocaleString()}`
export const signedPercent = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`

// Colour for a gain (green), a loss (red) or nothing (grey).
export const changeColor = (value?: number | null) => (value == null || value === 0 ? 'text.secondary' : value > 0 ? 'success.main' : 'error.main')

// Months are numbers in the YYYYMM format, like the API.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const toMonth = (date: Date) => date.getFullYear() * 100 + date.getMonth() + 1
export const shiftMonth = (month: number, delta: number) => toMonth(new Date(Math.floor(month / 100), (month % 100) - 1 + delta, 1))
export const monthTitle = (month: number) => `${MONTHS[(month % 100) - 1] ?? ''} ${Math.floor(month / 100)}`
export const monthShort = (month: number) => (MONTHS[(month % 100) - 1] ?? '').slice(0, 3)
export const isMonth = (text: string) => /^\d{4}(0[1-9]|1[0-2])$/.test(text)
