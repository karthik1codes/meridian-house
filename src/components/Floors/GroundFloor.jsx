import BuildingFloor from '../Building/BuildingFloor';
import { FLOORS } from '../../config/buildingConfig';

export default function GroundFloor() {
  return <BuildingFloor floor={FLOORS[0]} />;
}
