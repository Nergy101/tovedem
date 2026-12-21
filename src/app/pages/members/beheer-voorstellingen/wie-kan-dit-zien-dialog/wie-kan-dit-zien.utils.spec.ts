import { Gebruiker } from '../../../../models/domain/gebruiker.model';
import { Groep } from '../../../../models/domain/groep.model';
import { Rol } from '../../../../models/domain/rol.model';
import { Speler } from '../../../../models/domain/speler.model';
import { Voorstelling } from '../../../../models/domain/voorstelling.model';
import { bepaalWieKanDitZien } from './wie-kan-dit-zien.utils';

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

function makeRol(id: string, rol: string): Rol {
  return {
    id,
    collectionId: 'rollen',
    collectionName: 'rollen',
    created: '',
    updated: '',
    rol,
  } as Rol;
}

function makeSpeler(id: string, naam: string): Speler {
  return {
    id,
    collectionId: 'spelers',
    collectionName: 'spelers',
    created: '',
    updated: '',
    naam,
  } as Speler;
}

function makeGebruiker(overrides: Partial<Gebruiker> = {}): Gebruiker {
  return {
    id: 'user',
    username: 'user',
    email: 'user@example.com',
    name: 'User',
    rollen: [],
    ...overrides,
  } as Gebruiker;
}

function makeVoorstelling(
  overrides: Partial<Voorstelling> = {},
): Voorstelling {
  return {
    id: 'v1',
    titel: 'Testvoorstelling',
    groep: 'm1',
    spelers: [],
    ...overrides,
  } as Voorstelling;
}

describe('bepaalWieKanDitZien', () => {
  const groepen = [
    makeGroep('t1', 'Tovedem'),
    makeGroep('c1', 'Cloos'),
    makeGroep('m1', "Mejoto's"),
  ];
  const rollen = [
    makeRol('r-admin', 'admin'),
    makeRol('r-bestuur', 'bestuur'),
    makeRol('r-beheer', 'beheer'),
    makeRol('r-lid', 'lid'),
  ];
  const spelers = [makeSpeler('p1', 'Piet'), makeSpeler('p2', 'Jan')];

  it('grants adult albums only to adult group members or privileged users', () => {
    const voorstelling = makeVoorstelling({ groep: 't1' });
    const adult = makeGebruiker({
      id: 'adult',
      name: 'Adult',
      groep: 'c1',
      rollen: ['r-lid'],
    });
    const youth = makeGebruiker({
      id: 'youth',
      name: 'Youth',
      groep: 'm1',
      rollen: ['r-lid'],
      galerij_voorstellingen: ['v1'],
    });
    const admin = makeGebruiker({
      id: 'admin',
      name: 'Admin',
      groep: 'm1',
      rollen: ['r-admin'],
    });

    const result = bepaalWieKanDitZien(
      voorstelling,
      [adult, youth, admin],
      groepen,
      rollen,
      spelers,
    );

    expect(result.map((entry) => entry.gebruiker.id)).toContain('adult');
    expect(result.map((entry) => entry.gebruiker.id)).toContain('admin');
    expect(result.map((entry) => entry.gebruiker.id)).not.toContain('youth');
    expect(
      result.find((entry) => entry.gebruiker.id === 'adult')?.redenen,
    ).toContain(
      'Volwassen lid: gebruikersgroep Cloos; albumgroep Tovedem',
    );
    expect(
      result.find((entry) => entry.gebruiker.id === 'admin')?.redenen,
    ).toContain('Beheerdersrol: admin');
  });

  it('grants Mejotos albums through player and manual performance relations', () => {
    const voorstelling = makeVoorstelling({ spelers: ['p1'] });
    const player = makeGebruiker({
      id: 'player',
      name: 'Player',
      groep: 'm1',
      speler: 'p1',
      rollen: ['r-lid'],
      galerij_voorstellingen: ['v1'],
    });
    const parent = makeGebruiker({
      id: 'parent',
      name: 'Parent',
      groep: 't1',
      rollen: ['r-lid'],
      galerij_voorstellingen: ['v1'],
    });
    const other = makeGebruiker({
      id: 'other',
      name: 'Other',
      groep: 'm1',
      speler: 'p2',
      rollen: ['r-lid'],
      galerij_voorstellingen: ['other-performance'],
    });

    const result = bepaalWieKanDitZien(
      voorstelling,
      [player, parent, other],
      groepen,
      rollen,
      spelers,
    );

    expect(result.map((entry) => entry.gebruiker.id)).toContain('player');
    expect(result.map((entry) => entry.gebruiker.id)).toContain('parent');
    expect(result.map((entry) => entry.gebruiker.id)).not.toContain('other');
    const playerEntry = result.find(
      (entry) => entry.gebruiker.id === 'player',
    );
    expect(playerEntry?.redenen).toContain(
      'Speler: users.speler staat in de spelerslijst van deze voorstelling',
    );
    expect(playerEntry?.redenen).toContain(
      'Handmatig: galerij_voorstellingen bevat deze voorstelling',
    );
    expect(
      result.find((entry) => entry.gebruiker.id === 'parent')?.redenen,
    ).toContain(
      'Handmatig: galerij_voorstellingen bevat deze voorstelling',
    );
  });

  it('uses expanded players when the raw player relation is empty', () => {
    const voorstelling = makeVoorstelling({
      spelers: [],
      expand: { spelers: [spelers[0]] },
    });
    const player = makeGebruiker({
      id: 'player',
      speler: 'p1',
      rollen: ['r-lid'],
    });

    const result = bepaalWieKanDitZien(
      voorstelling,
      [player],
      groepen,
      rollen,
      spelers,
    );

    expect(result.length).toBe(1);
    expect(result[0].gebruiker.id).toBe('player');
  });

  it('maps raw role IDs and includes privileged users for unknown album groups', () => {
    const voorstelling = makeVoorstelling({ groep: 'unknown' });
    const admin = makeGebruiker({
      id: 'admin',
      rollen: ['r-beheer'],
    });
    const adult = makeGebruiker({
      id: 'adult',
      groep: 't1',
      rollen: ['r-lid'],
      galerij_voorstellingen: ['v1'],
    });

    const result = bepaalWieKanDitZien(
      voorstelling,
      [admin, adult],
      groepen,
      rollen,
      spelers,
    );

    expect(result.map((entry) => entry.gebruiker.id)).toEqual(['admin']);
    expect(result[0].redenen).toContain('Beheerdersrol: beheer');
  });
});
