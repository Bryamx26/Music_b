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
  | { code: 'COPY_FAILED' }
  | { code: 'UNEXPECTED' };

/** Measures for risks R1 and R2 of docs/06-technologies.md. `null` when the step was not reached. */
export type ImportTimings = {
  hashMs: number | null;
  metadataMs: number | null;
};

export type ImportOutcome = { fileName: string; timings: ImportTimings } & (
  { status: 'added'; sizeBytes: number } | { status: 'rejected'; rejection: ImportRejection }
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
