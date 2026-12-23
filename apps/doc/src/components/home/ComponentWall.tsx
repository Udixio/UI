import { useState, type ReactNode } from 'react';
import {
  Button,
  Checkbox,
  Chip,
  DatePicker,
  Fab,
  IconButton,
  LocaleProvider,
  ProgressIndicator,
  Radio,
  RadioGroup,
  Search,
  Slider,
  SplitButton,
  Switch,
  Tab,
  Tabs,
  TextField,
} from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iBookmark } from '@udixio/icons-rounded-400/bookmark';
import { iBookmarkFilled } from '@udixio/icons-rounded-400/filled/bookmark';
import { iFavorite } from '@udixio/icons-rounded-400/favorite';
import { iFavoriteFilled } from '@udixio/icons-rounded-400/filled/favorite';
import { iFormatBold } from '@udixio/icons-rounded-400/format_bold';
import { iFormatItalic } from '@udixio/icons-rounded-400/format_italic';
import { iFormatUnderlined } from '@udixio/icons-rounded-400/format_underlined';
import { iLink } from '@udixio/icons-rounded-400/link';
import { iPictureAsPdf } from '@udixio/icons-rounded-400/picture_as_pdf';
import { iTableView } from '@udixio/icons-rounded-400/table_view';
import { WALL_LANGUAGES, type WallLanguage } from './wallLanguages';

/** The values of the radio group, in the order of the vehicles of each language. */
const VEHICLES = ['train', 'plane', 'bike'];

const tile =
  'relative flex flex-col justify-center rounded-[2.25rem] p-6 pt-14! xl:p-8';
const plain = 'bg-surface-container-lowest text-on-surface';

/** What a tile shows, by the name it is imported with. It stays in English and left to right, as code does. */
function Name({ of }: { of: string }) {
  return (
    <span
      lang="en"
      dir="ltr"
      className="absolute start-6 top-4 font-mono text-label-large"
    >
      {of}
    </span>
  );
}

/** One column of the wall. The scroll moves it as a whole, so what is inside stays usable. */
function Column({
  drift,
  className = '',
  children,
}: {
  drift: 'up' | 'down';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 flex-col gap-4 lg:gap-5 ${className}`}
      data-motion-scroll={`home-drift-${drift}`}
      data-motion-scroll-range="cover"
    >
      {children}
    </div>
  );
}

/** Real components of `@udixio/ui-react`, each one usable where it stands, in the language that the visitor picks. */
export function ComponentWall() {
  const [date, setDate] = useState<Date | null>(new Date(2027, 2, 18));
  const [topics, setTopics] = useState([0]);
  const [progress, setProgress] = useState(64);
  const [language, setLanguage] = useState<WallLanguage>(WALL_LANGUAGES[0]);
  const { dir, options, words } = language;

  return (
    <LocaleProvider {...options}>
      <div
        className="relative z-10 mb-10 flex flex-wrap items-center gap-3 px-2 lg:mb-28 lg:px-[3%]"
        role="group"
        aria-label="Language of the components"
      >
        {WALL_LANGUAGES.map((item) => (
          <Chip
            key={item.label}
            label={item.label}
            selected={item.label === language.label}
            onSelectedChange={() => setLanguage(item)}
          />
        ))}
      </div>
      <div
        lang={options.locale}
        dir={dir}
        className="flex items-start gap-4 lg:gap-6"
      >
        <Column drift="up" className="md:min-w-90">
          <div className={`${tile} ${plain} p-3! pt-12! xl:p-5! xl:pt-12!`}>
            <Name of="DatePicker" />
            <DatePicker value={date} onChange={setDate} />
          </div>
          <div
            className={`${tile} items-center bg-tertiary py-12 text-on-tertiary`}
          >
            <Name of="Fab" />
            <Fab
              label={words.newTrip}
              icon={iAdd}
              extended
              size="large"
              variant="tertiaryContainer"
            />
          </div>
          <div className={`${tile} gap-5 ${plain}`}>
            <Name of="TextField" />
            <TextField
              label={words.name}
              name="name"
              variant="outlined"
              autoComplete="off"
            />
            <TextField
              label={words.city}
              name="city"
              variant="filled"
              autoComplete="off"
            />
          </div>
        </Column>

        <Column drift="down" className="max-md:hidden">
          <div
            className={`${tile} items-center bg-primary-container py-12 text-on-primary-container`}
          >
            <Name of="IconButton" />
            <div className="flex gap-3">
              <IconButton
                toggleable
                defaultPressed
                variant="filled"
                size="large"
                icon={iFavorite}
                pressedIcon={iFavoriteFilled}
                label={words.favorite}
              />
              <IconButton
                toggleable
                variant="filled"
                size="large"
                icon={iBookmark}
                pressedIcon={iBookmarkFilled}
                label={words.bookmark}
              />
            </div>
          </div>
          <div className={`${tile} gap-6 ${plain}`}>
            <Name of="ProgressIndicator, Slider" />
            <p className="font-[family-name:var(--font-roboto-flex)] text-7xl font-[680] tracking-[-0.05em] tabular-nums font-stretch-[118%] text-primary">
              {progress}%
            </p>
            <ProgressIndicator variant="linear-determinate" value={progress} />
            <Slider
              aria-label={words.progress}
              value={progress}
              step={1}
              onChange={setProgress}
            />
          </div>
          <div className={`${tile} ${plain}`}>
            <Name of="Tabs" />
            <Tabs defaultSelectedTab={1} className="bg-transparent">
              {words.periods.map((period, index) => (
                <Tab key={index} label={period} />
              ))}
            </Tabs>
          </div>
          <div className={`${tile} bg-secondary text-on-secondary`}>
            <Name of="RadioGroup" />
            <RadioGroup
              name="travel"
              defaultValue="train"
              aria-label={words.travelBy}
              className="[--color-on-surface-variant:currentColor] [--color-primary:currentColor]"
            >
              {words.vehicles.map((label, index) => (
                <label
                  key={VEHICLES[index]}
                  className="flex cursor-pointer items-center gap-4 py-1.5 text-headline-small"
                >
                  <Radio value={VEHICLES[index]} />
                  {label}
                </label>
              ))}
            </RadioGroup>
          </div>
        </Column>

        <Column drift="up" className="max-xl:hidden">
          <div className={`${tile} gap-5 ${plain}`}>
            <Name of="Switch" />
            {words.settings.map((label, index) => (
              <label
                key={index}
                className="flex cursor-pointer items-center justify-between text-title-large"
              >
                {label}
                <Switch aria-label={label} defaultChecked={index !== 1} />
              </label>
            ))}
          </div>
          <div
            className={`${tile} items-center bg-primary py-14 text-on-primary`}
          >
            <Name of="SplitButton" />
            <SplitButton
              label={words.export}
              icon={iPictureAsPdf}
              menuLabel={words.exportMenu}
              variant="tonal"
              size="medium"
              actions={[
                { id: 'csv', label: words.csv, icon: iTableView },
                { id: 'link', label: words.link, icon: iLink },
              ]}
            />
          </div>
          <div className={`${tile} ${plain}`}>
            <Name of="Chip" />
            <div className="flex flex-wrap gap-2.5">
              {words.topics.map((topic, index) => (
                <Chip
                  key={index}
                  label={topic}
                  selected={topics.includes(index)}
                  onSelectedChange={(selected) =>
                    setTopics((list) =>
                      selected
                        ? [...list, index]
                        : list.filter((item) => item !== index),
                    )
                  }
                />
              ))}
            </div>
          </div>
          <div className={`${tile} ${plain}`}>
            <Name of="Search" />
            <Search label={words.search} placeholder={words.search} />
          </div>
        </Column>

        <Column drift="down" className="max-sm:hidden">
          <div
            className={`${tile} items-start gap-4 bg-tertiary-container text-on-tertiary-container`}
          >
            <Name of="Button" />
            <Button
              size="large"
              label={words.book}
              className="bg-tertiary text-on-tertiary"
              stateColor="on-tertiary"
            />
            <Button size="medium" variant="elevated" label={words.ask} />
          </div>
          <div className={`${tile} gap-5 ${plain}`}>
            <Name of="Checkbox" />
            {words.luggage.map((label, index) => (
              <label
                key={index}
                className="flex cursor-pointer items-center gap-4 text-title-large"
              >
                <Checkbox defaultChecked={index < 2} />
                {label}
              </label>
            ))}
          </div>
          <div className={`${tile} items-center ${plain}`}>
            <Name of="IconButton" />
            <div className="flex gap-1.5">
              <IconButton
                toggleable
                defaultPressed
                variant="tonal"
                size="medium"
                icon={iFormatBold}
                label={words.bold}
              />
              <IconButton
                toggleable
                variant="tonal"
                size="medium"
                icon={iFormatItalic}
                label={words.italic}
              />
              <IconButton
                toggleable
                variant="tonal"
                size="medium"
                icon={iFormatUnderlined}
                label={words.underline}
              />
            </div>
          </div>
          <div
            className={`${tile} items-center bg-secondary-container py-12 text-on-secondary-container`}
          >
            <Name of="ProgressIndicator" />
            <ProgressIndicator
              variant="circular-indeterminate"
              className="size-28"
            />
          </div>
        </Column>
      </div>
    </LocaleProvider>
  );
}
