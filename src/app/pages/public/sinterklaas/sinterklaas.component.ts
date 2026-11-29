import {
  Component,
  OnDestroy,
  OnInit,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import {
  FormField,
  form,
  required,
  email,
  debounce,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterModule } from '@angular/router';
import { MdbCarouselModule } from 'mdb-angular-ui-kit/carousel';
import { ReCaptchaV3Service } from 'ng-recaptcha-2';
import { ToastrService } from '../../../shared/services/toastr.service';
import { SinterklaasFormModel } from '../../../models/form-models/sinterklaas-form.model';
import { PocketbaseService } from '../../../shared/services/pocketbase.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { RecaptchaVerificationService } from '../../../shared/services/recaptcha-verification.service';
import { SeoService } from '../../../shared/services/seo.service';
import { Subscription } from 'rxjs';

import { BaseModel } from 'pocketbase';

/** Single-record page content of the `sinterklaas` collection */
interface SinterklaasPagina extends BaseModel {
  tekst_1: string;
  afbeeldingen?: string[];
}

@Component({
  selector: 'app-sinterklaas',
  imports: [
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatIconModule,
    RouterModule,
    MatInputModule,
    FormField,
    MatDatepickerModule,
    MatButtonModule,
    RouterModule,
    MatCardModule,
    MatCheckboxModule,
    MatDividerModule,
    MdbCarouselModule,
    MatTooltipModule,
    SkeletonComponent,
  ],
  templateUrl: './sinterklaas.component.html',
  styleUrl: './sinterklaas.component.scss',
})
export class SinterklaasComponent implements OnInit, OnDestroy {
  content: WritableSignal<string | null> = signal(null);
  img_src: WritableSignal<
    { id: number; title: string; description: string; src: string }[] | null
  > = signal(null);

  // Signal Forms: Create form model and form instance
  // NOTE: Signal Forms are experimental in Angular 21
  sinterklaasModel = signal<SinterklaasFormModel>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  sinterklaasForm = form(this.sinterklaasModel, (schemaPath) => {
    debounce(schemaPath.name, 500);
    debounce(schemaPath.email, 500);
    debounce(schemaPath.subject, 500);
    required(schemaPath.name, { message: 'Naam is verplicht' });
    required(schemaPath.email, { message: 'E-mail is verplicht' });
    email(schemaPath.email, { message: 'Ongeldig e-mailadres' });
    required(schemaPath.subject, { message: 'Onderwerp is verplicht' });
    required(schemaPath.message, { message: 'Bericht is verplicht' });
  });

  images = signal<
    { id: string; title?: string; description?: string; src: string }[]
  >([]);
  status: string | null = null;
  submitted = signal(false);

  toastr = inject(ToastrService);
  router = inject(Router);
  pocketbaseService = inject(PocketbaseService);
  client = this.pocketbaseService.client; // Keep for create operations
  recaptchaV3Service = inject(ReCaptchaV3Service);
  recaptchaVerification = inject(RecaptchaVerificationService);
  subscriptions: Subscription[] = [];

  verstuurSinterklaasMail(): void {
    if (!this.sinterklaasForm().valid()) {
      return;
    }

    this.subscriptions.push(
      this.recaptchaV3Service.execute('sinterklaas').subscribe({
        next: async (token) => {
          if (!(await this.recaptchaVerification.verifyToken(token))) {
            // De service heeft de bezoeker al via een toast geïnformeerd.
            return;
          }

          try {
            const formData = this.sinterklaasModel();
            await this.client.collection('sinterklaas_verzoeken').create({
              name: formData.name,
              email: formData.email,
              subject: formData.subject,
              message: formData.message,
              status: 'nieuw',
            });

            this.toastr.success(
              'Uw bericht is verstuurd. Wij nemen zo snel mogelijk contact met u op.',
            );

            // Reset form
            this.sinterklaasModel.set({
              name: '',
              email: '',
              subject: '',
              message: '',
            });

            this.submitted.set(true);
          } catch (error) {
            console.error(error);
            this.toastr.error(
              'Er is iets misgegaan bij het versturen van het bericht. Probeer het later opnieuw.',
            );
          }
        },
        error: (error) => {
          this.recaptchaVerification.meldUitvoerenMislukt(error);
        },
      }),
    );
  }

  seoService = inject(SeoService);
  constructor() {
    this.seoService.update('Tovedem - Sinterklaas');
  }

  getImageUrl(collectionId: string, recordId: string, imageId: string): string {
    return `https://pocketbase.nergy.space/api/files/${collectionId}/${recordId}/${imageId}`;
  }

  async ngOnInit(): Promise<void> {
    // Use cached service method instead of direct client access
    const page = await this.pocketbaseService.getPage<SinterklaasPagina>(
      'sinterklaas',
      1,
      1,
    );
    const record = page.items[0];

    this.content.set(record.tekst_1);

    this.images.set(
      (record.afbeeldingen ?? []).map((img: string) => ({
        id: img,
        src: this.getImageUrl(record.collectionId, record.id, img),
      })),
    );
  }

  resetForm(): void {
    this.submitted.set(false);
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((s) => s.unsubscribe());
  }
}
