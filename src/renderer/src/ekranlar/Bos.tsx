import { Kart } from '../bilesenler/ui'

/** Henüz yapılmamış ekranlar için yer tutucu; hangi fazda geleceğini söyler. */
export function Bos({ baslik, aciklama }: { baslik: string; aciklama: string }) {
  return (
    <>
      <div className="px-1">
        <h1 className="font-rakam text-[32px] font-bold m-0">{baslik}</h1>
      </div>
      <Kart className="flex flex-col items-center justify-center text-center gap-2 py-16">
        <div className="text-base font-semibold">Bu ekran hazırlanıyor</div>
        <p className="text-sm text-soluk max-w-md m-0">{aciklama}</p>
      </Kart>
    </>
  )
}
