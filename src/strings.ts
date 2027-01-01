import type { ImportRejection } from './domain/importReport';
import { formatClock, toClockTime } from './domain/time';

/** Every text shown to the user. The tone is described in design.md. */
export const STRINGS = {
  unknownArtist: 'Inconnu',
  restart: 'Relancer',

  library: {
    title: 'Ma musique',
    import: 'Importer',
    openPlayer: 'Ouvrir le lecteur',
    emptyTitle: 'Ajoute ta première musique',
    emptyBody: 'Choisis des fichiers MP3, M4A, FLAC ou WAV sur ton téléphone.',
    trackCountLabel: (count: number) => (count > 1 ? 'morceaux' : 'morceau'),
    missingFile: 'Fichier absent, réimporte-le',
    pickerFailed: 'Le choix des fichiers ne s’ouvre pas. Réessaie.',
  },

  player: {
    close: 'Réduire le lecteur',
    play: 'Lire',
    pause: 'Mettre en pause',
    previous: 'Morceau précédent',
    next: 'Morceau suivant',
    shuffle: 'Lecture aléatoire',
    repeat: {
      off: 'Répétition : désactivée',
      all: 'Répétition : toute la liste',
      one: 'Répétition : ce morceau',
    },
    position: 'Position dans le morceau',
    totalTime: (durationMs: number) => `sur ${formatClock(durationMs)}`,
  },

  importReport: {
    runningTitle: 'Import en cours',
    doneTitle: 'Import terminé',
    progress: (doneCount: number, totalCount: number) => `${doneCount} sur ${totalCount}`,
    keepOpen: 'Garde l’app ouverte jusqu’à la fin.',
    addedLabel: (count: number) => (count > 1 ? 'morceaux ajoutés' : 'morceau ajouté'),
    rejectedLabel: (count: number) => (count > 1 ? 'fichiers écartés' : 'fichier écarté'),
    rejectedHeading: 'Fichiers écartés',
    originalsKept: (freeableBytes: number) =>
      `Tes fichiers d’origine sont toujours à leur place. Garde-les en sauvegarde, ou supprime-les pour libérer ${formatMegabytes(freeableBytes)}.`,
    importAgain: (limitBytes: number) =>
      `Tu peux réimporter un fichier de ${formatMegabytes(limitBytes)} au plus.`,
    finish: 'Terminer',
  },

  settings: {
    maxFileSize: 'Poids maximum d’un fichier, en Mo',
    megabytes: (count: number) => `${count} mégaoctets`,
  },

  failure: {
    startupTitle: 'Ta musique ne s’ouvre pas',
    startupBody: 'Tes morceaux n’ont pas été touchés. Relance l’ouverture.',
    screenTitle: 'Cet écran a rencontré un problème',
    screenBody: 'La musique n’est pas coupée. Relance l’écran.',
  },
} as const;

export function describeRejection(rejection: ImportRejection): string {
  switch (rejection.code) {
    case 'TOO_LARGE':
      return `${formatMegabytes(rejection.sizeBytes)}, ta limite est de ${formatMegabytes(rejection.limitBytes)}`;
    case 'UNSUPPORTED_FORMAT':
      return 'Format non pris en charge. Choisis un MP3, M4A, FLAC ou WAV.';
    case 'NO_SPACE':
      return 'Plus assez de place : 1 Go doit rester libre. Libère de l’espace, puis réessaie.';
    case 'DUPLICATE':
      return `Déjà dans ta musique : ${rejection.existingTitle}`;
    case 'DAMAGED':
      return 'Fichier abîmé, lecture impossible';
    case 'UNSUPPORTED_CODEC':
      return 'Ce fichier est en ALAC, qu’Android ne lit pas partout. Convertis-le en FLAC ou en AAC.';
    case 'COPY_FAILED':
      return 'Copie impossible. Enregistre d’abord le fichier sur ton téléphone.';
    case 'UNEXPECTED':
      return 'Import impossible. Réessaie.';
  }
}

/** One message for all of them: they can follow each other faster than anyone reads. */
export function describeSkippedTracks([firstTitle, ...otherTitles]: readonly string[]): string {
  switch (otherTitles.length) {
    case 0:
      return `« ${firstTitle} » est illisible, morceau passé`;
    case 1:
      return `« ${firstTitle} » et un autre morceau illisible ont été passés`;
    default:
      return `« ${firstTitle} » et ${otherTitles.length} autres morceaux illisibles ont été passés`;
  }
}

export function formatMegabytes(bytes: number): string {
  return `${countMegabytes(bytes)} Mo`;
}

/** Rounded up, so that a file just above the limit never looks equal to it. */
export function countMegabytes(bytes: number): number {
  return Math.ceil(bytes / 1_000_000);
}

/** For screen readers: "3 minutes 58 secondes". */
export function speakDuration(durationMs: number): string {
  const { hours, minutes, seconds } = toClockTime(durationMs);
  const parts = [
    hours > 0 && countOf(hours, 'heure'),
    minutes > 0 && countOf(minutes, 'minute'),
    (seconds > 0 || (hours === 0 && minutes === 0)) && countOf(seconds, 'seconde'),
  ];
  return parts.filter(Boolean).join(' ');
}

export function speakPosition(positionMs: number, durationMs: number): string {
  return `${speakDuration(positionMs)} sur ${speakDuration(durationMs)}`;
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count > 1 ? 's' : ''}`;
}
