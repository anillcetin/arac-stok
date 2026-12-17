// Şifre sıfırlama araçları (yalnızca geliştirici bilgisayarında çalışır).
//
//   npm run sifirlama:anahtar
//     Bir kere çalıştırılır. Gizli anahtarı kullanıcı klasörüne (~/.altunizade-stok/) yazar,
//     açık anahtarı src/main/sifirlamaAnahtari.ts dosyasına koyar. Ardından kurulum dosyası yeniden alınır.
//
//   npm run sifirlama:kod -- ABCDE-FGHJK
//     Kullanıcının ekranda gördüğü talep koduna karşılık sıfırlama kodunu yazar.
//
// Gizli anahtar proje klasörüne yazılmaz; repoya gitmez. Kaybolursa sıfırlama kodu üretilemez,
// bu yüzden güvenli bir yerde (ör. şifre yöneticisi) yedeklenmeli.

import { generateKeyPairSync, createPrivateKey, sign } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const anahtarKlasoru = join(homedir(), '.altunizade-stok')
const gizliAnahtarYolu = join(anahtarKlasoru, 'sifirlama-gizli-anahtar.pem')
const acikAnahtarDosyasi = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'main', 'sifirlamaAnahtari.ts')

function anahtarOlustur() {
  if (existsSync(gizliAnahtarYolu)) {
    console.error(`Gizli anahtar zaten var: ${gizliAnahtarYolu}`)
    console.error('Yenisini üretmek, eski kurulumlar için sıfırlamayı bozar. Gerekirse dosyayı elle taşıyın.')
    process.exit(1)
  }
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  mkdirSync(anahtarKlasoru, { recursive: true })
  writeFileSync(gizliAnahtarYolu, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
  const acik = publicKey.export({ type: 'spki', format: 'pem' }).toString().trim()
  const icerik = readFileSync(acikAnahtarDosyasi, 'utf8').replace(
    /export const SIFIRLAMA_ACIK_ANAHTARI: string \| null = [\s\S]*$/,
    `export const SIFIRLAMA_ACIK_ANAHTARI: string | null = \`${acik}\`\n`
  )
  writeFileSync(acikAnahtarDosyasi, icerik)
  console.log('Anahtar oluşturuldu.')
  console.log(`Gizli anahtar: ${gizliAnahtarYolu}  (bunu güvenli bir yere yedekleyin)`)
  console.log('Açık anahtar src/main/sifirlamaAnahtari.ts dosyasına yazıldı. Şimdi kurulum dosyasını yeniden alın.')
}

function kodUret(talep) {
  const talepKodu = String(talep ?? '').trim().toUpperCase()
  if (!/^[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(talepKodu)) {
    console.error('Talep kodu ABCDE-FGHJK biçiminde olmalı. Örnek: npm run sifirlama:kod -- ABCDE-FGHJK')
    process.exit(1)
  }
  if (!existsSync(gizliAnahtarYolu)) {
    console.error(`Gizli anahtar bulunamadı: ${gizliAnahtarYolu}`)
    process.exit(1)
  }
  const gizli = createPrivateKey(readFileSync(gizliAnahtarYolu))
  const imza = sign(null, Buffer.from(`ALTUNIZADE-STOK-SIFIRLA|${talepKodu}`, 'utf8'), gizli)
  console.log('\nSıfırlama kodu (tamamını kopyalayıp gönderin):\n')
  console.log(imza.toString('base64url'))
  console.log('')
}

const [komut, arguman] = process.argv.slice(2)
if (komut === 'anahtar') anahtarOlustur()
else if (komut === 'kod') kodUret(arguman)
else {
  console.error('Kullanım: npm run sifirlama:anahtar  |  npm run sifirlama:kod -- ABCDE-FGHJK')
  process.exit(1)
}
