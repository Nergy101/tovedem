import { TestBed } from '@angular/core/testing';
import { TextSizeService } from './text-size.service';

describe('TextSizeService', () => {
  let service: TextSizeService;

  const htmlClasses = (): DOMTokenList => document.documentElement.classList;

  beforeEach(() => {
    localStorage.clear();
    htmlClasses().remove('text-size-lg', 'text-size-xl');
    TestBed.configureTestingModule({});
    service = TestBed.inject(TextSizeService);
  });

  afterEach(() => {
    localStorage.clear();
    htmlClasses().remove('text-size-lg', 'text-size-xl');
  });

  it('should be created and default to normal', () => {
    expect(service).toBeTruthy();
    expect(service.level()).toBe('normal');
    expect(service.label()).toBe('normaal');
    expect(htmlClasses().contains('text-size-lg')).toBeFalse();
    expect(htmlClasses().contains('text-size-xl')).toBeFalse();
  });

  it('should cycle normal → large → xlarge → normal and toggle the html class', () => {
    service.cycleTextSize();
    expect(service.level()).toBe('large');
    expect(service.label()).toBe('groot');
    expect(htmlClasses().contains('text-size-lg')).toBeTrue();
    expect(htmlClasses().contains('text-size-xl')).toBeFalse();

    service.cycleTextSize();
    expect(service.level()).toBe('xlarge');
    expect(service.label()).toBe('extra groot');
    expect(htmlClasses().contains('text-size-xl')).toBeTrue();
    expect(htmlClasses().contains('text-size-lg')).toBeFalse();

    service.cycleTextSize();
    expect(service.level()).toBe('normal');
    expect(htmlClasses().contains('text-size-lg')).toBeFalse();
    expect(htmlClasses().contains('text-size-xl')).toBeFalse();
  });

  it('should persist the level to localStorage', () => {
    service.cycleTextSize();
    expect(localStorage.getItem('tovedem-text-size')).toBe('large');
  });

  it('should restore a saved level on construction', () => {
    localStorage.setItem('tovedem-text-size', 'xlarge');
    const restored = new TextSizeService();
    expect(restored.level()).toBe('xlarge');
    expect(htmlClasses().contains('text-size-xl')).toBeTrue();
  });

  it('should fall back to normal for an unknown saved value', () => {
    localStorage.setItem('tovedem-text-size', 'gigantisch');
    const restored = new TextSizeService();
    expect(restored.level()).toBe('normal');
    expect(htmlClasses().contains('text-size-lg')).toBeFalse();
    expect(htmlClasses().contains('text-size-xl')).toBeFalse();
  });
});
