import { prod, setUse, defaultUse, type Project } from './model.ts';
import { newProject, addScene, element } from './projects.ts';
import { addEvent } from './planning.ts';
import { board } from './schedule.ts';

export function practice(template: Project) {
  const p = newProject(template, 'Kunci Terakhir', '2027-01-11');
  const pr = prod(p);
  pr.example = true;
  board(p).main.calendar.daysOff = 96;
  const extra = (group: string, text: string) =>
    element(
      p,
      Object.keys(p.contents.category).find((k) => p.contents.category[k].name === group)!,
      text,
    );
  const background = extra('Figuran', 'Pengunjung kedai');
  const key = extra('Properti', 'Kunci kuningan');
  const scenes = [
    ['03', 'Nara membuka toko.', 'Nara', 120, 10, '00:50'],
    [
      '12',
      'Nara menyerahkan kunci kepada Bima di antara para pengunjung.',
      'Nara, Bima',
      180,
      20,
      '01:10',
    ],
    ['08', 'Nara menunggu bus.', 'Nara', 240, 16, '01:20'],
    ['19', 'Bima mengunci pintu kedai.', 'Bima', 120, 10, '00:40'],
  ] as const;
  for (const [no, synopsis, players, minutes, pages, screen] of scenes) {
    const outside = no === '08';
    const id = addScene(
      p,
      {
        no,
        synopsis,
        players,
        minutes,
        pages,
        sequence: '',
        unit: 'Unit Utama',
        intExt: outside ? 'EXT' : 'INT',
        set: outside ? 'Halte' : 'Kedai Ratih',
        location: outside ? 'Halte Tebet' : 'Ruko A, Tebet',
        dayNight: 'Day',
        scriptDay: no === '03' ? '1' : '2',
      },
      no === '12' ? 1 : -1,
    );
    if (no === '03' || no === '12')
      setUse(p, id, background, { ...defaultUse(p, background), quantity: 6, daily: no === '03' });
    if (no === '12' || no === '19') setUse(p, id, key, { ...defaultUse(p, key) });
    (pr.sceneInfo ??= {})[id] = {
      pages: no === '12' ? '15–17' : '',
      screen,
      sunrise: '',
      sunset: '',
    };
  }
  const bima = extra('Pemain', 'Bima');
  pr.dayRules = { [bima]: { hold: true, drop: false, gap: 2 } };
  addEvent(p, 'flag', '2027-01-11', '2027-01-11', [bima], 'Bima berhalangan hari Senin.');
  return p;
}
