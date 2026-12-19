const chapters = [
  { num: 1, title: 'Mulai latihan', start: 0 },
  { num: 2, title: 'Baca papan', start: 21.2 },
  { num: 3, title: 'Atur kalender', start: 48.3 },
  { num: 4, title: 'Tutup hari', start: 65.45 },
  { num: 5, title: 'Simpan proyek', start: 84.45 },
  { num: 6, title: 'Buka & impor', start: 102.9 },
  { num: 7, title: 'Pasang banner', start: 140.1 },
  { num: 8, title: 'Atur tampilan', start: 163.8 },
  { num: 9, title: 'Bedah adegan', start: 196.05 },
  { num: 10, title: 'Susun ulang', start: 221.45 },
  { num: 11, title: 'Baca DOOD', start: 296.2 },
  { num: 12, title: 'Catat agenda', start: 322.95 },
  { num: 13, title: 'Kelola elemen', start: 347.45 },
  { num: 14, title: 'Buat laporan', start: 372.75 },
];
const video = document.querySelector('video');
const timecode = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const jump = (t) => {
  video.currentTime = t;
  video.play().catch(() => video.focus());
  if (innerWidth <= 880) video.scrollIntoView({ block: 'center' });
};
const buttons = chapters.map((c) => {
  const btn = document.createElement('button');
  const n = document.createElement('small');
  const mark = document.createElement('span');
  n.textContent = String(c.num).padStart(2, '0');
  mark.textContent = timecode(c.start);
  btn.append(n, c.title, mark);
  btn.addEventListener('click', () => jump(c.start));
  document.querySelector('nav').append(btn);
  return btn;
});
function update() {
  const now = chapters.findLastIndex((c) => video.currentTime >= c.start);
  buttons.forEach((btn, i) => {
    if (i === now) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  });
}
video.addEventListener('timeupdate', update);
update();
const track = video.textTracks[0];
track.mode = 'hidden';
function transcript() {
  const div = document.getElementById('transcript');
  for (const cue of Array.from(track.cues || [])) {
    const btn = document.createElement('button');
    const mark = document.createElement('small');
    mark.textContent = timecode(cue.startTime);
    btn.append(mark, cue.text);
    btn.addEventListener('click', () => jump(cue.startTime));
    div.append(btn);
  }
}
if (track.cues?.length) transcript();
else document.querySelector('track').addEventListener('load', transcript, { once: true });
const subtitle = document.getElementById('subtitle');
subtitle.textContent = 'Putar video atau pilih bab untuk membaca langkahnya di sini.';
track.addEventListener('cuechange', () => {
  if (track.activeCues?.length) subtitle.textContent = track.activeCues[0].text;
});
