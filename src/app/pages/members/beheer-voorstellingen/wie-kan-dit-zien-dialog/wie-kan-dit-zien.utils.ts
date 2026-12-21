import { Gebruiker } from '../../../../models/domain/gebruiker.model';
import { Groep } from '../../../../models/domain/groep.model';
import { Rol } from '../../../../models/domain/rol.model';
import { Speler } from '../../../../models/domain/speler.model';
import { Voorstelling } from '../../../../models/domain/voorstelling.model';
import { getGalerijTabGroupIds } from '../../galerij/galerij.utils';
import { getBestaandeSpelers } from '../voorstelling-spelers.utils';

export interface GebruikerToegang {
  gebruiker: Gebruiker;
  redenen: string[];
}

const PRIVILEGED_ROLES = new Set(['admin', 'bestuur', 'beheer']);

function getRoleNames(
  gebruiker: Gebruiker,
  rollenNamen: Map<string, string>,
): string[] {
  const expandedRoles = gebruiker.expand?.rollen as Rol[] | undefined;
  if (expandedRoles?.length) {
    return expandedRoles.map((rol) => rol.rol);
  }

  return (gebruiker.rollen ?? [])
    .map((id) => rollenNamen.get(id))
    .filter((rol): rol is string => !!rol);
}

export function bepaalWieKanDitZien(
  voorstelling: Voorstelling,
  users: Gebruiker[],
  groepen: Groep[],
  rollen: Rol[],
  spelers: Speler[],
): GebruikerToegang[] {
  const groupIds = getGalerijTabGroupIds(groepen);
  const adultGroupIds = new Set(
    [groupIds.tovedem, groupIds.cloos].filter((id): id is string => !!id),
  );
  const mejotosGroupId = groupIds.mejotos;
  const albumGroupId = voorstelling.groep;
  const isAdultAlbum = adultGroupIds.has(albumGroupId);
  const isMejotosAlbum =
    !!mejotosGroupId && albumGroupId === mejotosGroupId;
  const spelerIds = new Set(
    getBestaandeSpelers(voorstelling, spelers).map(
      (speler) => speler.id,
    ),
  );
  const groepNamen = new Map(
    groepen.map((groep) => [groep.id, groep.naam]),
  );
  const rollenNamen = new Map(rollen.map((rol) => [rol.id, rol.rol]));

  return users
    .map((gebruiker) => {
      const redenen: string[] = [];
      const privilegedRoles = [
        ...new Set(
          getRoleNames(gebruiker, rollenNamen).filter((rol) =>
            PRIVILEGED_ROLES.has(rol),
          ),
        ),
      ];
      if (privilegedRoles.length > 0) {
        redenen.push(`Beheerdersrol: ${privilegedRoles.join(', ')}`);
      }

      const gebruikerGroepId =
        gebruiker.groep ?? gebruiker.expand?.groep?.id;
      if (
        isAdultAlbum &&
        gebruikerGroepId &&
        adultGroupIds.has(gebruikerGroepId)
      ) {
        const gebruikerGroep =
          groepNamen.get(gebruikerGroepId) ?? gebruikerGroepId;
        const albumGroep = groepNamen.get(albumGroupId) ?? albumGroupId;
        redenen.push(
          `Volwassen lid: gebruikersgroep ${gebruikerGroep}; albumgroep ${albumGroep}`,
        );
      }

      if (isMejotosAlbum) {
        const gebruikerSpelerId =
          gebruiker.speler ?? gebruiker.expand?.speler?.id;
        if (gebruikerSpelerId && spelerIds.has(gebruikerSpelerId)) {
          redenen.push(
            'Speler: users.speler staat in de spelerslijst van deze voorstelling',
          );
        }
        if (gebruiker.galerij_voorstellingen?.includes(voorstelling.id)) {
          redenen.push(
            'Handmatig: galerij_voorstellingen bevat deze voorstelling',
          );
        }
      }

      return { gebruiker, redenen };
    })
    .filter((entry) => entry.redenen.length > 0)
    .sort((a, b) =>
      (a.gebruiker.name || a.gebruiker.username).localeCompare(
        b.gebruiker.name || b.gebruiker.username,
        'nl',
      ),
    );
}
