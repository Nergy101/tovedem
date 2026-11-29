import { Component, computed, inject } from '@angular/core';
import { ToastrService } from '../../services/toastr.service';

@Component({
  selector: 'app-toast-container',
  templateUrl: './toast-container.component.html',
})
export class ToastContainerComponent {
  readonly toastr = inject(ToastrService);

  readonly bottomRight = computed(() =>
    this.toastr.toasts().filter((t) => t.positionClass !== 'toast-top-right')
  );
  readonly topRight = computed(() =>
    this.toastr.toasts().filter((t) => t.positionClass === 'toast-top-right')
  );
}
