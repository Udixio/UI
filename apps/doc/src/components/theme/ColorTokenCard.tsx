import React, { useState } from 'react';
import type { Color } from '@udixio/theme';
import { roleVariable } from '@/lib/theme-roles.ts';
import { Card, Icon } from '@udixio/ui-react';
import { iContentCopy } from '@udixio/icons-rounded-400/content_copy';
import { iContentCopyFilled } from '@udixio/icons-rounded-400/filled/content_copy';

/** What a press on a token copies, and what its card shows. */
export type TokenFormat = 'hex' | 'variable' | 'class';

/** The utility that uses a token as it is meant to be: `on*` colours are for texts, outlines for borders, the others for backgrounds. */
const utilityOf = (name: string) => {
  if (/^on[A-Z]|On[A-Z]/.test(name)) return 'text';
  return name.startsWith('outline') ? 'border' : 'bg';
};

const formatToken = (name: string, color: Color, format: TokenFormat) => {
  if (format === 'variable') return `var(${roleVariable(name)})`;
  if (format === 'class')
    return roleVariable(name).replace('--color', utilityOf(name));
  return color.hex;
};

type Props = {
  /** Defaults to `hex`. */
  format?: TokenFormat;
  name: string;
  color: Color;
  onColor?: Color;
  onColorName?: string;
  onSelect?: (name: string, color: Color) => void;
  onHoverEnd?: () => void;
  usage?: string;
};

type TokenSwatchProps = {
  name: string;
  color: Color;
  copied: boolean;
  onCopy: (name: string, color: Color) => void;
  onSelect?: (name: string, color: Color) => void;
  onHoverEnd?: () => void;
  className?: string;
  format: TokenFormat;
  textColorName?: string;
};

const TokenSwatch: React.FC<TokenSwatchProps> = ({
  name,
  color,
  copied,
  onCopy,
  onSelect,
  onHoverEnd,
  className,
  format,
  textColorName,
}) => {
  const tone = Math.round(color.tone);
  const cssVar = roleVariable(name);

  // One half of a token card: an actionable Udixio Card (a button to assistive technologies, Enter and Space included)
  // that copies the token's colour. Its focus ring is drawn inside it, since the card that holds both halves clips it.
  return (
    <Card
      interactive
      variant="filled"
      onClick={() => onCopy(name, color)}
      onMouseEnter={() => onSelect?.(name, color)}
      onMouseLeave={() => onHoverEnd?.()}
      style={{
        backgroundColor: `var(${cssVar})`,
        color: textColorName
          ? `var(${roleVariable(textColorName)})`
          : tone > 60
            ? 'black'
            : 'white',
      }}
      className={`relative flex w-full flex-col justify-between rounded-none text-left focus-visible:-outline-offset-4 ${className ?? ''}`}
    >
      <span className="text-label-medium truncate">{name}</span>

      <span className="flex items-end justify-between gap-2">
        <span className="text-title-small truncate">
          {copied ? 'Copied!' : formatToken(name, color, format)}
        </span>

        <Icon
          icon={copied ? iContentCopyFilled : iContentCopy}
          className="size-4 shrink-0"
        />
      </span>
    </Card>
  );
};

export const ColorTokenCard: React.FC<Props> = ({
  format = 'hex',
  name,
  onSelect,
  color,
  onColor,
  onColorName,
  onHoverEnd,
}) => {
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const handleCopy = async (tokenName: string, tokenColor: Color) => {
    try {
      await navigator.clipboard.writeText(
        formatToken(tokenName, tokenColor, format),
      );
      setCopiedName(tokenName);
      setTimeout(() => setCopiedName(null), 1200);
    } catch {
      // ignore
    }
  };

  const resolvedOnColorName = onColor
    ? (onColorName ?? `on${name.charAt(0).toUpperCase()}${name.slice(1)}`)
    : undefined;

  if (onColor && resolvedOnColorName) {
    return (
      <Card
        variant="outlined"
        className="grid h-40 grid-rows-[5fr_4fr] overflow-hidden p-0"
      >
        <TokenSwatch
          name={name}
          color={color}
          copied={copiedName === name}
          onCopy={handleCopy}
          onSelect={onSelect}
          onHoverEnd={onHoverEnd}
          className="min-h-0 px-4 py-3"
          format={format}
          textColorName={resolvedOnColorName}
        />
        <TokenSwatch
          name={resolvedOnColorName}
          color={onColor}
          copied={copiedName === resolvedOnColorName}
          onCopy={handleCopy}
          onSelect={onSelect}
          onHoverEnd={onHoverEnd}
          className="min-h-0 border-t border-current/20 px-4 py-3"
          format={format}
          textColorName={name}
        />
      </Card>
    );
  }

  return (
    <Card
      interactive
      variant="outlined"
      onClick={() => void handleCopy(name, color)}
      onMouseEnter={() => onSelect?.(name, color)}
      onMouseLeave={() => onHoverEnd?.()}
      style={{
        backgroundColor: `var(${roleVariable(name)})`,
        color: Math.round(color.tone) > 60 ? 'black' : 'white',
      }}
      className="h-[110px] flex flex-col justify-between p-4"
    >
      <div className="text-label-medium truncate">{name}</div>

      <div className="flex items-end justify-between gap-2">
        <div className="text-title-small truncate">
          {copiedName === name ? 'Copied!' : formatToken(name, color, format)}
        </div>

        <Icon
          icon={copiedName === name ? iContentCopyFilled : iContentCopy}
          className="size-4 shrink-0"
        />
      </div>
    </Card>
  );
};
export default ColorTokenCard;
