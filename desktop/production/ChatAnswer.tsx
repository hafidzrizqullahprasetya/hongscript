import { useEffect, useMemo, useState } from 'react';

type Block = { kind: 'h3' | 'h4' | 'p' | 'ul' | 'ol'; lines: string[] };

// Only a small subset of Markdown is displayed. Project fields and AI output
// always remain React text, including any links, markup or code from the model.
function blocks(text: string) {
  const result: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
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
  // The panel owns text pacing. Reduced motion controls spatial effects separately.
  const motion = animate;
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
