import {
  CheckpointDef,
  ConduitLink,
  ConveyorBeltDef,
  FallingHazardDef,
  GravityZone,
  LaserHazard,
  LinkedDoor,
  MovingHazardDef,
  MovingPlatformDef,
  PhaseBarrier,
  PressureSwitch,
  RotatingHazardDef,
  SpikeHazard,
  StatePlatformDef,
  TimedHazardDef,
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
  // ---- World-Specific Environmental Obstacles (optional for backwards compat) ----
  readonly timedHazards?: TimedHazardDef[];
  readonly movingHazards?: MovingHazardDef[];
  readonly fallingHazards?: FallingHazardDef[];
  readonly rotatingHazards?: RotatingHazardDef[];
  readonly statePlatforms?: StatePlatformDef[];
  readonly conveyors?: ConveyorBeltDef[];
  readonly conduits?: ConduitLink[];
}
