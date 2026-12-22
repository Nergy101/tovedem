import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { VoorstellingFolder } from '../../../../models/domain/voorstelling-folder.model';
import { AuthService } from '../../../../shared/services/auth.service';
import { ErrorService } from '../../../../shared/services/error.service';
import { PocketbaseService } from '../../../../shared/services/pocketbase.service';
import { ToastrService } from '../../../../shared/services/toastr.service';
import { FolderDetailComponent } from './folder-detail.component';

describe('FolderDetailComponent infinite scroll', () => {
  let component: FolderDetailComponent;

  const folder = {
    id: 'folder-1',
    fotos: Array.from({ length: 120 }, (_, index) => `photo-${index}.jpg`),
  } as unknown as VoorstellingFolder;

  function mockScrollMetrics(
    scrollY: number,
    viewportHeight: number,
    pageHeight: number,
  ): void {
    spyOnProperty(window, 'scrollY', 'get').and.returnValue(scrollY);
    spyOnProperty(window, 'innerHeight', 'get').and.returnValue(viewportHeight);
    spyOnProperty(
      document.documentElement,
      'scrollHeight',
      'get'
    ).and.returnValue(pageHeight);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        FolderDetailComponent,
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: {} },
        { provide: PocketbaseService, useValue: {} },
        { provide: MatDialog, useValue: {} },
        { provide: ToastrService, useValue: {} },
        { provide: ErrorService, useValue: {} },
        { provide: AuthService, useValue: {} },
      ],
    });

    component = TestBed.inject(FolderDetailComponent);
    component.folder.set(folder);
    component.loading.set(false);
  });

  it('loads the next batch near the bottom of the page', () => {
    mockScrollMetrics(1000, 800, 1500);

    component.onWindowScroll();

    expect(component.visibleCount()).toBe(100);
  });

  it('does not load a batch far from the bottom', () => {
    mockScrollMetrics(0, 800, 5000);

    component.onWindowScroll();

    expect(component.visibleCount()).toBe(50);
  });

  it('does not load a batch while the album is loading', () => {
    mockScrollMetrics(1000, 800, 1500);
    component.loading.set(true);

    component.onWindowScroll();

    expect(component.visibleCount()).toBe(50);
  });

  it('filters videos and resets pagination when toggled', () => {
    const mixedFolder = {
      ...folder,
      fotos: ['photo-1.jpg', 'video-1.mp4', 'photo-2.jpg', 'video-2.mp4'],
    } as VoorstellingFolder;
    component.folder.set(mixedFolder);
    component.visibleCount.set(100);

    component.toggleVideosOnly();

    expect(component.onlyVideos()).toBe(true);
    expect(component.visibleCount()).toBe(component.pageSize);
    expect(component.fotos()).toEqual(['video-1.mp4', 'video-2.mp4']);
    expect(component.visibleFotos()).toEqual(['video-1.mp4', 'video-2.mp4']);
    expect(component.fotoCount()).toBe(0);

    component.toggleVideosOnly();

    expect(component.onlyVideos()).toBe(false);
    expect(component.fotos()).toEqual(mixedFolder.fotos);
  });

  it('loads only videos while infinite scrolling', () => {
    const media = Array.from({ length: 120 }, (_, index) =>
      index % 2 === 0 ? `photo-${index}.jpg` : `video-${index}.mp4`
    );
    component.folder.set({ ...folder, fotos: media });
    component.toggleVideosOnly();
    mockScrollMetrics(1000, 800, 1500);

    component.onWindowScroll();

    expect(component.visibleCount()).toBe(100);
    expect(component.visibleFotos().length).toBe(60);
    expect(
      component.visibleFotos().every((filename) => filename.endsWith('.mp4'))
    ).toBe(true);
    expect(component.hasMoreFotos()).toBe(false);
  });
});
