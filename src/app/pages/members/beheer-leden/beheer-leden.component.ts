
import {
  Component,
  OnInit,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { Title } from '@angular/platform-browser';
import { ToastrService } from '../../../shared/services/toastr.service';
import { debounceTime, lastValueFrom, tap } from 'rxjs';
import { Gebruiker } from '../../../models/domain/gebruiker.model';
import { Rol } from '../../../models/domain/rol.model';
import { AuthService } from '../../../shared/services/auth.service';
import { PocketbaseService } from '../../../shared/services/pocketbase.service';
import { GebruikerCreateEditDialogComponent } from './gebruiker-create-edit-dialog/gebruiker-create-edit-dialog.component';
import { GalerijToegangDialogComponent } from './galerij-toegang-dialog/galerij-toegang-dialog.component';
import { ConfirmatieDialogComponent } from '../../../shared/components/confirmatie-dialog/confirmatie-dialog.component';
import { ThemeService } from '../../../shared/services/theme.service';
import { MatCardModule } from '@angular/material/card';
import { SkeletonGroupComponent } from '../../../shared/components/skeleton/skeleton-group.component';

@Component({
  selector: 'app-beheer-leden',
  imports: [
    MatIconModule,
    MatButtonModule,
    FormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatMenuModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatCardModule,
    SkeletonGroupComponent,
],
  templateUrl: './beheer-leden.component.html',
  styleUrl: './beheer-leden.component.scss',
})
export class BeheerLedenComponent implements OnInit {
  loading = signal(false);

  gebruikers: WritableSignal<Gebruiker[] | null> = signal(null);
  rollen = signal<Rol[]>([]);

  client = inject(PocketbaseService);
  authService = inject(AuthService);
  dialog = inject(MatDialog);
  toastr = inject(ToastrService);
  themeService = inject(ThemeService);
  titleService = inject(Title);

  searching = signal(false);
  searchTerm = signal('');
  searchTerm$ = toObservable(this.searchTerm);

  pageIndex = signal(0);
  pageSize = signal(10);

  /** Gebruikers gesorteerd op Naam, daarna op Email. */
  sortedGebruikers = computed(() => {
    const lijst = this.gebruikers() ?? [];
    return [...lijst].sort(
      (a, b) =>
        (a.name ?? '').localeCompare(b.name ?? '', 'nl') ||
        (a.email ?? '').localeCompare(b.email ?? '', 'nl')
    );
  });

  /** Huidige pagina van de gesorteerde lijst. */
  pagedGebruikers = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sortedGebruikers().slice(start, start + this.pageSize());
  });

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  constructor() {
    this.titleService.setTitle('Tovedem - Beheer - Leden');

    this.searchTerm$
      .pipe(
        tap(() => this.searching.set(true)),
        debounceTime(500),
        takeUntilDestroyed()
      )
      .subscribe(async (newSearchTerm: string) => {
        if (!newSearchTerm || newSearchTerm == '') {
          this.gebruikers.set(
            await this.client.directClient.collection('users').getFullList({
              expand: 'rollen,groep,speler',
            })
          );
        } else {
          this.gebruikers.set(
            await this.client.directClient.collection('users').getFullList({
              expand: 'rollen,groep,speler',
              filter: this.client.directClient.filter(
                'email ~ {:search} || username ~ {:search} || name ~ {:search}',
                {
                  search: newSearchTerm,
                }
              ),
            })
          );
        }

        this.pageIndex.set(0);
        this.searching.set(false);
      });
  }

  async ngOnInit(): Promise<void> {
    const [gebruikers, rollen] = await Promise.all([
      this.client.directClient.collection('users').getFullList({
        expand: 'rollen,groep,speler',
      }),
      this.authService.isGlobalAdmin
        ? this.client.directClient.collection('rollen').getFullList<Rol>()
        : Promise.resolve([]),
    ]);
    this.gebruikers.set(gebruikers as unknown as Gebruiker[]);
    this.rollen.set(rollen);
  }


  onSearchTermChanged(newValue: string): void {
    this.searchTerm.set(newValue);
  }

  isHuidigeGebruiker(gebruikerId: string): boolean {
    return gebruikerId == this.authService.userData()?.id;
  }

  async openCreateDialog(): Promise<void> {
    const dialogRef = this.dialog.open(GebruikerCreateEditDialogComponent, {
      data: { existingGebruiker: null },
      hasBackdrop: true,
      minWidth: '50vw',
    });

    const created: Gebruiker = await lastValueFrom(dialogRef.afterClosed());

    if (created) {
      this.toastr.success(`Gebruiker ${created.username} aangemaakt.`);
      await this.ngOnInit();
    }
  }

  async openEditDialog(gebruiker: Gebruiker): Promise<void> {
    const dialogRef = this.dialog.open(GebruikerCreateEditDialogComponent, {
      data: { existingGebruiker: gebruiker },
      hasBackdrop: true,
      minWidth: '50vw',
    });

    const edited: Gebruiker = await lastValueFrom(dialogRef.afterClosed());

    if (edited) {
      this.toastr.success(`Gebruiker ${edited.username} aangepast.`);
      await this.ngOnInit();
    }
  }

  async updateRollen(gebruiker: Gebruiker, event: MatSelectChange): Promise<void> {
    if (!this.authService.isGlobalAdmin) return;

    const previousRollen = [...(gebruiker.rollen ?? [])];
    const nieuweRollen = (event.value ?? []) as string[];

    try {
      await this.client.directClient.collection('users').update(gebruiker.id, {
        rollen: nieuweRollen,
      });

      const geselecteerdeRollen = this.rollen().filter((rol) =>
        nieuweRollen.includes(rol.id),
      );
      this.gebruikers.update((lijst) =>
        lijst!.map((g) =>
          g.id === gebruiker.id
            ? {
                ...g,
                rollen: nieuweRollen,
                expand: { ...g.expand, rollen: geselecteerdeRollen },
              }
            : g,
        ),
      );
      this.toastr.success('Rollen bijgewerkt.');
    } catch (error) {
      event.source.value = previousRollen;
      console.error('Error updating roles:', error);
      this.toastr.error('Fout bij het bijwerken van de rollen');
    }
  }

  async openGalerijToegangDialog(gebruiker: Gebruiker): Promise<void> {
    const dialogRef = this.dialog.open(GalerijToegangDialogComponent, {
      data: gebruiker,
      hasBackdrop: true,
      minWidth: '50vw',
    });

    const updated: Gebruiker = await lastValueFrom(dialogRef.afterClosed());

    if (updated) {
      this.toastr.success(
        `Galerij toegang voor ${gebruiker.username} opgeslagen.`
      );
      this.gebruikers.update((lijst) =>
        lijst!.map((g) =>
          g.id === gebruiker.id
            ? { ...g, galerij_voorstellingen: updated.galerij_voorstellingen }
            : g
        )
      );
    }
  }

  async delete(id: string): Promise<void> {
    const dialogRef = this.dialog.open(ConfirmatieDialogComponent, {
      data: {
        title: 'Gebruiker verwijderen',
        message: 'Weet je zeker dat je de gebruiker wilt verwijderen?',
      },
    });

    const dialogResult = await lastValueFrom(dialogRef.afterClosed());

    if (!dialogResult) return;

    this.loading.set(true);

    if (await this.client.delete('users', id)) {
      this.gebruikers.update((x) => x!.filter((y: Gebruiker) => y.id != id));
    }

    this.loading.set(false);
  }

  getPrimaryTintColor(): string {
    // Primary blue (#7db3e8) with 0.3 opacity for consistency
    return 'rgba(125, 179, 232, 0.3)';
  }
}
