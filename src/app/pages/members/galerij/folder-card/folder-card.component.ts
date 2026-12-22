import { Component, computed, inject, input, output } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { VoorstellingFolder } from '../../../../models/domain/voorstelling-folder.model';
import { PocketbaseService } from '../../../../shared/services/pocketbase.service';
import {
  getFolderFilenames,
  getFolderImages,
  isMp4Filename,
} from '../galerij.utils';

@Component({
  selector: 'app-folder-card',
  imports: [MatCardModule, MatIconModule],
  templateUrl: './folder-card.component.html',
  styleUrl: './folder-card.component.scss',
})
export class FolderCardComponent {
  folder = input.required<VoorstellingFolder>();
  fileToken = input<string | null>(null);
  // Only show the photos behind the cover once all album covers have loaded
  showStack = input(false);
  coverLoaded = output<void>();

  private client = inject(PocketbaseService);
  private router = inject(Router);

  // Get first 3 photos for the stack effect (only the cover until showStack)
  stackPhotos = computed(() => {
    const fotos = getFolderImages(this.folder());
    return fotos.slice(0, this.showStack() ? 3 : 1);
  });

  hasPhotos = computed(() => this.stackPhotos().length > 0);
  hasVideos = computed(() =>
    getFolderFilenames(this.folder()).some((filename) =>
      isMp4Filename(filename)
    )
  );

  photoCount = computed(() => getFolderFilenames(this.folder()).length);

  getPhotoUrl(filename: string, _index: number): string {
    const token = this.fileToken();
    if (!token) return 'assets/Place-Holder-Image.jpg';

    return this.client.directClient.files.getURL(this.folder(), filename, {
      token,
      thumb: '200x150',
    });
  }

  navigateToFolder(): void {
    this.router.navigate(['/galerij', this.folder().id]);
  }
}
