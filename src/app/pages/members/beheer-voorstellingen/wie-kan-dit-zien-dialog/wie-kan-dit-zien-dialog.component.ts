import { Component, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Gebruiker } from '../../../../models/domain/gebruiker.model';
import { Groep } from '../../../../models/domain/groep.model';
import { Rol } from '../../../../models/domain/rol.model';
import { Speler } from '../../../../models/domain/speler.model';
import { Voorstelling } from '../../../../models/domain/voorstelling.model';
import { VoorstellingFolder } from '../../../../models/domain/voorstelling-folder.model';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state.component';
import { ErrorService } from '../../../../shared/services/error.service';
import { PocketbaseService } from '../../../../shared/services/pocketbase.service';
import { ToastrService } from '../../../../shared/services/toastr.service';
import {
  bepaalWieKanDitZien,
  GebruikerToegang,
} from './wie-kan-dit-zien.utils';

interface DialogData {
  voorstelling: Voorstelling;
}

@Component({
  selector: 'app-wie-kan-dit-zien-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    EmptyStateComponent,
  ],
  templateUrl: './wie-kan-dit-zien-dialog.component.html',
  styleUrl: './wie-kan-dit-zien-dialog.component.scss',
})
export class WieKanDitZienDialogComponent implements OnInit {
  data: DialogData = inject(MAT_DIALOG_DATA);
  private client = inject(PocketbaseService);
  private toastr = inject(ToastrService);
  private errorService = inject(ErrorService);

  loading = signal(true);
  album = signal<VoorstellingFolder | null>(null);
  toegang = signal<GebruikerToegang[]>([]);
  warning = signal<string | null>(null);
  loadError = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const folders = await this.client.directClient
        .collection('voorstellingen_folders')
        .getFullList({
          filter: this.client.directClient.filter(
            'voorstelling = {:voorstellingId}',
            { voorstellingId: this.data.voorstelling.id },
          ),
        });

      if (folders.length === 0) {
        return;
      }

      if (folders.length > 1) {
        this.warning.set(
          'Meer dan één album is aan deze voorstelling gekoppeld. Het eerste album wordt gebruikt.',
        );
      }
      this.album.set(folders[0] as unknown as VoorstellingFolder);

      const [users, groepen, rollen, spelers] = await Promise.all([
        this.client.directClient.collection('users').getFullList<Gebruiker>({
          expand: 'rollen,groep,speler',
        }),
        this.client.directClient.collection('groepen').getFullList<Groep>(),
        this.client.directClient.collection('rollen').getFullList<Rol>(),
        this.client.directClient.collection('spelers').getFullList<Speler>(),
      ]);

      this.toegang.set(
        bepaalWieKanDitZien(
          this.data.voorstelling,
          users,
          groepen,
          rollen,
          spelers,
        ),
      );
    } catch (error) {
      const message = this.errorService.getErrorMessage(
        error,
        'Toegang laden',
      );
      this.loadError.set(message);
      this.toastr.error(message, 'Fout');
    } finally {
      this.loading.set(false);
    }
  }
}
