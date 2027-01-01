import type { RejectedFile } from '@/domain/importReport';
import { STRINGS, describeRejection } from '@/strings';
import { Panel } from '@/ui/Panel';
import { colors } from '@/ui/theme';

export function RejectedFiles({ files }: { files: readonly RejectedFile[] }) {
  return (
    <Panel
      heading={STRINGS.importReport.rejectedHeading}
      items={files.map(({ fileName, rejection }) => ({
        title: fileName,
        detail: describeRejection(rejection),
        // A duplicate is not a problem: the track is there.
        detailColor: rejection.code === 'DUPLICATE' ? colors.gray : colors.alert,
      }))}
    />
  );
}
