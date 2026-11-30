/** Renders text with inline icon markers: "{wool}" → wool icon, "{knight}" → knight icon, etc. */
import { Fragment, type ReactElement } from 'react';
import { RESOURCES, type Resource } from '@webtan/engine';
import {
  CardBackIcon,
  CityIcon,
  KnightIcon,
  ResourceIcon,
  RoadIcon,
  SettlementIcon,
  StarIcon,
} from './icons';

const EXTRA: Record<string, (size: number) => ReactElement> = {
  road: (s) => <RoadIcon size={s} />,
  settlement: (s) => <SettlementIcon size={s} />,
  city: (s) => <CityIcon size={s} />,
  card: (s) => <CardBackIcon size={s} />,
  knight: (s) => <KnightIcon size={s} />,
  star: (s) => <StarIcon size={s} />,
};

export function RichText({ text, size = 16 }: { text: string; size?: number }) {
  const parts = text.split(/(\{[a-zA-Z]+\})/);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\{([a-zA-Z]+)\}$/.exec(part);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        const key = m[1]!;
        if ((RESOURCES as readonly string[]).includes(key)) {
          return (
            <span key={i} className="inline-icon">
              <ResourceIcon resource={key as Resource} size={size} />
            </span>
          );
        }
        const extra = EXTRA[key];
        return extra ? (
          <span key={i} className="inline-icon">
            {extra(size)}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}
