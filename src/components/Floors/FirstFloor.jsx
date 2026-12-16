import BuildingFloor from '../Building/BuildingFloor';
import { FLOORS } from '../../config/buildingConfig';

export default function FirstFloor() {
  return <BuildingFloor floor={FLOORS[1]} />;
}
