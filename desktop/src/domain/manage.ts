import { prod, sheets, sheet, takeMatch, type Doc } from './model.ts';
import { board, laneKey, laneTitle } from './schedule.ts';
import { activateLane, crewData } from './lanes.ts';
import { detach, dimensions } from './projects.ts';

function segments(p: Doc) {
  return [
    ...Object.values(p.contents.stripboard).flatMap((b) => b.segments),
    ...(prod(p).boards ?? []).flatMap((b) => [b.main, b.reserve, ...(b.lanes ?? [])]),
  ];
}
export function removeScene(p: Doc, id: string) {
  const data = prod(p),
    sh = sheet(p, id);
  if (p.contents.takes.some((t) => takeMatch(p, sh, t)) || data.camera?.some((x) => x.scene === id))
    throw Error(
      'Adegan ini sudah punya take kamera. Pertahankan adegan agar riwayat pengambilan gambar tetap utuh.',
    );
  if (
    [data.cues, data.observations, data.bookings, data.documents].some((rows) =>
      rows?.some((x) => x.scene === id),
    )
  )
    throw Error(
      'Periksa acuan, catatan kontinuitas, reservasi atau sumber yang masih terhubung dengan adegan ini.',
    );
  const rows = sheets(p);
  rows.splice(rows.indexOf(sh), 1);
  if (!rows.length) data.preparing = true;
  delete data.details[id];
  delete data.sceneInfo?.[id];
  for (const detail of Object.values(data.details)) if (detail.parent === id) delete detail.parent;
  for (const g of segments(p))
    g.strips = g.strips.filter((st) => st.sheet !== id && (rows.length > 0 || st.type !== 'day'));
}
export function removeElement(p: Doc, id: string) {
  const data = prod(p);
  if (!p.contents.element[id]) throw Error('Elemen tidak ditemukan.');
  const used = sheets(p).find((sh) => dimensions.some((k) => sh[k] === id));
  if (used) throw Error('Ganti dulu nilai ini lewat Edit adegan ' + used.scenes + '.');
  if (
    Object.values(p.contents.redflag).some((f) => f.elementId === id) ||
    segments(p).some((g) => g.calendar?.events?.some((e) => e.elements.includes(id)))
  )
    throw Error(
      'Lepas dulu elemen dari agenda atau Red Flag di Kalender. Periksa juga papan alternatif.',
    );
  if (data.links?.[id]?.length || Object.values(data.links ?? {}).some((ids) => ids.includes(id)))
    throw Error('Lepas dulu tautan antarkebutuhan di menu Elemen.');
  if (
    data.observations.some((o) => o.subject === id) ||
    data.cues.some((c) => c.subject === id) ||
    data.bookings?.some((b) => b.element === id)
  )
    throw Error(
      'Elemen terhubung dengan catatan kontinuitas atau reservasi. Pertahankan elemen untuk menjaga riwayat.',
    );
  for (const sh of sheets(p))
    if (sh.elements[id] || data.details[sh.id].uses[id]) detach(p, sh, id);
  delete p.contents.element[id];
  delete data.references?.[id];
  delete data.dayRules?.[id];
  delete data.links?.[id];
  if (data.lockedIds) data.lockedIds = data.lockedIds.filter((x) => x !== id);
  for (const state of [crewData(p), ...board(p).lanes.map((g) => g.crewState)]) {
    if (!state) continue;
    for (const map of [state.transport, state.availability])
      for (const key of Object.keys(map ?? {})) if (key.endsWith('/' + id)) delete map[key];
  }
}
function unique(label: string, names: string[]) {
  const text = label.trim();
  if (!text || names.some((n) => n.trim().toLowerCase() === text.toLowerCase()))
    throw Error('Isi nama yang belum dipakai.');
  return text;
}
export function manageCategory(p: Doc, id: string, label?: string) {
  const groups = p.contents.category,
    group = groups[id];
  if (!group || group.code) throw Error('Kategori ini diperlukan oleh formulir adegan.');
  if (label === undefined) {
    if (Object.values(p.contents.element).some((e) => e.category_id === id))
      throw Error(
        'Kosongkan kategori ini dulu. Periksa semua elemen, termasuk yang tidak terlihat saat pencarian.',
      );
    delete groups[id];
  } else {
    const next = unique(
      label,
      Object.values(groups)
        .filter((x) => x !== group)
        .map((x) => x.name),
    );
    for (const d of Object.values(prod(p).details))
      for (const [key, u] of Object.entries(d.uses))
        if (p.contents.element[key]?.category_id === id && u.department === group.name)
          u.department = next;
    group.name = next;
  }
}
export function manageAlternative(p: Doc, id: string, label?: string) {
  const list = prod(p).boards ?? [],
    alt = list.find((x) => x.id === id);
  if (!alt) throw Error('Alternatif tidak ditemukan.');
  if (label === undefined) list.splice(list.indexOf(alt), 1);
  else
    alt.title = unique(
      label,
      list.filter((x) => x !== alt).map((x) => x.title),
    );
}
export function manageLane(p: Doc, id: string, label?: string) {
  const { main, lanes, container } = board(p),
    lane = lanes.find((g) => laneKey(g) === id);
  if (!lane) throw Error('Subpapan tidak ditemukan.');
  if (label !== undefined) {
    lane.title = unique(label, lanes.filter((x) => x !== lane).map(laneTitle));
    return;
  }
  if (lane === lanes[0] || id === 'main') throw Error('Subpapan utama harus tetap tersedia.');
  if (lane.strips.some((st) => st.sheet))
    throw Error('Pindahkan dulu adegannya ke subpapan lain atau Cadangan.');
  if ((main === lane ? crewData(p) : lane.crewState)?.archives?.length)
    throw Error('Subpapan ini menyimpan arsip kru yang harus dipertahankan.');
  if (prod(p).boards?.some((b) => [b.main, ...(b.lanes ?? [])].some((g) => laneKey(g) === id)))
    throw Error('Subpapan ini masih dipakai oleh alternatif. Periksa dulu di Kelola papan.');
  if (main === lane) activateLane(p, laneKey(lanes[0]));
  container.segments.splice(container.segments.indexOf(lane), 1);
}
