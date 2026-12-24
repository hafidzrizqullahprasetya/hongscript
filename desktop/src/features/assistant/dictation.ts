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

// Only a whole utterance controls the session. "Jeda makan siang" is a project request.
export function liveCommand(text: string) {
  const words = text.trim().toLowerCase().replace(/^[\s.,!?]+|[\s.,!?]+$/g, '')
    .replace(/^kila[, ]+/, '');
  if (!words || /^(?:\[.*\]|\(.*\))$/.test(words)) return 'silence';
  if (/^(?:stop|berhenti|akhiri|matikan)(?: kila live| sesi| mikrofon)?$/.test(words)) return 'end';
  if (/^(?:jeda|pause|jeda mikrofon)$/.test(words)) return 'pause';
  return 'command';
}

// Every capture delivers at most one command. A stopped or replaced session
// cannot submit a delayed result or restart the microphone.
export function liveTurn(
  preview: (text: string) => void,
  command: (text: string) => void,
  control: (action: 'pause' | 'end', error?: string) => void,
  again: () => void,
) {
  return dictation(preview, (text, error) => {
    if (error) return control('end', error);
    const kind = liveCommand(text);
    if (kind === 'pause' || kind === 'end') return control(kind);
    if (kind === 'command') command(text);
    again();
  });
}
