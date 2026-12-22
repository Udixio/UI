import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  DatePicker,
  provideLocale,
  Search,
  Slider,
  Switch,
} from '@udixio/ui-angular';

@Component({
  selector: 'locale-provider-angular-example',
  standalone: true,
  imports: [DatePicker, Search, Slider, Switch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // For the whole application, put it in the providers of the application config.
  providers: [
    provideLocale({
      locale: 'ar',
      weekStartDay: 6,
      messages: {
        datePicker: {
          previousMonth: 'الشهر السابق',
          nextMonth: 'الشهر التالي',
        },
        search: { placeholder: 'بحث', clear: 'مسح البحث' },
      },
    }),
  ],
  template: `
    <div lang="ar" dir="rtl" class="flex w-80 flex-col gap-6">
      <udx-search label="البحث في الحجوزات" />
      <udx-slider name="nights" aria-label="عدد الليالي" [defaultValue]="30" />
      <label class="flex items-center justify-between text-body-large">
        الإفطار مشمول
        <udx-switch aria-label="الإفطار مشمول" defaultChecked />
      </label>
      <udx-date-picker [defaultValue]="arrival" />
    </div>
  `,
})
export class LocaleProviderAngular {
  protected readonly arrival = new Date(2026, 5, 15);
}
