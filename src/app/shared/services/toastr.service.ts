import {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  Injectable,
  createComponent,
  inject,
  signal,
} from '@angular/core';
import { ToastContainerComponent } from '../components/toast-container/toast-container.component';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  /** Hoe lang (ms) de toast zichtbaar blijft. 0 = blijft staan tot klik. */
  timeOut?: number;
  /** Positie; alleen 'toast-bottom-right' en 'toast-top-right' worden ondersteund. */
  positionClass?: string;
}

export interface Toast {
  id: number;
  type: ToastType;
  title?: string;
  message: string;
  timeOut: number;
  positionClass: string;
}

const DEFAULTS: Required<ToastOptions> = {
  timeOut: 5000,
  positionClass: 'toast-bottom-right',
};
/** Tijd (ms) die een toast nog blijft staan nadat de muis eraf gaat. */
const EXTENDED_TIMEOUT = 1000;

/**
 * Eigen vervanging van ngx-toastr (dat geen Angular 22 ondersteunt).
 * Zelfde API: success/error/info/warning(message, title?, options?).
 */
@Injectable({ providedIn: 'root' })
export class ToastrService {
  private readonly appRef = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);

  readonly toasts = signal<Toast[]>([]);

  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private containerRef: ComponentRef<ToastContainerComponent> | null = null;

  success(message?: string, title?: string, options?: ToastOptions): void {
    this.show('success', message, title, options);
  }

  error(message?: string, title?: string, options?: ToastOptions): void {
    this.show('error', message, title, options);
  }

  info(message?: string, title?: string, options?: ToastOptions): void {
    this.show('info', message, title, options);
  }

  warning(message?: string, title?: string, options?: ToastOptions): void {
    this.show('warning', message, title, options);
  }

  remove(id: number): void {
    this.clearTimer(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  clear(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.toasts.set([]);
  }

  /** Muis op de toast: timer pauzeren. */
  pause(id: number): void {
    this.clearTimer(id);
  }

  /** Muis van de toast af: na korte tijd alsnog sluiten. */
  resume(id: number): void {
    const toast = this.toasts().find((t) => t.id === id);
    if (toast && toast.timeOut > 0) {
      this.startTimer(id, EXTENDED_TIMEOUT);
    }
  }

  private show(
    type: ToastType,
    message: string | undefined,
    title: string | undefined,
    options: ToastOptions | undefined
  ): void {
    const text = message ?? '';
    // preventDuplicates: zelfde bericht niet nogmaals tonen
    if (this.toasts().some((t) => t.message === text && t.title === title)) {
      return;
    }

    this.ensureContainer();

    const toast: Toast = {
      id: this.nextId++,
      type,
      title,
      message: text,
      timeOut: options?.timeOut ?? DEFAULTS.timeOut,
      positionClass: options?.positionClass ?? DEFAULTS.positionClass,
    };
    this.toasts.update((list) => [...list, toast]);

    if (toast.timeOut > 0) {
      this.startTimer(toast.id, toast.timeOut);
    }
  }

  private startTimer(id: number, ms: number): void {
    this.clearTimer(id);
    this.timers.set(
      id,
      setTimeout(() => this.remove(id), ms)
    );
  }

  private clearTimer(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  private ensureContainer(): void {
    if (this.containerRef || typeof document === 'undefined') return;
    this.containerRef = createComponent(ToastContainerComponent, {
      environmentInjector: this.injector,
    });
    this.appRef.attachView(this.containerRef.hostView);
    document.body.appendChild(this.containerRef.location.nativeElement);
  }
}
