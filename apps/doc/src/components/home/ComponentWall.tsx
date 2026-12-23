import { useState, type ReactNode } from 'react';
import {
  Button,
  Checkbox,
  Chip,
  DatePicker,
  Fab,
  IconButton,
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

const tile = 'flex flex-col justify-center rounded-[2.25rem] p-6 xl:p-8';
const plain = 'bg-surface-container-lowest text-on-surface';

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

/** Real components of `@udixio/ui-react`, each one usable where it stands. */
export function ComponentWall() {
  const [date, setDate] = useState<Date | null>(new Date(2027, 2, 18));
  const [topics, setTopics] = useState(['Design']);
  const [progress, setProgress] = useState(64);

  return (
    <div className="flex items-start gap-4 lg:gap-6">
      <Column drift="up" className="md:min-w-90">
        <div className={`${tile} ${plain} p-3! xl:p-5!`}>
          <DatePicker locale="en-US" value={date} onChange={setDate} />
        </div>
        <div
          className={`${tile} items-center bg-tertiary py-12 text-on-tertiary`}
        >
          <Fab
            label="New trip"
            icon={iAdd}
            extended
            size="large"
            variant="tertiaryContainer"
          />
        </div>
        <div className={`${tile} gap-5 ${plain}`}>
          <TextField
            label="Name"
            name="name"
            variant="outlined"
            autoComplete="off"
          />
          <TextField
            label="City"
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
          <div className="flex gap-3">
            <IconButton
              toggleable
              defaultPressed
              variant="filled"
              size="large"
              icon={iFavorite}
              pressedIcon={iFavoriteFilled}
              label="Favorite"
            />
            <IconButton
              toggleable
              variant="filled"
              size="large"
              icon={iBookmark}
              pressedIcon={iBookmarkFilled}
              label="Bookmark"
            />
          </div>
        </div>
        <div className={`${tile} gap-6 ${plain}`}>
          <p className="font-[family-name:var(--font-roboto-flex)] text-7xl font-[680] tracking-[-0.05em] tabular-nums font-stretch-[118%] text-primary">
            {progress}%
          </p>
          <ProgressIndicator variant="linear-determinate" value={progress} />
          <Slider
            aria-label="Progress"
            value={progress}
            step={1}
            onChange={setProgress}
          />
        </div>
        <div className={`${tile} ${plain}`}>
          <Tabs defaultSelectedTab={1} className="bg-transparent">
            <Tab label="Day" />
            <Tab label="Week" />
            <Tab label="Month" />
          </Tabs>
        </div>
        <div className={`${tile} bg-secondary text-on-secondary`}>
          <RadioGroup
            name="travel"
            defaultValue="train"
            aria-label="Travel by"
            className="[--color-on-surface-variant:currentColor] [--color-primary:currentColor]"
          >
            {['Train', 'Plane', 'Bike'].map((label) => (
              <label
                key={label}
                className="flex cursor-pointer items-center gap-4 py-1.5 text-headline-small"
              >
                <Radio value={label.toLowerCase()} />
                {label}
              </label>
            ))}
          </RadioGroup>
        </div>
      </Column>

      <Column drift="up" className="max-xl:hidden">
        <div className={`${tile} gap-5 ${plain}`}>
          {['Notifications', 'Location', 'Offline maps'].map((label, index) => (
            <label
              key={label}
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
          <SplitButton
            label="Export"
            icon={iPictureAsPdf}
            menuLabel="More export options"
            variant="tonal"
            size="medium"
            actions={[
              { id: 'csv', label: 'Download as CSV', icon: iTableView },
              { id: 'link', label: 'Copy the link', icon: iLink },
            ]}
          />
        </div>
        <div className={`${tile} ${plain}`}>
          <div className="flex flex-wrap gap-2.5">
            {[
              'Design',
              'Travel',
              'Music',
              'Food',
              'Cinema',
              'Climbing',
              'Books',
            ].map((topic) => (
              <Chip
                key={topic}
                label={topic}
                selected={topics.includes(topic)}
                onSelectedChange={(selected) =>
                  setTopics((list) =>
                    selected
                      ? [...list, topic]
                      : list.filter((item) => item !== topic),
                  )
                }
              />
            ))}
          </div>
        </div>
        <div className={`${tile} ${plain}`}>
          <Search label="Search places" placeholder="Search places" />
        </div>
      </Column>

      <Column drift="down" className="max-sm:hidden">
        <div
          className={`${tile} items-start gap-4 bg-tertiary-container text-on-tertiary-container`}
        >
          <Button
            size="large"
            label="Book it"
            className="bg-tertiary text-on-tertiary"
            stateColor="on-tertiary"
          />
          <Button size="medium" variant="elevated" label="Ask a question" />
        </div>
        <div className={`${tile} gap-5 ${plain}`}>
          {['Passport', 'Charger', 'Rain jacket'].map((label, index) => (
            <label
              key={label}
              className="flex cursor-pointer items-center gap-4 text-title-large"
            >
              <Checkbox defaultChecked={index < 2} />
              {label}
            </label>
          ))}
        </div>
        <div className={`${tile} items-center ${plain}`}>
          <div className="flex gap-1.5">
            <IconButton
              toggleable
              defaultPressed
              variant="tonal"
              size="medium"
              icon={iFormatBold}
              label="Bold"
            />
            <IconButton
              toggleable
              variant="tonal"
              size="medium"
              icon={iFormatItalic}
              label="Italic"
            />
            <IconButton
              toggleable
              variant="tonal"
              size="medium"
              icon={iFormatUnderlined}
              label="Underline"
            />
          </div>
        </div>
        <div
          className={`${tile} items-center bg-secondary-container py-12 text-on-secondary-container`}
        >
          <ProgressIndicator
            variant="circular-indeterminate"
            className="size-28"
          />
        </div>
      </Column>
    </div>
  );
}
