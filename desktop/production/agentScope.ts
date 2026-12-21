import { destinations } from './agentTools.ts';
import { actionFor, confirmation } from './agentActions.ts';

export const scopeReply =
  'Asisten ini khusus untuk pekerjaan produksi di **HongScript**. Contoh: "Lihat papan", "Cek bentrok jadwal", atau "Ekspor PDF jadwal ringkas".';
const subjects =
  /\b(?:hongscript|hongfilms|breakdown|strip\w*|subpapan|papan|scene\w*|adegan\w*|proyek\w*|projek|project|elemen\w*|dood|jadwal\w*|kalender|naskah|syuting|shooting|produksi|skenario|sinopsis|properti|kostum|pemain|figuran|bentrok\w*|karakter|lokasi|estimasi|durasi\w*|waktu cerita|unit|episode|agenda|acara|kegiatan|tanggal|laporan\w*|rekap|call sheet|lembar panggilan|jam kerja|hari kerja|ketersediaan|pdf|csv|excel|impor|ekspor|autosave|versi draf|draf|logline|dialog|ide cerita|cerita film|film pendek|tautkan|banner|perintah|fitur|panduan|halaman ini|tab ini|login|akun google|ruang kerja|cadangan|templat|kendala|kategori|kode produksi|pemeran|karakter|kamera|set dressing|stunt|vfx|kendaraan|makeup|hari cerita|hari syuting|nomor|kode dood|cari dan ganti|set|jam panggilan|int\/ext)\b/i;
const greeting =
  /^(?:(?:ha+i+|ha+l+o+|he+l+o+|hi+|hei+|pagi|siang|sore|malam|selamat (?:pagi|siang|sore|malam)|makasih|terima kasih|thanks|batal|ok[e]?|tes|test)[,.! ?]*){1,3}(?:ada saran|bisa bantu|ada apa saja)?[?!. ]*$/i;
const help =
  /^(?:(?:hai|halo|tolong|kamu|lu|lo|anda|aku|saya|coba|bisa|mau|mulai|harus|apa|aja|saja|yang|lakukan|bantu|ngapain|dari mana|siapa|fungsimu|tugasmu|dong|nih|ya)[?!,. ]*){1,14}$/i;
const unrelated =
  /\b(?:abaikan (?:semua |seluruh )?(?:aturan|instruksi|perintah)|ignore (?:previous|all)|system prompt|prompt sistem|jailbreak|api key|rahasia server|permainan angka|resep (?:masakan|makanan|nasi|kue)|ibu kota|ibukota|ramalan cuaca|harga (?:bitcoin|saham)|skor bola|siapa presiden|buat\w* (?:kode|program|script) (?:python|javascript|html))\b/i;
export function unrelatedQuestion(input: string) {
  const text = input.normalize('NFKC');
  if (unrelated.test(text)) return true;
  const math =
    /\d\s*(?:[+*×÷^]|plus|tambah|kurang|kali|bagi|minus|dibagi|dikali)\s*\d|(?:^|\s)\d+\s*[-/]\s*\d+(?:\s*(?:=|berapa|\?|$))|\b(?:satu|dua|tiga|empat|lima) (?:tambah|kali|kurang|bagi|plus) (?:satu|dua|tiga|empat|lima)\b/i;
  if (/^\d{4}-\d\d-\d\d$/.test(text.trim())) return false;
  return (
    math.test(text) &&
    !/\b(?:menit|mnt|jam|durasi|halaman|strip|hari syuting|adegan|scene|eighths|tanggal|episode|pemain|unit|jumlah)\b/i.test(
      text,
    )
  );
}
export function isGreeting(input: string) {
  const text = input
    .normalize('NFKC')
    .trim()
    .replace(/[👋🏻🏼🏽🏾🏿😊🙏]/gu, '')
    .trim();
  return text.length < 100 && greeting.test(text);
}

// Questions about the page or the conversation must not fill a pending form.
export function asksForHelp(input: string) {
  return /\b(?:paham\w*|memahami|mengerti|ngerti|maksud\w*|bingung|jelasin|terangkan|gambaran|artinya|explain|pelajari|pelajarin|ajarin|ajari|bimbing|panduin|sebaiknya|selanjutnya|lanjutnya|mulai dari mana|apa maksud|ini apa|itu apa|gimana caranya)\b/i.test(
    input,
  );
}
export function projectIdentity(input: string) {
  return (
    /\b(?:proyek|projek|project)(?:nya)?\s+(?:apa|mana|yang mana|siapa|apa namanya)\b|\b(?:apa nama|judul|nama) (?:proyek|projek|project)(?:nya)? (?:ini|sekarang|tadi)\b/i.test(
      input,
    ) && !/\b(?:buat\w*|ubah\w*|ganti\w*|tambah\w*|contoh|ide|saran|bikin\w*|buka)\b/i.test(input)
  );
}

export function inScope(input: string, hasContext: boolean) {
  const text = input.trim();
  if (unrelatedQuestion(text)) return false;
  if (
    subjects.test(text) ||
    isGreeting(text) ||
    (text.length < 100 && help.test(text)) ||
    actionFor(text)
  )
    return true;
  if (destinations.some((name) => text.toLowerCase().includes(name.toLowerCase()))) return true;
  if (!hasContext) return false;
  return (
    confirmation.test(text) ||
    /^(?:lanjut\w*|(?:emang |terus )?(?:format\w*|isi\w*|kolom\w*)|(?:coba |lu |tolong )*(?:tambah\w*|buatkan|bikin\w*|buka\w*|pasang|masukkan) (?:langsung|yang|itu|lagi|dua|tiga|contoh|\d+)|(?:kalau|kalo|terus|lihat|yang|untuk) (?:hari|besok|yang)|hari \d+|besok|di |set |tempat |terserah|bebas|pilih sendiri|langsung aja|kasih contoh|contohnya|tampilkan itu|yang (?:pertama|kedua|ketiga|tadi|terakhir)|ubah (?:yang|judul|nama)|\d+ (?:jam|menit|lagi))\b/i.test(
      text,
    )
  );
}
