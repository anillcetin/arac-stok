/**
 * Türkçe yazılmış sayıyı okur: "1.234.567,89" / "1.198.958" / "119895,8" / "1234.56" / "%3" / "₺6.014".
 * Noktalar üçlü gruplarsa binlik ayırıcıdır. Boş → null, okunamaz → NaN.
 */
export function sayiOku(s: string): number | null {
  let t = s.trim().replace(/[\s₺%]/g, '')
  if (!t) return null
  if (/^-?\d{1,3}(\.\d{3})+(,\d*)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.')
  else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}
