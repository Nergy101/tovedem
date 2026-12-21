import { Groep } from '../../../models/domain/groep.model';
import { VoorstellingFolder } from '../../../models/domain/voorstelling-folder.model';
import {
  filterGalerijFolders,
  getGalerijTabGroupIds,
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
});
