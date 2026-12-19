export type Trial = {
  participant: string;
  role: string;
  task: string;
  tool: string;
  seconds: number;
  errors: number;
  help: number;
  files: number;
  complete: boolean;
  critical: boolean;
  notes: string;
};
export function score(rows: Trial[]) {
  const people = [...new Set(rows.map((x) => x.participant))];
  const pairs = people.flatMap((person) => {
    const trials = rows.filter((x) => x.participant === person && x.complete);
    const pick = (task: string, tool: string) => trials.find((x) => x.task === task && x.tool === tool);
    return [...new Set(trials.map((x) => x.task))].flatMap((task) => {
      const standard = pick(task, 'HongScript');
      const other = pick(task, 'Alat lama'),
        assist = pick(task, 'Tanya');
      return !standard
        ? []
        : [
            {
              person,
              task,
              old: other?.seconds ? 1 - standard.seconds / other.seconds : null,
              assistant: assist && standard.seconds ? 1 - assist.seconds / standard.seconds : null,
            },
          ];
    });
  });
  function median(field: 'old' | 'assistant') {
    const samples = people
      .flatMap((person) => {
        const values = pairs
          .filter((x) => x.person === person)
          .map((p) => p[field])
          .filter((x) => x !== null);
        return values.length ? [values.reduce((n, x) => n + x, 0) / values.length] : [];
      })
      .sort((a, b) => a - b);
    return samples.length
      ? (samples[Math.floor((samples.length - 1) / 2)] + samples[Math.floor(samples.length / 2)]) / 2
      : null;
  }
  return {
    participants: people.length,
    pairs,
    old: median('old'),
    assistant: median('assistant'),
    critical: rows.filter((r) => r.critical).length,
    independent: rows.filter((r) => r.complete && !r.errors && !r.help).length,
  };
}
