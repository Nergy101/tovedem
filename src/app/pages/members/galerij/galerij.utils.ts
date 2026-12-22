import { Groep } from '../../../models/domain/groep.model';
import { VoorstellingFolder } from '../../../models/domain/voorstelling-folder.model';

export const GALERIJ_FILE_FIELDS = [
  'fotos',
  'fotos_2',
  'fotos_3',
  'fotos_4',
  'fotos_5',
] as const;
export const GALERIJ_FILES_PER_FIELD = 99;
export const GALERIJ_MAX_FILES =
  GALERIJ_FILE_FIELDS.length * GALERIJ_FILES_PER_FIELD;

const IMAGE_FILENAME_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.bmp',
  '.heic',
  '.heif',
  '.tif',
  '.tiff',
]);

export interface GalerijFileMetadata {
  name: string;
  type: string;
}

export type GalerijTab = 'alle' | 'tovedem' | 'cloos' | 'mejotos';
export type GalerijTabGroupIds = Record<GalerijTab, string>;

const TAB_BY_NORMALIZED_GROUP: Record<
  string,
  Exclude<GalerijTab, 'alle'>
> = {
  tovedem: 'tovedem',
  cloos: 'cloos',
  mejotos: 'mejotos',
};

export function normalizeGroepNaam(naam: string): string {
  return naam.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function getGalerijTabGroupIds(
  groepen: Groep[],
): GalerijTabGroupIds {
  const ids: GalerijTabGroupIds = {
    alle: '',
    tovedem: '',
    cloos: '',
    mejotos: '',
  };

  for (const groep of groepen) {
    const tab = TAB_BY_NORMALIZED_GROUP[normalizeGroepNaam(groep.naam)];
    if (tab) {
      ids[tab] = groep.id;
    }
  }

  return ids;
}

export function filterGalerijFolders(
  folders: VoorstellingFolder[],
  tab: GalerijTab,
  groupIds: GalerijTabGroupIds,
): VoorstellingFolder[] {
  if (tab === 'alle') {
    return folders;
  }

  const groupId = groupIds[tab];
  if (!groupId) {
    return [];
  }

  return folders.filter(
    (folder) => folder.expand?.voorstelling?.groep === groupId,
  );
}

export function getFolderFilenames(
  folder: VoorstellingFolder | null | undefined,
): string[] {
  if (!folder) return [];
  return GALERIJ_FILE_FIELDS.flatMap((field) => folder[field] ?? []);
}

export function isMp4Filename(filename: string): boolean {
  return /\.mp4$/i.test(filename);
}

/** The existing columns are photo columns; MP4 is the only added non-image type. */
export function getFolderImages(
  folder: VoorstellingFolder | null | undefined,
): string[] {
  return getFolderFilenames(folder).filter(
    (filename) => !isMp4Filename(filename),
  );
}

function sanitizeDownloadPart(
  value: string | number | null | undefined,
): string {
  return String(value ?? '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '');
}

/** Build the compact download name using the 1-based gallery position. */
export function getDownloadFilename(
  folder: VoorstellingFolder,
  filename: string,
  galleryIndex: number,
): string {
  const group = folder.expand?.voorstelling?.expand?.groep?.naam ?? '';
  const title = folder.expand?.voorstelling?.titel || folder.naam;
  const extensionIndex = filename.lastIndexOf('.');
  const extension = extensionIndex > 0 ? filename.slice(extensionIndex) : '';
  const index = Number.isFinite(galleryIndex)
    ? Math.max(1, Math.trunc(galleryIndex))
    : 1;
  const base = [folder.jaar, group, title]
    .map((part) => sanitizeDownloadPart(part))
    .join('');

  return `${base}_${sanitizeDownloadPart(index)}${extension ? sanitizeDownloadPart(extension) : ''}`;
}

export function isMp4File(file: GalerijFileMetadata): boolean {
  const mimeType = file.type.split(';', 1)[0].trim().toLowerCase();
  return mimeType === 'video/mp4' || isMp4Filename(file.name);
}

export function getGalleryUploadFilename(file: GalerijFileMetadata): string {
  return isMp4File(file) && !isMp4Filename(file.name)
    ? `${file.name}.mp4`
    : file.name;
}

export function isSupportedGalleryUpload(file: GalerijFileMetadata): boolean {
  if (isMp4File(file)) return true;

  const mimeType = file.type.toLowerCase();
  if (mimeType.startsWith('video/')) return false;
  if (mimeType.startsWith('image/')) return true;

  const extensionIndex = file.name.lastIndexOf('.');
  if (extensionIndex === -1) return false;
  return IMAGE_FILENAME_EXTENSIONS.has(
    file.name.slice(extensionIndex).toLowerCase(),
  );
}
