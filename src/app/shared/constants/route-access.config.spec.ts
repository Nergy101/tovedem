import { getRequiredRoles } from './route-access.config';

describe('route access option D', () => {
  it('allows beheer to open gallery routes', () => {
    const expected = ['admin', 'bestuur', 'beheer', 'commissie', 'lid'];

    expect(getRequiredRoles('galerij')).toEqual(expected);
    expect(getRequiredRoles('galerij/:folderId')).toEqual(expected);
  });

  it('allows beheer to open member administration', () => {
    expect(getRequiredRoles('beheer-leden')).toEqual([
      'admin',
      'bestuur',
      'beheer',
    ]);
  });

  it('leaves unrelated administration roles unchanged', () => {
    expect(getRequiredRoles('beheer-voorstellingen')).toEqual([
      'admin',
      'bestuur',
    ]);
  });
});
