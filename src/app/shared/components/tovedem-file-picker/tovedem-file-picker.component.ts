import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { ToastrService } from '../../services/toastr.service';
import { FilePreviewModel } from './file-preview.model';

@Component({
  selector: 'app-tovedem-file-picker',
  imports: [MatIcon],
  templateUrl: './tovedem-file-picker.component.html',
  styleUrl: './tovedem-file-picker.component.scss',
})
export class TovedemFilePickerComponent {
  private readonly toastr = inject(ToastrService);

  /** Toegestane extensies (zonder punt). */
  @Input() fileExtensions: string[] = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
  /** Maximale bestandsgrootte in MB. */
  @Input() fileMaxSize = 10;

  @Output()
  fileUploaded = new EventEmitter<FilePreviewModel>();

  readonly dragOver = signal(false);
  private readonly fileInput =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  get accept(): string {
    return this.fileExtensions.map((ext) => `.${ext}`).join(',');
  }

  openPicker(): void {
    this.fileInput().nativeElement.click();
  }

  onInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.handleFiles(input.files);
    // Reset zodat hetzelfde bestand opnieuw gekozen kan worden
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    this.handleFiles(event.dataTransfer?.files ?? null);
  }

  private handleFiles(files: FileList | null): void {
    const file = files?.[0];
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!this.fileExtensions.includes(extension)) {
      this.toastr.error(
        `Alleen ${this.fileExtensions.join(', ')} bestanden zijn toegestaan.`,
        'Ongeldig bestandstype'
      );
      return;
    }

    if (file.size > this.fileMaxSize * 1024 * 1024) {
      this.toastr.error(
        `Het bestand mag maximaal ${this.fileMaxSize} MB zijn.`,
        'Bestand te groot'
      );
      return;
    }

    this.fileUploaded.emit({ file, fileName: file.name });
  }
}
