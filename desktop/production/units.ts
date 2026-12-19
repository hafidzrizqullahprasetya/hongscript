import { type Doc, sheet, prod, episode, name, members } from './model.ts';
export type Booking = {
  id: string;
  scene: string;
  element: string;
  unit: string;
  date: string;
  start: number;
  end: number;
};
export type CameraLink = {
  scene: string;
  episode: string;
  projectId: string;
  sceneId: string;
  shotId: string;
  takeId: string;
  takeNo: number;
  status: string;
};
export function book(p: Doc, b: Booking) {
  const sh = sheet(p, b.scene);
  if (
    !sh.elements[b.element] ||
    !b.unit.trim() ||
    !Number.isInteger(b.start) ||
    !Number.isInteger(b.end) ||
    b.start < 0 ||
    b.end <= b.start ||
    b.end > 2880 ||
    !Number.isFinite(Date.parse(b.date))
  )
    throw Error('Periksa unit, subjek dan rentang waktu.');
  (prod(p).bookings ??= []).push(b);
}
export function collisions(list: Booking[], unit = '') {
  const time = (b: Booking) => Date.parse(b.date) / 60000;
  const known = list.filter(
    (b) => Number.isInteger(b.start) && Number.isInteger(b.end) && b.end > b.start,
  );
  return known.flatMap((a, i) =>
    known
      .slice(i + 1)
      .filter(
        (b) =>
          a.element === b.element &&
          a.unit !== b.unit &&
          (!unit || [a.unit, b.unit].includes(unit)) &&
          time(a) + a.start < time(b) + b.end &&
          time(b) + b.start < time(a) + a.end,
      )
      .map((b) => ({ a, b })),
  );
}
export function link(p: Doc, sid: string, record: Omit<CameraLink, 'scene'>, camera: boolean) {
  if (!camera) throw Error('Perlu hak kamera.');
  if (
    !record.projectId ||
    !record.sceneId ||
    !record.shotId ||
    !record.takeId ||
    !Number.isInteger(record.takeNo) ||
    record.takeNo < 1 ||
    !['PRINT', 'HOLD', 'NG'].includes(record.status) ||
    episode(p, sheet(p, sid)) !== record.episode
  )
    throw Error('Periksa ID, episode dan take.');
  const list = (prod(p).camera ??= []);
  if (
    list.some(
      (l) =>
        l.projectId === record.projectId &&
        (l.takeId === record.takeId || (l.sceneId === record.sceneId && l.scene !== sid)),
    )
  )
    throw Error('Take atau relasi scene ganda.');
  list.push({ ...record, scene: sid });
}
export const links = (p: Doc, id: string, camera: boolean) =>
  camera ? (prod(p).camera ?? []).filter((l) => l.scene === id) : [];
