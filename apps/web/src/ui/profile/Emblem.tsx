/** Profile emblems: one of the game's own icons set in a gold hex badge. */
import type { EmblemId } from '../../progress/cosmetics';
import {
  BankIcon,
  CityIcon,
  KnightIcon,
  LargestArmyIcon,
  LongestRoadIcon,
  ResourceIcon,
  RoadIcon,
  SettlementIcon,
  StarIcon,
  TradeIcon,
} from '../icons';

function icon(id: EmblemId, size: number, color: string) {
  switch (id) {
    case 'settlement':
      return <SettlementIcon size={size} color={color} />;
    case 'city':
      return <CityIcon size={size} color={color} />;
    case 'road':
      return <RoadIcon size={size} color={color} />;
    case 'knight':
      return <KnightIcon size={size} />;
    case 'trade':
      return <TradeIcon size={size} />;
    case 'longestRoad':
      return <LongestRoadIcon size={size} />;
    case 'largestArmy':
      return <LargestArmyIcon size={size} />;
    case 'star':
      return <StarIcon size={size} />;
    case 'bank':
      return <BankIcon size={size} />;
    default:
      return <ResourceIcon resource={id} size={size} />;
  }
}

export function Emblem({
  id,
  size = 64,
  color = '#e9d9a6',
}: {
  id: EmblemId;
  size?: number;
  color?: string;
}) {
  return (
    <span className="emblem-badge" style={{ width: size, height: size }} aria-hidden>
      {icon(id, Math.round(size * 0.58), color)}
    </span>
  );
}
