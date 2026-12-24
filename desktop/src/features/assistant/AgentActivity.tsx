import { useMemo } from 'react';
import { fieldChanges } from '../../domain/agent/agentChanges';
import type { Result } from '../../domain/agent/agentPlan';

export function AgentActivity({ result, fresh }: { result: Result; fresh: boolean }) {
  const changes = useMemo(() => fieldChanges(result), [result]);
  if (!changes.length) return null;
  return (
    <details className="hai-activity" open={fresh && changes.length <= 8}>
      <summary aria-description="Bandingkan nilai di draf aktif dengan usulan sebelum menerapkan.">
        Pratinjau isian ({changes.length})
      </summary>
      <dl>
        {changes.map(({ title, label, before, after }, index) => (
          <div key={index}>
            <dt>
              {title} · {label}
            </dt>
            <dd>
              {before && (
                <>
                  <del>{before}</del> →{' '}
                </>
              )}
              <strong>{after || 'Kosong'}</strong>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
