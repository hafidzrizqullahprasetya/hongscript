import { prod, type Doc } from './model.ts';

export const productionRoles = [
  'Producer',
  'Director',
  'Show Runner',
  'Line Producer',
  'Production Manager',
  'Unit Manager',
  'Location Manager',
  '1st AD',
  '2nd AD',
  'Director of Photography',
  'Art Director',
  '3rd AD',
  '4th AD',
  'Casting Director',
  'Stunt Coordinator',
  'Make Up Artist',
  'Make Up FX',
  'Wardrobe',
  'Production Sound Mixer',
] as const;

export type ProductionRole = (typeof productionRoles)[number];
export type Credits = Partial<Record<ProductionRole, string[]>>;

// Only names explicitly entered for publication. Never derive these from the private contact list.
export function creditRows(p: Doc): string[][] {
  const saved = prod(p).credits;
  return productionRoles.flatMap((role) => {
    const people = saved?.[role];
    if (!Array.isArray(people)) return [];
    const names = [
      ...new Set(
        people
          .filter((n) => typeof n === 'string')
          .map((n) => n.trim())
          .filter(Boolean),
      ),
    ];
    return names.length ? [[role, names.join(' · ')]] : [];
  });
}
