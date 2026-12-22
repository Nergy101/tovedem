import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { VoorstellingFolder } from '../../../../../models/domain/voorstelling-folder.model';
import { PocketbaseService } from '../../../../../shared/services/pocketbase.service';
import { ToastrService } from '../../../../../shared/services/toastr.service';
import { downloadFile } from '../../../../../shared/utils/download.util';
import { getDownloadFilename, isMp4Filename } from '../../galerij.utils';

export interface FolderPhotoPreviewData {
  folder: VoorstellingFolder;
  filename: string;
  fileToken: string | null;
  currentIndex: number;
  fotos: string[];
}

@Component({
  selector: 'app-folder-photo-preview-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatIconModule,
  ],
  templateUrl: './folder-photo-preview-dialog.component.html',
  styleUrl: './folder-photo-preview-dialog.component.scss',
})
export class FolderPhotoPreviewDialogComponent implements OnDestroy {
  @ViewChild('videoPlayer') videoPlayer?: ElementRef<HTMLVideoElement>;

  dialogRef = inject(MatDialogRef<FolderPhotoPreviewDialogComponent>);
  data: FolderPhotoPreviewData = inject(MAT_DIALOG_DATA);
  client = inject(PocketbaseService);
  toastr = inject(ToastrService);
  currentIndex = signal(this.data.currentIndex);
  currentFilename = signal(
    this.data.fotos[this.data.currentIndex] ?? this.data.filename,
  );
  loading = signal(true);
  loadError = signal(false);
  isVideo = computed(() => isMp4Filename(this.currentFilename()));

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    // Let the native video controls handle playback keys while a video is open.
    if (
      this.isVideo() &&
      (event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'Enter')
    ) {
      return;
    }

    if (event.key === 'ArrowLeft') {
      this.onLeftArrowDown();
    } else if (event.key === 'ArrowRight') {
      this.onRightArrowDown();
    } else if (event.key === 'Escape') {
      this.onEscapeDown();
    } else if (event.key === 'Enter') {
      this.onEnterDown();
    }
  }

  onEnterDown(): void {
    if (!this.loading() && !this.loadError()) {
      void this.downloadMedia();
    }
  }

  onEscapeDown(): void {
    this.pauseVideo();
    this.dialogRef.close();
  }

  onLeftArrowDown(): void {
    if (!this.loading() && this.hasPrevious) {
      this.showPhoto(this.currentIndex() - 1);
    }
  }

  onRightArrowDown(): void {
    if (!this.loading() && this.hasNext) {
      this.showPhoto(this.currentIndex() + 1);
    }
  }

  getFileUrl(): string {
    return this.getFileUrlFor(this.currentFilename());
  }

  private getFileUrlFor(filename: string): string {
    if (!this.data.fileToken) return 'assets/Place-Holder-Image.jpg';
    return this.client.directClient.files.getURL(
      this.data.folder,
      filename,
      {
        token: this.data.fileToken,
      },
    );
  }

  get hasPrevious(): boolean {
    return this.currentIndex() > 0;
  }

  get hasNext(): boolean {
    return this.currentIndex() < this.data.fotos.length - 1;
  }

  private showPhoto(index: number): void {
    if (
      index < 0 ||
      index >= this.data.fotos.length ||
      index === this.currentIndex()
    ) {
      return;
    }

    this.pauseVideo();
    this.currentIndex.set(index);
    this.currentFilename.set(this.data.fotos[index]);
    this.loading.set(true);
    this.loadError.set(false);
    this.prefetchPhoto(index + 1);
    this.prefetchPhoto(index - 1);
  }

  private prefetchPhoto(index: number): void {
    const filename = this.data.fotos[index];
    if (!filename || isMp4Filename(filename)) return;

    const url = this.getFileUrlFor(filename);
    if (url === 'assets/Place-Holder-Image.jpg') return;

    const image = new Image();
    image.src = url;
  }

  async downloadMedia(): Promise<void> {
    try {
      await downloadFile(
        this.getFileUrl(),
        getDownloadFilename(
          this.data.folder,
          this.currentFilename(),
          this.currentIndex() + 1
        )
      );
    } catch (error) {
      console.error('Error downloading media:', error);
      this.toastr.error('Download mislukt. Probeer het opnieuw.');
    }
  }

  onMediaLoaded(): void {
    this.loading.set(false);
    this.loadError.set(false);
  }

  onMediaError(): void {
    this.loading.set(false);
    this.loadError.set(true);
  }

  private pauseVideo(): void {
    this.videoPlayer?.nativeElement.pause();
  }

  ngOnDestroy(): void {
    this.pauseVideo();
  }
}
