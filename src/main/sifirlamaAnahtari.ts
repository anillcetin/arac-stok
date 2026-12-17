/**
 * Şifre sıfırlama için geliştiricinin açık anahtarı (Ed25519, PEM).
 * Bu dosyayı `npm run sifirlama:anahtar` üretir; elle düzenlenmez.
 * Gizli anahtar proje klasörüne hiç yazılmaz, yalnızca geliştiricinin kullanıcı klasöründe durur.
 * null ise şifre sıfırlama kapalıdır.
 */
export const SIFIRLAMA_ACIK_ANAHTARI: string | null = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEALg/MdKsArNZS2Q9iiXzKu8lkj6QIBJEGS3+E+I50KfY=
-----END PUBLIC KEY-----`
