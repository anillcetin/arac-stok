/** Metin normalleştirme yardımcıları. Saf fonksiyonlar. */

const TR_ASCII: Record<string, string> = { İ: 'I', I: 'I', Ş: 'S', Ğ: 'G', Ü: 'U', Ö: 'O', Ç: 'C', Â: 'A', Î: 'I', Û: 'U' }

/** Boşlukları sadeleştirir: sıfır genişlikli boşluk silinir, bölünmez boşluk normal olur, çoklu boşluk teke iner. */
export function bosluklariSadelestir(s: string): string {
  return s.replace(/​/g, '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Model metni karşılaştırma anahtarı. Bilerek Türkçe olmayan büyük harf kullanılır
 * ("Primastar" → "PRIMASTAR", "PRİMASTAR" değil); Excel'deki VBA da böyle çalışıyordu.
 */
export function modelAnahtari(s: string): string {
  return bosluklariSadelestir(s).toUpperCase()
}

/** Kişi adı anahtarı: Türkçe büyük harf ("Şeyda" → "ŞEYDA", "ibrahim" → "İBRAHİM"). */
export function adAnahtari(s: string): string {
  return bosluklariSadelestir(s).toLocaleUpperCase('tr-TR')
}

/** Sütun başlığı anahtarı: Türkçe harfler ASCII'ye, harf/rakam dışı her şey silinir. "Ab-Portal" → "ABPORTAL". */
export function baslikAnahtari(s: string): string {
  return bosluklariSadelestir(s)
    .toLocaleUpperCase('tr-TR')
    .replace(/[İIŞĞÜÖÇÂÎÛ]/g, (h) => TR_ASCII[h] ?? h)
    .replace(/[^A-Z0-9]/g, '')
}
