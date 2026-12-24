type Result = { isFinal: boolean; 0?: { transcript: string } };

// Web Speech sends the entire current hypothesis each time, including revisions.
export function transcript(results: ArrayLike<Result>) {
  const lines = Array.from(results);
  return {
    text: lines.map((row) => row[0]?.transcript.trim()).filter(Boolean).join(' '),
    done: lines.length > 0 && lines.every((row) => row.isFinal),
  };
}

export function dictation(
  preview: (text: string) => void,
  complete: (text: string, error: string) => void,
) {
  let closed = false;
  return {
    accept({ text, done, error }: { text: string; done: boolean; error?: boolean }) {
      if (closed) return;
      if (!done && !error) {
        preview(text);
        return;
      }
      closed = true;
      complete(error ? '' : text.trim(), error ? text : '');
    },
    cancel() {
      closed = true;
    },
  };
}
