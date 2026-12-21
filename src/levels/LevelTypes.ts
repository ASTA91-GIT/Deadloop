import {
  CheckpointDef,
  GravityZone,
  LaserHazard,
  LinkedDoor,
  MovingPlatformDef,
  PhaseBarrier,
  PressureSwitch,
  SpikeHazard,
} from '../entities/Mechanisms';
import { SolidRect } from '../physics/CollisionTypes';

export interface LevelDefinition {
  readonly id: string;
  readonly worldId: string;
  readonly index: number; // 1..100 within world
  readonly name: string;
  readonly hint: string;
  readonly parTimeSec: number;
  readonly maxEchoes: number;
  readonly allowCharacterSwitch: boolean;
  readonly spawnX: number;
  readonly spawnY: number;
  readonly goalX: number;
  readonly goalY: number;
  readonly solids: SolidRect[];
  readonly spikes: SpikeHazard[];
  readonly lasers: LaserHazard[];
  readonly switches: PressureSwitch[];
  readonly doors: LinkedDoor[];
  readonly movingPlatforms: MovingPlatformDef[];
  readonly phaseBarriers: PhaseBarrier[];
  readonly checkpoints: CheckpointDef[];
  readonly gravityZones: GravityZone[];
}
