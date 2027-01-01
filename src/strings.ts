import type { CatalogProblem, CatalogStyle } from './domain/catalog';
import type { CategoryNameProblem } from './domain/category';
import type { Collection, CollectionSummary } from './domain/collection';
import type { DownloadProblem, DownloadState } from './domain/download';
import type { ImportRejection } from './domain/importReport';
import { formatClock, toClockTime } from './domain/time';
import { licenseCode } from './domain/webLinks';

const BYTES_PER_MEGABYTE = 1_000_000;
const BYTES_PER_GIGABYTE = 1_000_000_000;

const RESERVE_NOTE =
  'L’app laisse toujours 1\u00A0Go libre pour que ton téléphone fonctionne bien.';

/** For each limit in megabytes: MP3 at 320 kbit/s, FLAC at about 900. */
const LISTENING_TIMES: Record<number, string | undefined> = {
  50: 'Environ 20 min de MP3.',
  100: 'Environ 40 min de MP3, ou 15 min de FLAC.',
  200: 'Environ 1 h 20 de MP3, ou 30 min de FLAC.',
  500: 'Environ 3 h 25 de MP3, ou 1 h 15 de FLAC.',
};

/** Every text shown to the user. The tone is described in design.md. */
export const STRINGS = {
  unknownArtist: 'Inconnu',
  restart: 'Relancer',
  back: 'Retour',
  close: 'Fermer',
  retry: 'Réessayer',
  linkFailed: 'Aucun navigateur ne s’ouvre. Installe ou active un navigateur, puis réessaie.',

  tabs: { library: 'Ma musique', catalog: 'Catalogue', settings: 'Réglages' },

  library: {
    title: 'Ma musique',
    import: 'Importer',
    openPlayer: 'Ouvrir le lecteur',
    emptyTitle: 'Ajoute ta première musique',
    emptyBody: 'Choisis des fichiers MP3, M4A, FLAC ou WAV sur ton téléphone.',
    openCatalog: 'Ouvrir le catalogue',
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
    searchCatalog: 'Chercher dans le catalogue',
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
    title: 'Réglages',
    freeSpace: 'Espace libre',
    /** "Go sur 128", or "Mo sur 128 Go": the unit is only written twice when it changes. */
    freeSpaceUnit: (unit: string, totalBytes: number) =>
      `${unit} sur ${formatSize(totalBytes).replace(new RegExp(` ${unit}$`), '')}`,
    usedSpace: (usedBytes: number, musicBytes: number) =>
      `${formatSize(usedBytes)} utilisés, dont ${formatSize(musicBytes)} de musique`,
    spaceNote: (musicBytes: number) =>
      musicBytes > 0 ? `Ta musique prend ${formatSize(musicBytes)}. ${RESERVE_NOTE}` : RESERVE_NOTE,
    maxFileSize: 'Poids maximum d’un fichier, en Mo',
    megabytes: (count: number) => `${count} mégaoctets`,
    limitNote: (limitBytes: number) =>
      `${LISTENING_TIMES[countMegabytes(limitBytes)] ?? ''} Baisser la limite ne supprime rien.`.trim(),
    credits: 'Crédits et licences des morceaux',
    battery: 'La musique se coupe écran éteint ?',
    privacy:
      'Quand tu utilises le catalogue, Internet Archive voit ton adresse IP et tes recherches, comme si tu visitais son site.',
    version: (version: string) => `Version ${version}`,
  },

  battery: {
    explanation: [
      'Certains téléphones arrêtent les apps pour économiser la batterie, même pendant la lecture.',
      'Dans les réglages Android de l’app, touche «\u00A0Batterie\u00A0», parfois nommé «\u00A0Utilisation de la batterie\u00A0», puis choisis «\u00A0Sans restriction\u00A0».',
    ],
    openSettings: 'Ouvrir les réglages Android',
  },

  credits: {
    title: 'Crédits et licences',
    intro:
      'Ces morceaux viennent d’Internet Archive. Leurs auteurs les partagent sous ces licences.',
    album: 'Page de l’album',
    albumLabel: (title: string) => `Page de l’album de ${title}`,
    licenseLabel: (license: string, title: string) => `Licence ${license} de ${title}`,
    emptyTitle: 'Aucun morceau du catalogue',
    emptyBody: 'Ceux que tu télécharges apparaîtront ici, avec leur auteur et leur licence.',
  },

  catalog: {
    title: 'Catalogue',
    subtitle: 'Musique libre, hébergée par Internet Archive',
    field: 'Titre, artiste ou style',
    stylesHeading: 'Ou touche un style',
    styles: {
      ambient: 'Ambient',
      jazz: 'Jazz',
      electronic: 'Électro',
      rock: 'Rock',
      'hip-hop': 'Hip-hop',
      classical: 'Classique',
    } satisfies Record<CatalogStyle, string>,
    albumCount: (count: number) => `${formatCount(count)} ${count > 1 ? 'albums' : 'album'}`,
    loading: 'Recherche en cours',
    noResult: (text: string) => `Rien pour “${text}” dans le catalogue`,
    noResultAdvice: 'Essaie un seul mot, ou un style en anglais.',
    openLibrary: 'Ouvrir ma musique',
  },

  album: {
    title: 'Album',
    loading: 'Ouverture de l’album',
    license: (license: string) => `Licence ${license}`,
    downloadAll: (bytes: number) => `Télécharger l’album, ${formatMegabytes(bytes)}`,
    cancelAll: 'Annuler les téléchargements',
    allThere: 'Tout l’album est dans ta musique.',
    restTooLarge: 'Ce qui reste dépasse ta limite.',
    inLibrary: 'dans ta musique',
    queued: 'En attente',
    download: (title: string) => `Télécharger ${title}`,
    cancel: (title: string) => `Annuler le téléchargement de ${title}`,
    retry: (title: string) => `Réessayer de télécharger ${title}`,
    changeLimit: 'Limite',
    limitTitle: 'Change ta limite',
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

export function describeTooLarge(sizeBytes: number, limitBytes: number): string {
  return `${formatMegabytes(sizeBytes)}, ta limite est de ${formatMegabytes(limitBytes)}`;
}

export function describeRejection(rejection: ImportRejection): string {
  switch (rejection.code) {
    case 'TOO_LARGE':
      return describeTooLarge(rejection.sizeBytes, rejection.limitBytes);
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

export function describeCatalogProblem(problem: CatalogProblem): string {
  switch (problem.code) {
    case 'OFFLINE':
      return 'Pas de connexion. Ta musique reste disponible.';
    case 'NOT_RESPONDING':
      return 'Le catalogue ne répond pas. Réessaie dans un moment.';
    case 'TOO_MANY_REQUESTS':
      return describePause(problem.retryAfterMs);
    case 'GONE':
      return 'Cet album n’est plus disponible.';
  }
}

export function describeDownloadProblem(problem: DownloadProblem): string {
  switch (problem.code) {
    case 'INTERRUPTED':
      return 'Téléchargement interrompu.';
    case 'INCOMPLETE':
      return 'Fichier reçu incomplet.';
    case 'DAMAGED':
    case 'UNSUPPORTED_FORMAT':
      return 'Fichier abîmé dans le catalogue, lecture impossible.';
    case 'UNSUPPORTED_CODEC':
      return 'Fichier en ALAC, qu’Android ne lit pas partout.';
    case 'COPY_FAILED':
    case 'UNEXPECTED':
      return 'Téléchargement impossible. Réessaie.';
    case 'TOO_LARGE':
    case 'NO_SPACE':
    case 'DUPLICATE':
      return describeRejection(problem);
    default:
      return describeCatalogProblem(problem);
  }
}

/** What a download is doing, under the title of its track. */
export function describeDownload(state: DownloadState, sizeBytes: number): string {
  switch (state.status) {
    case 'queued':
      return `${STRINGS.album.queued}, ${formatMegabytes(sizeBytes)}`;
    case 'running': {
      const { receivedBytes } = state;
      const percent = Math.floor((receivedBytes / sizeBytes) * 100);
      const receivedMegabytes = Math.floor(receivedBytes / BYTES_PER_MEGABYTE);
      return `${percent} % reçus, ${receivedMegabytes} Mo sur ${countMegabytes(sizeBytes)}`;
    }
    case 'paused':
      return describePause(state.retryAfterMs);
    case 'failed':
      return describeDownloadProblem(state.problem);
  }
}

function describePause(durationMs: number): string {
  const seconds = Math.ceil(durationMs / 1000);
  const wait = seconds <= 120 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
  return `Trop de demandes. Reprise dans ${wait}.`;
}

/** "CC BY-NC-SA 4.0" */
export function licenseName(licenseUrl: string): string {
  return licenseCode(licenseUrl) ?? 'Creative Commons';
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
  return Math.ceil(bytes / BYTES_PER_MEGABYTE);
}

/** For a space rather than a file: "850 Mo", "3,2 Go" or "128 Go". */
export function formatSize(bytes: number): string {
  if (bytes < BYTES_PER_GIGABYTE) return formatMegabytes(bytes);
  const gigabytes = bytes / BYTES_PER_GIGABYTE;
  const rounded = gigabytes < 10 ? gigabytes.toFixed(1).replace('.0', '') : gigabytes.toFixed(0);
  return `${rounded.replace('.', ',')} Go`;
}

/** The main number of the settings. Rounded down: no space is promised that is not there. */
export function splitFreeSpace(bytes: number): { value: string; unit: string; label: string } {
  const isSmall = bytes < BYTES_PER_GIGABYTE;
  const count = Math.floor(bytes / (isSmall ? BYTES_PER_MEGABYTE : BYTES_PER_GIGABYTE));
  return {
    value: String(count),
    unit: isSmall ? 'Mo' : 'Go',
    label: countOf(count, isSmall ? 'mégaoctet' : 'gigaoctet'),
  };
}

/** "16 866", with a space that never breaks. */
export function formatCount(count: number): string {
  return String(count).replace(/\B(?=(\d{3})+$)/g, '\u00A0');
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
