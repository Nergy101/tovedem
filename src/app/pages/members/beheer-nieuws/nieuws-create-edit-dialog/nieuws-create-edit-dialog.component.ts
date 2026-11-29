import {
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MAT_DATE_LOCALE,
  provideNativeDateAdapter,
} from '@angular/material/core';
import {
  MatDatepicker,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import { FilePreviewModel } from '../../../../shared/components/tovedem-file-picker/file-preview.model';
import { QuillModule } from 'ngx-quill';
import { Nieuws } from '../../../../models/domain/nieuws.model';
import { ImagePickerWithPreviewComponent } from '../../../../shared/components/image-picker-with-preview/image-picker-with-preview.component';
import { PocketbaseService } from '../../../../shared/services/pocketbase.service';
import { DateTimeService } from '../../../../shared/services/datetime.service';

@Component({
  selector: 'app-nieuws-create-edit-dialog',
  imports: [
    MatDatepickerModule,
    MatButton,
    MatIconButton,
    MatIcon,
    MatDialogModule,
    MatInputModule,
    FormsModule,
    MatFormField,
    MatDatepicker,
    MatInput,
    QuillModule,
    ImagePickerWithPreviewComponent,
  ],
  providers: [
    provideNativeDateAdapter(),
    { provide: MAT_DATE_LOCALE, useValue: 'nl-NL' },
  ],
  templateUrl: './nieuws-create-edit-dialog.component.html',
  styleUrl: './nieuws-create-edit-dialog.component.scss',
})
export class NieuwsCreateEditDialogComponent implements OnInit {
  titel?: string;
  inhoud?: string;
  publishDate?: Date;
  archiveDate?: Date;
  afbeelding?: FilePreviewModel;

  loading = signal(false);

  modules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      ['blockquote', 'code-block'],
      [{ header: 1 }, { header: 2 }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      [{ script: 'sub' }, { script: 'super' }],
      [{ indent: '-1' }, { indent: '+1' }],
      [{ direction: 'rtl' }],
      [{ size: ['small', false, 'large', 'huge'] }],
      [{ header: [1, 2, 3, 4, 5, 6, false] }],
      [{ color: [] }, { background: [] }],
      [{ font: [] }],
      [{ align: [] }],
      ['clean'],
    ],
  };

  client = inject(PocketbaseService).client;
  dateTimeService = inject(DateTimeService);
  dialogRef = inject(MatDialogRef<NieuwsCreateEditDialogComponent>);
  existingNieuwsData: { existingNieuws: Nieuws | null } =
    inject(MAT_DIALOG_DATA);
  existingNieuws?: Nieuws;

  constructor() {
    // Update preview URL when afbeelding changes
    // We need to watch afbeelding, but since it's not a signal, we'll use a different approach
    // We'll update it in onFileUploaded instead
  }

  async ngOnInit(): Promise<void> {
    this.existingNieuws = this.existingNieuwsData?.existingNieuws || undefined;

    if (this.existingNieuws) {
      this.titel = this.existingNieuws.titel;
      this.inhoud = this.existingNieuws.inhoud;
      // Convert UTC dates from PocketBase to Amsterdam local time for display
      const publishDateAmsterdam = this.existingNieuws.publishDate
        ? this.dateTimeService.toAmsterdamTime(this.existingNieuws.publishDate)
        : null;
      const archiveDateAmsterdam = this.existingNieuws.archiveDate
        ? this.dateTimeService.toAmsterdamTime(this.existingNieuws.archiveDate)
        : null;

      this.publishDate = publishDateAmsterdam?.toJSDate();
      this.archiveDate = archiveDateAmsterdam?.toJSDate();
    }
  }

  async submit(): Promise<void> {
    this.loading.set(true);

    const nieuws = {
      titel: this.titel,
      inhoud: this.inhoud,
      publishDate: undefined,
      archiveDate: undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;

    // Convert Amsterdam local time (user input) to UTC for storage
    if (this.publishDate) {
      nieuws.publishDate = this.dateTimeService.toUTC(this.publishDate, '00:00');
    }

    if (this.archiveDate) {
      nieuws.archiveDate = this.dateTimeService.toUTC(this.archiveDate, '00:00');
    }

    const formData = this.objectToFormData(nieuws);

    if (this.afbeelding?.file) {
      // Ensure the file is properly appended to FormData
      // The file can be either a File or Blob, both are supported by FormData
      formData.append('afbeelding', this.afbeelding.file, this.afbeelding.fileName || 'afbeelding');
    }

    if (this.existingNieuws) {
      await this.client
        .collection('nieuws')
        .update(this.existingNieuws.id, formData);
      this.dialogRef.close(this.existingNieuws);
      this.loading.set(false);
      return;
    }

    const created = await this.client.collection('nieuws').create(formData);

    this.dialogRef.close(created);
    this.loading.set(false);
  }

  onFileUploaded(filePreviewModel: FilePreviewModel): void {
    this.afbeelding = filePreviewModel;
  }


  formIsValid(): boolean {
    return (
      !!this.titel &&
      this.titel != '' &&
      !!this.inhoud &&
      this.inhoud != '' &&
      this.inhoud != '<p></p>'
    );
  }

  getFieldErrors(field: unknown): string[] {
    const errors: string[] = [];
    const fieldWithErrors = field as { errors?: { required?: boolean } };
    if (fieldWithErrors.errors) {
      if (fieldWithErrors.errors['required']) {
        errors.push('Dit veld is verplicht');
      }
    }
    return errors;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private objectToFormData(obj: Record<string, any>): FormData {
    const formData = new FormData();
    Object.entries(obj).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((item) => formData.append(key + '[]', item));
      } else if (typeof value === 'object' && value instanceof File) {
        formData.append(key, value, value.name);
      } else if (value !== undefined && value !== null) {
        formData.append(key, value);
      }
    });
    return formData;
  }
}
