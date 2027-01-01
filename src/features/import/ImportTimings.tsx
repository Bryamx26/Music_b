import type { ImportOutcome } from '@/domain/importReport';
import { STRINGS } from '@/strings';
import { Panel } from '@/ui/Panel';

/** Test builds only: how long the phone takes, for risk R2 of docs/06-technologies.md. */
export function ImportTimings({ outcomes }: { outcomes: readonly ImportOutcome[] }) {
  return (
    <Panel
      heading={STRINGS.importReport.timingsHeading}
      items={outcomes.map(({ fileName, timings }) => ({
        title: fileName,
        detail: STRINGS.importReport.timings(
          formatMeasure(timings.hashMs),
          formatMeasure(timings.metadataMs),
        ),
      }))}
    />
  );
}

function formatMeasure(durationMs: number | null): string {
  return durationMs === null ? STRINGS.importReport.notMeasured : `${Math.round(durationMs)} ms`;
}
