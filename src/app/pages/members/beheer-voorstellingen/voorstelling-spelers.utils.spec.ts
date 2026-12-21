import { Speler } from '../../../models/domain/speler.model';
import { Voorstelling } from '../../../models/domain/voorstelling.model';
import {
  appendSpelers,
  getBestaandeSpelers,
} from './voorstelling-spelers.utils';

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

function makeVoorstelling(
  overrides: Partial<Voorstelling> = {},
): Voorstelling {
  return {
    id: 'v1',
    ...overrides,
  } as Voorstelling;
}

describe('voorstelling-spelers.utils', () => {
  it('uses expanded players when editing an existing performance', () => {
    const expanded = [makeSpeler('p1', 'Piet')];
    const voorstelling = makeVoorstelling({
      spelers: ['p1'],
      expand: { spelers: expanded },
    });

    expect(getBestaandeSpelers(voorstelling, [])).toEqual(expanded);
  });

  it('maps stored player IDs to available player records', () => {
    const piet = makeSpeler('p1', 'Piet');
    const jan = makeSpeler('p2', 'Jan');
    const voorstelling = makeVoorstelling({
      spelers: ['p2', 'missing'],
    });

    expect(getBestaandeSpelers(voorstelling, [piet, jan])).toEqual([jan]);
  });

  it('writes every selected player to the form relation', () => {
    const formData = new FormData();
    const piet = makeSpeler('p1', 'Piet');
    const jan = makeSpeler('p2', 'Jan');

    appendSpelers(formData, [piet, jan]);

    expect(formData.getAll('spelers')).toEqual(['p1', 'p2']);
  });

  it('submits an explicit empty relation when all players are cleared', () => {
    const formData = new FormData();

    appendSpelers(formData, []);

    expect(formData.getAll('spelers')).toEqual(['']);
  });
});
