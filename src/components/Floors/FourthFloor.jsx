import BuildingFloor from '../Building/BuildingFloor';
import { FLOORS } from '../../config/buildingConfig';

export default function FourthFloor() {
  return <BuildingFloor floor={FLOORS[4]} openRoof warm />;
}
