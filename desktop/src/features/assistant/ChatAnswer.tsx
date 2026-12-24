import { useEffect, useMemo, useState } from 'react';

type Block = { kind: 'h3' | 'h4' | 'p' | 'ul' | 'ol' | 'table' | 'blockquote'; lines: string[] };

// Only a small subset of Markdown is displayed. Project fields and AI output
// always remain React text, including any links, markup or code from the model.
function blocks(text: string) {
  const result: Block[] = [];
  const rows = text.split(/\r?\n/);
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i].trim();
    const isPipeRow = (s: string) => /^\|.+\|$/.test(s) || (/^\|/.test(s) && s.split('|').length >= 3);
    const stripOuterPipes = (s: string) => s.replace(/^\|/, '').replace(/\|$/, '');
    if (isPipeRow(line) && /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{0,}:?\s*\|?$/.test(rows[i + 1]?.trim() ?? '')) {
      const lines = [stripOuterPipes(line)];
      i++;
      while (isPipeRow(rows[i + 1]?.trim() ?? '')) lines.push(stripOuterPipes(rows[++i].trim()));
      result.push({ kind: 'table', lines });
      continue;
    }
    if (/^> /.test(line)) {
      result.push({ kind: 'blockquote', lines: [line.slice(2)] });
      continue;
    }
    if (!line) continue;
    const title = line.match(/^(#{1,4})\s+(.+)$/);
    const point = line.match(/^(?:[-*•]|(\d{1,3})[.)])\s+(.+)$/);
    if (title) result.push({ kind: title[1].length >= 3 ? 'h4' : 'h3', lines: [title[2]] });
    else if (point) {
      const kind = point[1] ? 'ol' : 'ul';
      const last = result.at(-1);
      if (last?.kind === kind) last.lines.push(point[2]);
      else result.push({ kind, lines: [point[2]] });
    } else {
      let paragraph = '';
      for (const sentence of line.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
        if (paragraph && paragraph.length + sentence.length > 155) {
          result.push({ kind: 'p', lines: [paragraph] });
          paragraph = '';
        }
        paragraph += (paragraph ? ' ' : '') + sentence;
      }
      result.push({ kind: 'p', lines: [paragraph] });
    }
  }
  return result;
}

// Parse formatting once, then reveal only visible text. A partial **marker**
// never flashes on screen, and emoji stay intact across frames.
function compose(text: string, animate: boolean) {
  let length = 0;
  const times: number[] = [];
  const segmenter =
    animate && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('id', { granularity: 'grapheme' })
      : undefined;
  const paragraphs = blocks(text).map(({ kind, lines }) => ({
    kind,
    lines: lines.map((line) => {
      const start = length;
      const spans = line
        .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
        .filter(Boolean)
        .map((raw) => {
          const tag =
            raw.startsWith('**') && raw.endsWith('**')
              ? 'strong'
              : raw.startsWith('*') && raw.endsWith('*')
                ? 'em'
                : raw.startsWith('`') && raw.endsWith('`')
                  ? 'code'
                  : 'span';
          const size = tag === 'strong' ? 2 : tag === 'span' ? 0 : 1;
          const value = size ? raw.slice(size, -size) : raw;
          const offset = length;
          const chars = segmenter
            ? Array.from(segmenter.segment(value), (s) => s.segment)
            : Array.from(value);
          length += chars.length;
          if (animate)
            for (const ch of chars)
              times.push((times.at(-1) ?? 0) + (/[.!?]/.test(ch) ? 84 : /[,·]/.test(ch) ? 42 : 15));
          return { tag, chars, value, offset } as const;
        });
      if (animate && times.length) times[times.length - 1] += 55;
      return { spans, start };
    }),
  }));
  return { paragraphs, length, times };
}
export function ChatAnswer({
  text,
  animate = false,
  onDone,
}: {
  text: string;
  animate?: boolean;
  onDone?: () => void;
}) {
  const motion = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { paragraphs, length, times } = useMemo(() => compose(text, motion), [text, motion]);
  const [end, setEnd] = useState(() => (motion ? 0 : length));
  const typing = motion && end < length;
  useEffect(() => {
    if (!typing) {
      onDone?.();
      return;
    }
    let last = performance.now(),
      elapsed = 0;
    const speed = Math.max(1, (times.at(-1) ?? 0) / 4600);
    let frame: number,
      cursor = 0;
    function tick(now: number) {
      // Avoid jumping to the end after a throttled frame or a background tab.
      elapsed += Math.max(0, Math.min(80, now - last));
      last = now;
      while (cursor < length && times[cursor] <= elapsed * speed) cursor++;
      setEnd(cursor);
      if (cursor < length) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, typing, length, times, onDone]);
  const visible = typing ? end : length;
  const body = (
    <div className="hai-answer">
      {paragraphs.map(({ kind: Tag, lines }, i) => {
        if (lines[0].start >= visible) return null;
        if (Tag === 'table') {
          const splitCells = (line: (typeof lines)[number]) => {
            const cells: Array<Array<{ tag: 'strong' | 'em' | 'code' | 'span'; text: string }>> = [[]];
            for (const s of line.spans) {
              if (s.offset >= visible) break;
              const slice =
                s.offset + s.chars.length <= visible
                  ? s.value
                  : s.chars.slice(0, Math.max(0, visible - s.offset)).join('');
              const parts = slice.split('|');
              parts.forEach((part, idx) => {
                if (idx > 0) cells.push([]);
                if (part) cells[cells.length - 1].push({ tag: s.tag, text: part });
              });
            }
            return cells;
          };
          const renderCell = (
            parts: Array<{ tag: 'strong' | 'em' | 'code' | 'span'; text: string }> | undefined,
          ) => {
            if (!parts?.length) return null;
            return parts.map(({ tag: Style, text: val }, idx) => (
              <Style key={idx}>{idx === 0 ? val.trimStart() : idx === parts.length - 1 ? val.trimEnd() : val}</Style>
            ));
          };
          const rows = lines.map(splitCells);
          const columns = lines[0].spans
            .map((s) => s.value)
            .join('')
            .split('|');
          return (
            <div key={i} className="kila-table">
              <table>
                <thead>
                  <tr>
                    {columns.map((_, k) => (
                      <th key={k}>{renderCell(rows[0][k])}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(1).map(
                    (row, j) =>
                      lines[j + 1].start < visible && (
                        <tr key={j}>
                          {columns.map((_, k) => (
                            <td key={k}>{renderCell(row[k])}</td>
                          ))}
                        </tr>
                      ),
                  )}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <Tag key={i}>
            {lines.map(({ spans, start }, j) => {
              if (start >= visible) return null;
              const content = spans.map(({ tag: Style, chars, value, offset }, k) =>
                offset >= visible ? null : (
                  <Style key={k}>
                    {offset + chars.length <= visible
                      ? value
                      : chars.slice(0, visible - offset).join('')}
                  </Style>
                ),
              );
              return Tag === 'ul' || Tag === 'ol' ? <li key={j}>{content}</li> : content;
            })}
          </Tag>
        );
      })}
    </div>
  );
  return typing ? (
    <div className="hai-typing" aria-hidden="true">
      {body}
    </div>
  ) : (
    body
  );
}
