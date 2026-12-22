import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
} from '@angular/material/dialog';
import { VoorstellingFolder } from '../../../../../models/domain/voorstelling-folder.model';
import { ErrorService } from '../../../../../shared/services/error.service';
import { PocketbaseService } from '../../../../../shared/services/pocketbase.service';
import { ToastrService } from '../../../../../shared/services/toastr.service';
import {
  FolderPhotoUploadData,
  FolderPhotoUploadDialogComponent,
} from './folder-photo-upload-dialog.component';

describe('FolderPhotoUploadDialogComponent', () => {
  let fixture: ComponentFixture<FolderPhotoUploadDialogComponent>;
  let component: FolderPhotoUploadDialogComponent;

  const folder = {
    id: 'folder-1',
    collectionId: 'folders',
    collectionName: 'voorstellingen_folders',
    naam: 'Testalbum',
    jaar: 2026,
    fotos: Array.from({ length: 99 }, (_, index) => `photo-${index}.jpg`),
  } as VoorstellingFolder;
  const data: FolderPhotoUploadData = { folder };
  const update = jasmine
    .createSpy('update')
    .and.returnValue(Promise.resolve({}));
  const collection = jasmine
    .createSpy('collection')
    .and.returnValue({ update });
  const close = jasmine.createSpy('close');
  const toastr = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
    info: jasmine.createSpy('info'),
  };

  beforeEach(async () => {
    update.calls.reset();
    collection.calls.reset();
    close.calls.reset();
    toastr.success.calls.reset();
    toastr.error.calls.reset();
    toastr.info.calls.reset();

    await TestBed.configureTestingModule({
      imports: [FolderPhotoUploadDialogComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: PocketbaseService,
          useValue: { directClient: { collection } },
        },
        { provide: ToastrService, useValue: toastr },
        {
          provide: ErrorService,
          useValue: { getErrorMessage: jasmine.createSpy('getErrorMessage') },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FolderPhotoUploadDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('uploads an MP4 to the next photo column with an mp4 filename', async () => {
    const file = new File(['video'], 'movie', { type: 'video/mp4' });
    component.selectedFiles.set([{ file, previewUrl: 'blob:movie' }]);

    await component.submit();

    expect(collection).toHaveBeenCalledWith('voorstellingen_folders');
    expect(update).toHaveBeenCalled();
    const formData = update.calls.mostRecent().args[1] as FormData;
    const uploaded = formData.get('fotos_2+') as File | null;
    expect(uploaded?.name).toBe('movie.mp4');
    expect(close).toHaveBeenCalledWith(true);
  });

  it('rejects unsupported files when they are selected', () => {
    const input = document.createElement('input');
    const file = new File(['text'], 'notes.txt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [file] });

    component.onFilesSelected({ target: input } as unknown as Event);

    expect(component.selectedFiles()).toEqual([]);
    expect(toastr.error).toHaveBeenCalled();
  });
});
