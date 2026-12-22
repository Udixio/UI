import type { LocaleOptions } from '@udixio/core';
import {
  DatePicker,
  LocaleProvider,
  Search,
  Slider,
  Switch,
} from '@udixio/ui-react';

const arabic: LocaleOptions = {
  locale: 'ar',
  weekStartDay: 6,
  messages: {
    datePicker: { previousMonth: 'الشهر السابق', nextMonth: 'الشهر التالي' },
    search: { placeholder: 'بحث', clear: 'مسح البحث' },
  },
};

export default function LocaleProviderReact() {
  return (
    <LocaleProvider {...arabic}>
      <div lang="ar" dir="rtl" className="flex w-80 flex-col gap-6">
        <Search label="البحث في الحجوزات" />
        <Slider name="nights" aria-label="عدد الليالي" defaultValue={30} />
        <label className="flex items-center justify-between text-body-large">
          الإفطار مشمول
          <Switch aria-label="الإفطار مشمول" defaultChecked />
        </label>
        <DatePicker defaultValue={new Date(2026, 5, 15)} />
      </div>
    </LocaleProvider>
  );
}
