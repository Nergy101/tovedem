import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
} from '@angular/material/dialog';
import { VoorstellingFolder } from '../../../../../models/domain/voorstelling-folder.model';
import { PocketbaseService } from '../../../../../shared/services/pocketbase.service';
import { ToastrService } from '../../../../../shared/services/toastr.service';
import {
  FolderPhotoPreviewData,
  FolderPhotoPreviewDialogComponent,
} from './folder-photo-preview-dialog.component';

describe('FolderPhotoPreviewDialogComponent', () => {
  let fixture: ComponentFixture<FolderPhotoPreviewDialogComponent>;
  let component: FolderPhotoPreviewDialogComponent;

  const folder = {
    id: 'folder-1',
    collectionId: 'folders',
    collectionName: 'voorstellingen_folders',
    naam: 'Testalbum',
    jaar: 2026,
    fotos: ['photo.jpg', 'movie.mp4'],
  } as VoorstellingFolder;
  const data: FolderPhotoPreviewData = {
    folder,
    filename: 'movie.mp4',
    fileToken: 'token',
    currentIndex: 1,
    fotos: ['photo.jpg', 'movie.mp4'],
  };
  const getURL = jasmine
    .createSpy('getURL')
    .and.returnValue('https://example.test/movie.mp4?token=token');
  const close = jasmine.createSpy('close');

  beforeEach(async () => {
    getURL.calls.reset();
    close.calls.reset();

    await TestBed.configureTestingModule({
      imports: [FolderPhotoPreviewDialogComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: { close } },
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: PocketbaseService,
          useValue: { directClient: { files: { getURL } } },
        },
        {
          provide: ToastrService,
          useValue: { error: jasmine.createSpy('error') },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FolderPhotoPreviewDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders an MP4 as a controls-enabled video player', () => {
    const video = fixture.nativeElement.querySelector(
      'video',
    ) as HTMLVideoElement | null;

    expect(video).not.toBeNull();
    expect(video?.controls).toBe(true);
    expect(video?.getAttribute('src')).toContain('movie.mp4');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('navigates from a photo to an MP4 in a mixed album', () => {
    component.currentIndex.set(0);
    component.currentFilename.set('photo.jpg');
    component.onMediaLoaded();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('video')).toBeNull();

    component.onRightArrowDown();
    fixture.detectChanges();

    expect(component.currentFilename()).toBe('movie.mp4');
    expect(fixture.nativeElement.querySelector('video')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('leaves Enter to the native video controls', () => {
    const download = spyOn(component, 'downloadMedia');

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(download).not.toHaveBeenCalled();
  });

  it('shows an error state when media cannot be loaded', () => {
    component.onMediaError();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.loadError()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'De media kon niet worden geladen.',
    );
  });
});
