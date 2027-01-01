import type { CategoryNameProblem } from './domain/category';
import type { Collection, CollectionSummary } from './domain/collection';
import type { ImportRejection } from './domain/importReport';
import { formatClock, toClockTime } from './domain/time';

/** Every text shown to the user. The tone is described in design.md. */
export const STRINGS = {
  unknownArtist: 'Inconnu',
  restart: 'Relancer',
  back: 'Retour',
  close: 'Fermer',

  library: {
    title: 'Ma musique',
    import: 'Importer',
    openPlayer: 'Ouvrir le lecteur',
    emptyTitle: 'Ajoute ta première musique',
    emptyBody: 'Choisis des fichiers MP3, M4A, FLAC ou WAV sur ton téléphone.',
    trackCountLabel: (count: number) => (count > 1 ? 'morceaux' : 'morceau'),
    noTrack: 'Aucun morceau',
    missingFile: 'Fichier absent, réimporte-le',
    pickerFailed: 'Le choix des fichiers ne s’ouvre pas. Réessaie.',
    sections: {
      category: 'Catégories',
      genre: 'Genres',
      artist: 'Artistes',
      album: 'Albums',
    },
  },

  search: {
    open: 'Chercher dans ma musique',
    field: 'Titre, artiste ou album',
    clear: 'Effacer la recherche',
    hint: 'Écris un titre, un artiste ou un album. Les accents ne comptent pas.',
    noResult: (text: string) => `Rien pour “${text}” dans ta musique`,
    noResultAdvice: 'Essaie un seul mot, ou le début d’un mot.',
  },

  collection: {
    allTracks: 'Tous les morceaux',
    without: { genre: 'Sans genre', artist: 'Inconnu', album: 'Sans album' },
    play: {
      all: 'Tout lire',
      category: 'Lire la catégorie',
      genre: 'Lire le genre',
      artist: 'Lire l’artiste',
      album: 'Lire l’album',
    },
    playShuffled: 'Lire en aléatoire',
  },

  category: {
    create: 'Nouvelle catégorie',
    edit: 'Modifier',
    editTitle: 'Modifier la catégorie',
    name: 'Nom',
    namePreview: 'Nom de la catégorie',
    color: 'Couleur',
    colors: {
      green: 'Vert',
      orange: 'Orange',
      blue: 'Bleu',
      pink: 'Rose',
      yellow: 'Jaune',
      turquoise: 'Turquoise',
    },
    confirmCreation: 'Créer',
    save: 'Enregistrer',
    addTracks: 'Ajouter des morceaux',
    emptyTitle: 'Cette catégorie est vide',
    emptyBody: 'Ajoute des morceaux, ils restent aussi dans ta musique.',
    clear: 'Vider la catégorie',
    clearTitle: (name: string) => `Vider « ${name} » ?`,
    clearBody: (count: number) =>
      count > 1
        ? `Ses ${count} morceaux en sortent, mais ils restent dans ta musique.`
        : 'Son morceau en sort, mais il reste dans ta musique.',
    confirmClearing: 'Vider',
    remove: 'Supprimer la catégorie',
    removeTitle: (name: string) => `Supprimer « ${name} » ?`,
    removeBody: (count: number) =>
      count > 0
        ? `La catégorie disparaît. ${count > 1 ? `Ses ${count} morceaux restent` : 'Son morceau reste'} dans ta musique.`
        : 'La catégorie disparaît. Ta musique ne change pas.',
    confirmRemoval: 'Supprimer',
    keep: 'Annuler',
  },

  addTracks: {
    title: (categoryName: string) => `Ajouter à ${categoryName}`,
    noneChosen: 'Choisis des morceaux',
    confirm: (count: number) => `Ajouter ${count} ${count > 1 ? 'morceaux' : 'morceau'}`,
    nothingLeft: 'Tout est déjà dans cette catégorie',
    nothingLeftBody: 'Importe de la musique pour en ajouter d’autre.',
  },

  track: {
    options: (title: string) => `Options de ${title}`,
    currentOptions: 'Options du morceau',
    fileUnder: 'Ranger dans',
    takeOut: 'Retirer de cette catégorie',
    correct: 'Corriger',
    importAgain: 'Réimporter',
    missingFile:
      'Son fichier n’est plus dans l’app. Réimporte-le pour l’écouter, il garde son classement.',
    remove: 'Supprimer',
    removeTitle: (title: string) => `Supprimer « ${title} » ?`,
    removeBody:
      'Le morceau et son fichier sont effacés de l’app, et il quitte tes catégories. Le fichier d’origine, ailleurs sur ton téléphone, n’est pas touché.',
    keep: 'Annuler',
  },

  correction: {
    title: 'Corriger le morceau',
    fields: { title: 'Titre', artist: 'Artiste', album: 'Album', genre: 'Genre' },
    emptyField: { artist: 'Inconnu', album: 'Sans album', genre: 'Sans genre' },
    emptyTitle: 'Un morceau a besoin d’un titre. Écris-en un.',
    save: 'Enregistrer',
  },

  player: {
    close: 'Réduire le lecteur',
    openCategory: (name: string) => `Ouvrir la catégorie ${name}`,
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
    fileUnder: (count: number) =>
      count > 1 ? `Ranger les ${count} morceaux dans` : 'Ranger le morceau dans',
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

/** What is written on a tile, and at the top of its screen. */
export function collectionName({
  collection,
  name,
}: Pick<CollectionSummary, 'collection' | 'name'>): string {
  return name ?? nameOfUnnamed(collection);
}

function nameOfUnnamed({ type }: Collection): string {
  switch (type) {
    case 'genre':
    case 'artist':
    case 'album':
      return STRINGS.collection.without[type];
    default:
      return STRINGS.collection.allTracks;
  }
}

export function describeNameProblem(problem: CategoryNameProblem): string {
  switch (problem) {
    case 'EMPTY_NAME':
      return 'Une catégorie a besoin d’un nom. Écris-en un.';
    case 'NAME_TAKEN':
      return 'Tu as déjà une catégorie de ce nom. Choisis-en un autre.';
  }
}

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

/** For a whole list: "2 h 38", "38 min" or "45 s". */
export function formatTotalDuration(durationMs: number): string {
  const { hours, minutes, seconds } = toClockTime(durationMs);
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')}`;
  return minutes > 0 ? `${minutes} min` : `${seconds} s`;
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
