import { MAX_COVER_BYTES, type CatalogAlbumDetails } from '../domain/catalog';
import { detectPicture } from '../domain/picture';
import type { Artwork, Catalog, FileDownloader, FileStore } from '../domain/ports';

export type CoverFinder = {
  /** `null` when there is none, or when it does not come: a track is worth more than its cover. */
  find(album: CatalogAlbumDetails): Promise<Artwork | null>;
};

export type CoverFinderDependencies = {
  catalog: Catalog;
  downloader: FileDownloader;
  files: FileStore;
};

export function createCoverFinder(dependencies: CoverFinderDependencies): CoverFinder {
  const { catalog, downloader, files } = dependencies;
  /** The tracks of an album follow each other: its cover is only downloaded once. */
  let latest: { albumId: string; cover: Promise<Artwork | null> } | null = null;

  async function search({ id, coverFileName }: CatalogAlbumDetails): Promise<Artwork | null> {
    const ownCover = coverFileName && (await receive(catalog.fileUrl(id, coverFileName)));
    return ownCover || receive(catalog.cover(id).uri);
  }

  async function receive(url: string): Promise<Artwork | null> {
    const path = files.newTmpPath();
    try {
      const { signal } = new AbortController();
      const received = await downloader.download({ url, path, maxBytes: MAX_COVER_BYTES, signal });
      if (!received.ok) return null;
      const bytes = await files.read(path);
      const extension = detectPicture(bytes);
      return extension && { bytes, extension };
    } catch {
      return null;
    } finally {
      files.remove(path);
    }
  }

  return {
    async find(album) {
      if (latest?.albumId !== album.id) latest = { albumId: album.id, cover: search(album) };
      const { cover } = latest;
      const artwork = await cover;
      // The next track may have more luck.
      if (!artwork && latest?.cover === cover) latest = null;
      return artwork;
    },
  };
}
