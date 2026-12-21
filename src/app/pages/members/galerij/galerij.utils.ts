import { Groep } from '../../../models/domain/groep.model';
import { VoorstellingFolder } from '../../../models/domain/voorstelling-folder.model';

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
