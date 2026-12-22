import { Groep } from '../../../models/domain/groep.model';
import { VoorstellingFolder } from '../../../models/domain/voorstelling-folder.model';
import {
  filterGalerijFolders,
  getDownloadFilename,
  getFolderFilenames,
  getFolderImages,
  getGalerijTabGroupIds,
  getGalleryUploadFilename,
  isMp4File,
  isMp4Filename,
  isSupportedGalleryUpload,
} from './galerij.utils';

function makeGroep(id: string, naam: string): Groep {
  return {
    id,
    collectionId: 'groepen',
    collectionName: 'groepen',
    created: '',
    updated: '',
    naam,
  } as Groep;
}

function makeFolder(id: string, groepId: string): VoorstellingFolder {
  return {
    id,
    collectionId: 'folders',
    collectionName: 'voorstellingen_folders',
    created: '',
    updated: '',
    naam: id,
    jaar: 2026,
    fotos: [],
    expand: {
      voorstelling: {
        groep: groepId,
      },
    },
  } as unknown as VoorstellingFolder;
}

describe('galerij.utils', () => {
  const groepen = [
    makeGroep('t1', 'Tovedem'),
    makeGroep('c1', 'Cloos'),
    makeGroep('m1', "Mejoto's"),
  ];

  it('resolves tabs to stable group IDs, including the Mejotos spelling', () => {
    expect(getGalerijTabGroupIds(groepen)).toEqual({
      alle: '',
      tovedem: 't1',
      cloos: 'c1',
      mejotos: 'm1',
    });
  });

  it('filters albums by the performance group relation ID', () => {
    const folders = [
      makeFolder('tovedem-album', 't1'),
      makeFolder('cloos-album', 'c1'),
      makeFolder('mejotos-album', 'm1'),
    ];
    const ids = getGalerijTabGroupIds(groepen);

    expect(
      filterGalerijFolders(folders, 'tovedem', ids).map((folder) => folder.id),
    ).toEqual(['tovedem-album']);
    expect(
      filterGalerijFolders(folders, 'mejotos', ids).map((folder) => folder.id),
    ).toEqual(['mejotos-album']);
  });

  it('returns no group albums when the group ID is not available', () => {
    const folders = [makeFolder('album', 'unknown')];

    expect(
      filterGalerijFolders(folders, 'tovedem', getGalerijTabGroupIds([])),
    ).toEqual([]);
  });

  it('returns every album for the all tab', () => {
    const folders = [makeFolder('one', 't1'), makeFolder('two', 'm1')];

    expect(
      filterGalerijFolders(folders, 'alle', getGalerijTabGroupIds(groepen)),
    ).toBe(folders);
  });

  it('flattens every media column and separates MP4s from images', () => {
    const folder = makeFolder('mixed', 't1');
    folder.fotos = ['one.jpg', 'movie.mp4'];
    folder.fotos_2 = ['two.JPG'];
    folder.fotos_3 = ['clip.MP4'];
    folder.fotos_4 = ['three.png'];
    folder.fotos_5 = ['last.webp'];

    expect(getFolderFilenames(folder)).toEqual([
      'one.jpg',
      'movie.mp4',
      'two.JPG',
      'clip.MP4',
      'three.png',
      'last.webp',
    ]);
    expect(getFolderImages(folder)).toEqual([
      'one.jpg',
      'two.JPG',
      'three.png',
      'last.webp',
    ]);
    expect(isMp4Filename('clip.MP4')).toBe(true);
    expect(isMp4Filename('clip.mp4.backup')).toBe(false);
    expect(getFolderFilenames(null)).toEqual([]);
  });

  it('accepts images and MP4 uploads but rejects other videos and files', () => {
    expect(
      isMp4File({ name: 'movie.bin', type: 'video/mp4; codecs=avc1' })
    ).toBe(true);
    expect(isMp4File({ name: 'movie.MP4', type: '' })).toBe(true);
    expect(
      getGalleryUploadFilename({ name: 'movie', type: 'video/mp4' })
    ).toBe('movie.mp4');
    expect(
      getGalleryUploadFilename({ name: 'photo.jpg', type: 'image/jpeg' })
    ).toBe('photo.jpg');
    expect(
      isSupportedGalleryUpload({ name: 'photo.jpg', type: '' })
    ).toBe(true);
    expect(
      isSupportedGalleryUpload({ name: 'photo.png', type: 'image/png' })
    ).toBe(true);
    expect(
      isSupportedGalleryUpload({ name: 'movie.webm', type: 'video/webm' })
    ).toBe(false);
    expect(
      isSupportedGalleryUpload({ name: 'notes.txt', type: 'text/plain' })
    ).toBe(false);
  });

  it('builds compact download names for photos and videos', () => {
    const folder = makeFolder('download', 't1');
    folder.naam = 'Fallback titel';
    folder.expand = {
      voorstelling: {
        titel: 'De Vrek',
        expand: { groep: makeGroep('t1', 'Tovedem/Cloos') },
      },
    } as unknown as VoorstellingFolder['expand'];

    expect(getDownloadFilename(folder, 'photo.jpg', 1)).toBe(
      '2026Tovedem_CloosDeVrek_1.jpg'
    );
    expect(getDownloadFilename(folder, 'movie.mp4', 2)).toBe(
      '2026Tovedem_CloosDeVrek_2.mp4'
    );
  });

  it('uses the album title when performance metadata is unavailable', () => {
    const folder = makeFolder('download', 't1');
    folder.naam = 'Fallback titel';
    folder.expand = undefined;

    expect(getDownloadFilename(folder, 'photo.png', 3)).toBe(
      '2026Fallbacktitel_3.png'
    );
  });
});
