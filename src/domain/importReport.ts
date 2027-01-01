import type { ContentProblem } from './importLimits';

export type PickedFile = {
  /** Only for display: never used as a path. */
  name: string;
  uri: string;
};

export type ImportRejection =
  | ContentProblem
  | { code: 'NO_SPACE' }
  | { code: 'DUPLICATE'; existingTitle: string }
  | { code: 'DAMAGED' }
  | { code: 'UNSUPPORTED_CODEC' }
  | { code: 'COPY_FAILED' }
  | { code: 'UNEXPECTED' };

export type ImportOutcome = { fileName: string } & (
  | { status: 'added'; sizeBytes: number; trackId: number }
  | { status: 'rejected'; rejection: ImportRejection }
);

export type ImportReport = {
  outcomes: ImportOutcome[];
};

export type ImportProgress = {
  doneCount: number;
  totalCount: number;
};

export type AddedFile = Extract<ImportOutcome, { status: 'added' }>;
export type RejectedFile = Extract<ImportOutcome, { status: 'rejected' }>;

export function addedFiles({ outcomes }: ImportReport): AddedFile[] {
  return outcomes.filter((outcome) => outcome.status === 'added');
}

export function rejectedFiles({ outcomes }: ImportReport): RejectedFile[] {
  return outcomes.filter((outcome) => outcome.status === 'rejected');
}

export function hasTooLargeFile(report: ImportReport): boolean {
  return rejectedFiles(report).some(({ rejection }) => rejection.code === 'TOO_LARGE');
}
