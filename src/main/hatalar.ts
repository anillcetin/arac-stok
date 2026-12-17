/** Kullanıcıya olduğu gibi gösterilebilecek hata. Diğer hatalar genel bir mesajla gösterilir ve loglanır. */
export class KullaniciHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'KullaniciHatasi'
  }
}
