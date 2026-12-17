import { useEffect, useState, type FormEvent } from "react";
import type { AuthDurum, UygulamaBilgi } from "@shared/ipc";
import { KULLANICI_ADI_MIN, SIFRE_MIN } from "@shared/sabitler";
import { cagir, hataMesaji } from "../api";
import { Alan, Dugme, LogoYazi, Uyari } from "../bilesenler/ui";
import { ikonlar } from "../bilesenler/ikonlar";
import { useTema } from "../tema";

interface Props {
  kurulum: boolean;
  bilgi: UygulamaBilgi | null;
  onGiris: (durum: AuthDurum) => void;
}

/** İlk açılışta kullanıcı oluşturma, sonraki açılışlarda giriş ekranı. */
export function Giris({ kurulum, bilgi, onGiris }: Props) {
  const { tema, degistir } = useTema();
  const [kullaniciAdi, setKullaniciAdi] = useState("");
  const [sifre, setSifre] = useState("");
  const [sifreTekrar, setSifreTekrar] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [bilgiMesaji, setBilgiMesaji] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [sifirlama, setSifirlama] = useState(false);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setHata(null);
    setBilgiMesaji(null);
    if (kurulum && sifre !== sifreTekrar) {
      setHata("Şifreler aynı değil.");
      return;
    }
    setBekliyor(true);
    try {
      const durum = kurulum
        ? await cagir("auth:kurulum", { kullaniciAdi, sifre })
        : await cagir("auth:giris", { kullaniciAdi, sifre });
      onGiris(durum);
    } catch (err) {
      setHata(hataMesaji(err));
      setSifre("");
      setSifreTekrar("");
    } finally {
      setBekliyor(false);
    }
  }

  return (
    <div className="h-full flex flex-wrap gap-4 p-4 box-border bg-zemin">
      <section className="flex-[3_1_480px] bg-kart border border-cizgi rounded-3xl p-12 flex flex-col justify-between gap-10">
        <LogoYazi boyut={44} alt="Nissan stok ve satış takibi" />

        <div className="max-w-xl">
          <h1 className="font-rakam text-5xl leading-[1.05] font-bold m-0">
            Her araç,
            <br />
            tek bakışta.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-soluk">
            Satış, opsiyon ve boştaki araçları iki şube için birlikte izleyin.
            Raporları grafikleriyle birlikte PDF olarak alın.
          </p>
          <div className="flex gap-2 mt-6">
            <span className="px-3 py-1.5 rounded-full text-[13px] font-medium bg-satis/15 text-satis">
              Satış
            </span>
            <span className="px-3 py-1.5 rounded-full text-[13px] font-medium bg-opsiyon/20 text-yazi">
              Opsiyon
            </span>
            <span className="px-3 py-1.5 rounded-full text-[13px] font-medium bg-bosta/15 text-bosta">
              Boşta
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 text-[13px] text-soluk">
          <span>Veriler yalnızca bu bilgisayarda saklanır.</span>
          {bilgi && (
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Tasarım ve geliştirme:{" "}
                <b className="text-yazi">{bilgi.gelistiren}</b>
              </span>
              <span>
                İş kuralları: <b className="text-yazi">{bilgi.isKurallari}</b>
              </span>
            </span>
          )}
        </div>
      </section>

      <section className="flex-[2_1_380px] flex items-center justify-center p-6 relative">
        <button
          type="button"
          onClick={degistir}
          aria-label={tema === "koyu" ? "Açık temaya geç" : "Koyu temaya geç"}
          className="absolute top-2 right-2 h-11 w-11 rounded-xl border border-cizgi bg-kart flex items-center justify-center"
        >
          {tema === "koyu" ? ikonlar.gunes : ikonlar.ay}
        </button>

        {sifirlama ? (
          <SifreSifirlama
            gelistiren={bilgi?.gelistiren ?? "geliştirici"}
            onIptal={() => setSifirlama(false)}
            onTamam={(ad) => {
              setSifirlama(false);
              setKullaniciAdi(ad);
              setSifre("");
              setHata(null);
              setBilgiMesaji(
                "Şifreniz değiştirildi. Yeni şifrenizle giriş yapın.",
              );
            }}
          />
        ) : (
          <form
            onSubmit={gonder}
            className="w-full max-w-sm flex flex-col gap-4"
            noValidate
          >
            <div>
              <h2 className="font-rakam text-3xl font-bold m-0">
                {kurulum ? "İlk kurulum" : "Hoş geldiniz"}
              </h2>
              <p className="mt-2 text-sm text-soluk">
                {kurulum
                  ? "Bu bilgisayar için kullanıcı adı ve şifre belirleyin."
                  : "Devam etmek için giriş yapın."}
              </p>
            </div>

            {hata && <Uyari tur="hata">{hata}</Uyari>}
            {bilgiMesaji && <Uyari tur="ok">{bilgiMesaji}</Uyari>}

            <Alan
              etiket="Kullanıcı adı"
              autoComplete="username"
              autoFocus
              value={kullaniciAdi}
              onChange={(e) => setKullaniciAdi(e.target.value)}
              placeholder={
                kurulum ? `En az ${KULLANICI_ADI_MIN} karakter` : undefined
              }
            />
            <Alan
              etiket="Şifre"
              type="password"
              autoComplete={kurulum ? "new-password" : "current-password"}
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              placeholder={kurulum ? `En az ${SIFRE_MIN} karakter` : undefined}
            />
            {kurulum && (
              <Alan
                etiket="Şifre (tekrar)"
                type="password"
                autoComplete="new-password"
                value={sifreTekrar}
                onChange={(e) => setSifreTekrar(e.target.value)}
              />
            )}

            <Dugme
              type="submit"
              disabled={bekliyor || !kullaniciAdi || !sifre}
              className="h-12 mt-1"
            >
              {bekliyor
                ? "Bekleyin…"
                : kurulum
                  ? "Kullanıcıyı oluştur"
                  : "Giriş yap"}
            </Dugme>

            {!kurulum && (
              <button
                type="button"
                onClick={() => {
                  setHata(null);
                  setBilgiMesaji(null);
                  setSifirlama(true);
                }}
                className="self-center text-sm text-soluk hover:text-yazi underline underline-offset-4 bg-transparent border-0 cursor-pointer"
              >
                Şifremi unuttum
              </button>
            )}

            {bilgi && (
              <div className="flex justify-between text-xs text-soluk pt-1">
                <span>v{bilgi.surum}</span>
                <span>
                  {bilgi.gelistiren} · {bilgi.isKurallari}
                </span>
              </div>
            )}
          </form>
        )}
      </section>
    </div>
  );
}

/**
 * Unutulan şifre: ekranda talep kodu gösterilir, kullanıcı bunu geliştiriciye iletir,
 * geliştiricinin gönderdiği sıfırlama koduyla yeni şifre belirlenir.
 */
function SifreSifirlama({
  gelistiren,
  onIptal,
  onTamam,
}: {
  gelistiren: string;
  onIptal: () => void;
  onTamam: (kullaniciAdi: string) => void;
}) {
  const [talep, setTalep] = useState<{
    talepKodu: string;
    bitis: string;
  } | null>(null);
  const [kod, setKod] = useState("");
  const [sifre, setSifre] = useState("");
  const [sifreTekrar, setSifreTekrar] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);

  useEffect(() => {
    cagir("auth:sifirlamaTalebi")
      .then(setTalep)
      .catch((e) => setHata(hataMesaji(e)));
  }, []);

  async function kopyala() {
    if (!talep) return;
    try {
      await navigator.clipboard.writeText(talep.talepKodu);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      // panoya yazılamazsa kod ekranda zaten görünüyor
    }
  }

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setHata(null);
    if (sifre !== sifreTekrar) {
      setHata("Şifreler aynı değil.");
      return;
    }
    setBekliyor(true);
    try {
      const sonuc = await cagir("auth:sifirla", {
        sifirlamaKodu: kod,
        yeniSifre: sifre,
      });
      onTamam(sonuc.kullaniciAdi);
    } catch (err) {
      setHata(hataMesaji(err));
    } finally {
      setBekliyor(false);
    }
  }

  const bitis = talep
    ? new Date(talep.bitis).toLocaleString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <form
      onSubmit={gonder}
      className="w-full max-w-sm flex flex-col gap-4"
      noValidate
    >
      <div>
        <h2 className="font-rakam text-3xl font-bold m-0">Şifremi unuttum</h2>
        <p className="mt-2 text-sm text-soluk leading-relaxed">
          Aşağıdaki talep kodunu {gelistiren} adlı geliştiriciye gönderin. Size
          bir sıfırlama kodu iletecek.
        </p>
      </div>

      {hata && <Uyari tur="hata">{hata}</Uyari>}

      {talep && (
        <div className="rounded-2xl border border-cizgi bg-kart p-4 flex flex-col gap-2">
          <span className="text-xs text-soluk">Talep kodu</span>
          <div className="flex items-center justify-between gap-3">
            <span className="font-rakam text-2xl font-bold tracking-widest select-all">
              {talep.talepKodu}
            </span>
            <Dugme
              type="button"
              tur="ikincil"
              onClick={kopyala}
              className="h-9 px-3 text-sm"
            >
              {kopyalandi ? "Kopyalandı" : "Kopyala"}
            </Dugme>
          </div>
          <span className="text-xs text-soluk">
            {bitis} tarihine kadar geçerli.
          </span>
        </div>
      )}

      {talep && (
        <>
          <Alan
            etiket="Sıfırlama kodu"
            autoComplete="off"
            spellCheck={false}
            value={kod}
            onChange={(e) => setKod(e.target.value)}
            placeholder="Size gönderilen kodu yapıştırın"
          />
          <Alan
            etiket="Yeni şifre"
            type="password"
            autoComplete="new-password"
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            placeholder={`En az ${SIFRE_MIN} karakter`}
          />
          <Alan
            etiket="Yeni şifre (tekrar)"
            type="password"
            autoComplete="new-password"
            value={sifreTekrar}
            onChange={(e) => setSifreTekrar(e.target.value)}
          />
          <Dugme
            type="submit"
            disabled={bekliyor || !kod.trim() || !sifre}
            className="h-12 mt-1"
          >
            {bekliyor ? "Bekleyin…" : "Şifreyi değiştir"}
          </Dugme>
        </>
      )}

      <button
        type="button"
        onClick={onIptal}
        className="self-center text-sm text-soluk hover:text-yazi underline underline-offset-4 bg-transparent border-0 cursor-pointer"
      >
        Girişe dön
      </button>
    </form>
  );
}
