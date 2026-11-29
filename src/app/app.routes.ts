import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, Routes, UrlTree } from '@angular/router';
import type { BeheerTabblad } from './pages/members/beheer-tabbladen/beheer-tabbladen.component';
import { getRequiredRoles } from './shared/constants/route-access.config';
import { globalAdminGuard, loggedInGuard } from './shared/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/public/home/home.component').then(
        (m) => m.HomePaginaComponent,
      ),
  },
  {
    path: 'agenda',
    loadComponent: () =>
      import('./pages/public/agenda/agenda.component').then(
        (m) => m.AgendaComponent,
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/public/login/login.component').then(
        (m) => m.LoginComponent,
      ),
  },
  {
    path: 'signup',
    loadComponent: () =>
      import('./pages/public/signup/signup.component').then(
        (m) => m.SignupComponent,
      ),
  },
  {
    path: 'wachtwoord-vergeten',
    loadComponent: () =>
      import(
        './pages/public/wachtwoord-vergeten/wachtwoord-vergeten.component'
      ).then((m) => m.WachtwoordVergetenComponent),
  },
  {
    path: 'wachtwoord-reset',
    loadComponent: () =>
      import('./pages/public/wachtwoord-reset/wachtwoord-reset.component').then(
        (m) => m.WachtwoordResetComponent,
      ),
  },
  {
    path: 'groep/Tovedem',
    loadComponent: () =>
      import('./pages/public/groep/groep.component').then(
        (m) => m.GroepComponent,
      ),
  },
  {
    path: 'groep/Cloos',
    loadComponent: () =>
      import('./pages/public/groep/groep.component').then(
        (m) => m.GroepComponent,
      ),
  },
  {
    path: 'groep/Mejotos',
    loadComponent: () =>
      import('./pages/public/groep/groep.component').then(
        (m) => m.GroepComponent,
      ),
  },
  {
    path: 'reserveren',
    loadComponent: () =>
      import('./pages/public/reserveren/reserveer-formulier/reserveren.component').then(
        (m) => m.ReserverenComponent,
      ),
    // Zonder gekoppelde voorstelling (bijv. via QR-code tovedem.nl/reserveren)
    // terugsturen naar de hoofdpagina om daar een voorstelling te kiezen.
    canActivate: [
      (route: ActivatedRouteSnapshot): boolean | UrlTree =>
        route.queryParamMap.get('voorstellingId')
          ? true
          : inject(Router).createUrlTree(['/']),
    ],
  },
  {
    path: 'reservering-geslaagd',
    loadComponent: () =>
      import('./pages/public/reserveren/reservering-geslaagd/reservering-geslaagd.component').then(
        (m) => m.ReserveringGeslaagdComponent,
      ),
  },
  {
    path: 'steunen',
    loadComponent: () =>
      import('./pages/public/vriend-worden/vriend-worden.component').then(
        (m) => m.VriendWordenComponent,
      ),
  },
  {
    path: 'lid-worden',
    loadComponent: () =>
      import('./pages/public/lid-worden/lid-worden.component').then(
        (m) => m.LidWordenComponent,
      ),
  },
  {
    path: 'sinterklaas',
    loadComponent: () =>
      import('./pages/public/sinterklaas/sinterklaas.component').then(
        (m) => m.SinterklaasComponent,
      ),
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./pages/public/contact/contact.component').then(
        (m) => m.ContactComponent,
      ),
  },
  {
    path: 'privacy-beleid',
    loadComponent: () =>
      import('./pages/public/privacy-beleid/privacy-beleid.component').then(
        (m) => m.PrivacyBeleidComponent,
      ),
  },
  {
    path: 'profiel',
    loadComponent: () =>
      import('./pages/members/profiel/profiel.component').then(
        (m) => m.ProfielComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('profiel'))],
  },
  {
    path: 'beheer-reserveringen',
    loadComponent: () =>
      import('./pages/members/beheer-reserveringen/beheer-reserveringen.component').then(
        (m) => m.BeheerReserveringenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-reserveringen'))],
  },
  {
    path: 'kassa',
    loadComponent: () =>
      import('./pages/members/kassa/kassa.component').then(
        (m) => m.KassaComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('kassa'))],
  },
  {
    path: 'printen',
    loadComponent: () =>
      import('./pages/members/printen/printen.component').then(
        (m) => m.PrintenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('printen'))],
  },
  {
    path: 'reservering-aanpassen/:id/:guid',
    loadComponent: () =>
      import('./pages/public/reserveren/reservering-aanpassen/reservering-aanpassen.component').then(
        (m) => m.ReserveringAanpassenComponent,
      ),
    canActivate: [
      loggedInGuard(getRequiredRoles('reservering-aanpassen/:id/:guid')),
    ],
  },
  {
    path: 'beheer-voorstellingen',
    loadComponent: () =>
      import('./pages/members/beheer-voorstellingen/beheer-voorstellingen.component').then(
        (m) => m.BeheerVoorstellingenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-voorstellingen'))],
  },
  {
    path: 'beheer-leden',
    loadComponent: () =>
      import('./pages/members/beheer-tabbladen/beheer-tabbladen.component').then(
        (m) => m.BeheerTabbladenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-leden'))],
    data: {
      titel: 'Leden',
      tabbladen: [
      {
        id: 'leden',
        label: 'Leden',
        icon: 'diversity_3',
        laad: () =>
          import('./pages/members/beheer-leden/beheer-leden.component').then(
            (m) => m.BeheerLedenComponent,
          ),
      },
      {
        id: 'aanmeldingen',
        label: 'Aanmeldingen',
        icon: 'person_add',
        laad: () =>
          import('./pages/members/beheer-nieuwe-leden/beheer-nieuwe-leden.component').then(
            (m) => m.BeheerNieuweLedenComponent,
          ),
      },
      ] satisfies BeheerTabblad[],
    },
  },
  {
    path: 'beheer-spelers',
    loadComponent: () =>
      import('./pages/members/beheer-spelers/beheer-spelers.component').then(
        (m) => m.BeheerSpelersComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-spelers'))],
  },
  {
    path: 'beheer-mails',
    loadComponent: () =>
      import('./pages/members/beheer-tabbladen/beheer-tabbladen.component').then(
        (m) => m.BeheerTabbladenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-mails'))],
    data: {
      titel: 'Emails',
      tabbladen: [
      {
        id: 'emails',
        label: 'Emails',
        icon: 'mail',
        laad: () =>
          import('./pages/members/beheer-mails/beheer-mails.component').then(
            (m) => m.BeheerMailsComponent,
          ),
      },
      {
        id: 'mail-lijst',
        label: 'Mail lijst',
        icon: 'contact_mail',
        laad: () =>
          import('./pages/members/beheer-mail-lijst/beheer-mail-lijst.component').then(
            (m) => m.BeheerMailLijstComponent,
          ),
      },
      ] satisfies BeheerTabblad[],
    },
  },
  {
    path: 'beheer-sponsoren',
    loadComponent: () =>
      import('./pages/members/beheer-tabbladen/beheer-tabbladen.component').then(
        (m) => m.BeheerTabbladenComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-sponsoren'))],
    data: {
      titel: 'Sponsoren',
      tabbladen: [
      {
        id: 'sponsoren',
        label: 'Sponsoren',
        icon: 'favorite',
        laad: () =>
          import('./pages/members/beheer-sponsoren/beheer-sponsoren.component').then(
            (m) => m.BeheerSponsorenComponent,
          ),
      },
      {
        id: 'aanmeldingen',
        label: 'Vriend aanmeldingen',
        icon: 'how_to_reg',
        laad: () =>
          import('./pages/members/beheer-vrienden/beheer-vrienden.component').then(
            (m) => m.BeheerVriendenComponent,
          ),
      },
      ] satisfies BeheerTabblad[],
    },
  },
  {
    // Samengevoegd met /beheer-leden; oude links (bijv. in mails) blijven werken
    path: 'beheer-nieuwe-leden',
    redirectTo: () =>
      inject(Router).createUrlTree(['/beheer-leden'], {
        queryParams: { tab: 'aanmeldingen' },
      }),
  },
  {
    path: 'beheer-contact',
    loadComponent: () =>
      import('./pages/members/beheer-contact/beheer-contact.component').then(
        (m) => m.BeheerContactComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-contact'))],
  },
  {
    // Samengevoegd met /beheer-sponsoren; oude links (bijv. in mails) blijven werken
    path: 'beheer-vrienden',
    redirectTo: () =>
      inject(Router).createUrlTree(['/beheer-sponsoren'], {
        queryParams: { tab: 'aanmeldingen' },
      }),
  },
  {
    // Samengevoegd met /beheer-mails; oude links (bijv. in mails) blijven werken
    path: 'beheer-mail-lijst',
    redirectTo: () =>
      inject(Router).createUrlTree(['/beheer-mails'], {
        queryParams: { tab: 'mail-lijst' },
      }),
  },
  {
    path: 'beheer-nieuwsbrief/:id',
    loadComponent: () =>
      import('./pages/members/beheer-nieuwsbrief/beheer-nieuwsbrief.component').then(
        (m) => m.BeheerNieuwsbriefComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-nieuwsbrief/:id'))],
  },
  {
    path: 'productie-info/Tovedem',
    loadComponent: () =>
      import('./pages/members/productie-info/productie-info.component').then(
        (m) => m.ProductieInfoComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('productie-info/Tovedem'))],
  },
  {
    path: 'productie-info/Cloos',
    loadComponent: () =>
      import('./pages/members/productie-info/productie-info.component').then(
        (m) => m.ProductieInfoComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('productie-info/Cloos'))],
  },
  {
    path: 'productie-info/Mejotos',
    loadComponent: () =>
      import('./pages/members/productie-info/productie-info.component').then(
        (m) => m.ProductieInfoComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('productie-info/Mejotos'))],
  },
  {
    path: 'commissie-sinterklaas',
    loadComponent: () =>
      import('./pages/members/commissie-sinterklaas/commissie-sinterklaas.component').then(
        (m) => m.CommissieSinterklaasComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('commissie-sinterklaas'))],
  },
  {
    path: 'lees-commissie',
    loadComponent: () =>
      import('./pages/members/lees-commissie/lees-commissie.component').then(
        (m) => m.LeesCommissieComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('lees-commissie'))],
  },
  {
    path: 'galerij',
    loadComponent: () =>
      import('./pages/members/galerij/galerij.component').then(
        (m) => m.GalerijComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('galerij'))],
  },
  {
    path: 'galerij/:folderId',
    loadComponent: () =>
      import('./pages/members/galerij/folder-detail/folder-detail.component').then(
        (m) => m.FolderDetailComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('galerij/:folderId'))],
  },
  {
    path: 'beheer-nieuws',
    loadComponent: () =>
      import('./pages/members/beheer-nieuws/beheer-nieuws.component').then(
        (m) => m.BeheerNieuwsComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('beheer-nieuws'))],
  },
  {
    path: 'algemene-informatie',
    loadComponent: () =>
      import('./pages/members/algemene-informatie/algemene-informatie.component').then(
        (m) => m.AlgemeneInformatieComponent,
      ),
    canActivate: [loggedInGuard(getRequiredRoles('algemene-informatie'))],
  },
  {
    path: 'developers/rol-overzicht',
    loadComponent: () =>
      import('./pages/developers/rol-overzicht/rol-overzicht.component').then(
        (m) => m.RolOverzichtComponent,
      ),
    canActivate: [globalAdminGuard()],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/public/niet-gevonden/niet-gevonden.component').then(
        (m) => m.NietGevondenComponent,
      ),
  },
];
