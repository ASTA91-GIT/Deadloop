export type StoryAnimClip = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'wall-slide' | 'hurt' | 'flat';

export type StoryChoreo = 'stand' | 'pace' | 'sprint' | 'leap' | 'drop' | 'slide' | 'recoil' | 'splat';

export interface StoryBeat {
  readonly label: string;
  readonly text: string;
  readonly anim: StoryAnimClip;
  readonly action: StoryChoreo;
  readonly skyTint: number;
  readonly durationSec: number;
}

export interface CharacterStory {
  readonly characterId: string;
  readonly title: string;
  readonly origin: string;
  readonly quote: string;
  readonly beats: readonly [StoryBeat, StoryBeat, StoryBeat, StoryBeat];
}

function mkBeat(
  label: string,
  text: string,
  anim: StoryAnimClip,
  action: StoryChoreo,
  skyTint: number,
  durationSec = 4.6,
): StoryBeat {
  return { label, text, anim, action, skyTint, durationSec };
}

/**
 * Unique 4-act animated stories for ALL 22 playable DEADLOOP characters
 * (20 pixel-art roster runners + 2 cyber-armor suits).
 */
export const CHARACTER_STORIES: ReadonlyArray<CharacterStory> = [
  {
    characterId: 'roster-01',
    title: 'THE SIGNAL RUNNER',
    origin: 'SECTOR 01 · RELAY TOWER',
    quote: '"One frequency broke the sky. I run to catch the echo."',
    beats: [
      mkBeat('ACT I · BLACKOUT', 'When the Relay Tower died, Nyx was the only courier still carrying live cyan telemetry.', 'idle', 'stand', 0x0b2545),
      mkBeat('ACT II · OVERDRIVE', 'With siren beams sweeping every catwalk, Nyx learned to outrun the shutdown pulse.', 'run', 'sprint', 0x004e64),
      mkBeat('ACT III · SHAFT DROP', 'A snapped girder sent Nyx crashing 180 feet onto Sector 1 concrete—flattened, never broken.', 'flat', 'splat', 0x1b3a4b, 4.2),
      mkBeat('ACT IV · REBOOT', 'Every crash records a sharper route. Now Nyx sprints straight into Deadloop.', 'jump', 'leap', 0x0077b6),
    ],
  },
  {
    characterId: 'roster-02',
    title: 'BLUEPRINT ZERO',
    origin: 'SECTOR 01 · FOUNDRY LAB',
    quote: '"Gravity is just a bug waiting for a clean patch."',
    beats: [
      mkBeat('ACT I · DRAFTSMAN', 'Vex mapped the Collapse before the steel even rusted, tracing secret wall-kick seams.', 'walk', 'pace', 0x14213d),
      mkBeat('ACT II · WALL TEST', 'Braced between twin coral shafts, Vex timed every vertical kick to the millisecond.', 'wall-slide', 'slide', 0x1d3557),
      mkBeat('ACT III · MISCALCULATION', 'A single late frame tore the airlock open and knocked Vex across the deck.', 'hurt', 'recoil', 0x2b2d42, 4.2),
      mkBeat('ACT IV · PRECISION', 'Refining every jump arc, Vex enters the loop with calm, surgical momentum.', 'run', 'sprint', 0x2563eb),
    ],
  },
  {
    characterId: 'roster-03',
    title: 'ASHES & CRIMSON',
    origin: 'SECTOR 04 · FURNACE CORE',
    quote: '"If the loop wants blood, it can chase my afterimage."',
    beats: [
      mkBeat('ACT I · LOCKOUT', 'Banished from the Furnace Core, Riven stole the experimental red scarf that tracks motion.', 'idle', 'stand', 0x3b0d1f),
      mkBeat('ACT II · FULL THROTTLE', 'Riven dashes through laser shutters before the capacitors can even blink warm.', 'run', 'sprint', 0x6a040f),
      mkBeat('ACT III · IMPACT', 'A rogue beam clipped his stride mid-air—sending sparks flying off the steel catwalk.', 'hurt', 'recoil', 0x590d22, 4.2),
      mkBeat('ACT IV · DEFIANCE', 'Standing back up through the smoke, Riven vows to shatter the 100th chamber.', 'jump', 'leap', 0x9d0208),
    ],
  },
  {
    characterId: 'roster-04',
    title: 'MIDNIGHT CIPHER',
    origin: 'SECTOR 02 · ARCHIVE VAULT',
    quote: '"Memory stays in the violet haze after the body resets."',
    beats: [
      mkBeat('ACT I · ARCHIVIST', 'Kairo discovered the first Echo tape buried deep beneath the Abyss cooling vents.', 'walk', 'pace', 0x240046),
      mkBeat('ACT II · FALLING CODE', 'Stepping off a vanished bridge, Kairo dropped through glitched darkness without panic.', 'fall', 'drop', 0x3c096c),
      mkBeat('ACT III · PANCAKE', 'The floor arrived faster than expected—flattening Kairo before his cloak settled.', 'flat', 'splat', 0x2e1065, 4.2),
      mkBeat('ACT IV · CONVERGENCE', 'Armed with three synced Echoes, Kairo unlocks every vault the facility hid.', 'run', 'sprint', 0x5a189a),
    ],
  },
  {
    characterId: 'roster-05',
    title: 'GOLDEN HORIZON',
    origin: 'SECTOR 01 · SOLAR CRANE',
    quote: '"Count to three, breathe the dust, and launch at sunset."',
    beats: [
      mkBeat('ACT I · HIGH WIRE', 'Axiom spent years repairing sunset beacons high above the rusted skyline.', 'idle', 'stand', 0x432818),
      mkBeat('ACT II · LEAP OF FAITH', 'When the cables snapped, Axiom vaulted between girders as amber sparks rained down.', 'jump', 'leap', 0x7f4f24),
      mkBeat('ACT III · LONG DROP', 'Wind screamed past his goggles as Axiom plummeted through four broken floors.', 'fall', 'drop', 0x6f1d1b, 4.2),
      mkBeat('ACT IV · DAWN RUNNER', 'Chasing the light at the far beacon, Axiom never misses a thin-deck landing.', 'run', 'sprint', 0x9c6644),
    ],
  },
  {
    characterId: 'roster-06',
    title: 'PALE STATIC',
    origin: 'SECTOR 02 · SILO SEVEN',
    quote: '"No footprints. No warnings. Just the door clicking open."',
    beats: [
      mkBeat('ACT I · PHANTOM ENTRY', 'Ghost slipped through Silo Seven cameras using obsidian plating that eats spotlight glare.', 'walk', 'pace', 0x1b263b),
      mkBeat('ACT II · VERTICAL GRIP', 'Pressed silent against frozen concrete, Ghost waited for the laser sweep to pass.', 'wall-slide', 'slide', 0x2b3a4a),
      mkBeat('ACT III · HARD HIT', 'A hidden ceiling spike dropped—knocking Ghost back into the shadows bruised.', 'hurt', 'recoil', 0x1f2933, 4.2),
      mkBeat('ACT IV · UNSEEN', 'No alarm has ever caught Ghost twice. Next stop: Level 100.', 'run', 'sprint', 0x415a77),
    ],
  },
  {
    characterId: 'roster-07',
    title: 'APEX TELEMETRY',
    origin: 'SECTOR 02 · HYDRO SHAFT',
    quote: '"Faster than the echo, steadier than the piston."',
    beats: [
      mkBeat('ACT I · CALIBRATION', 'Zenith stood beneath dripping turbine pipes, testing dash vectors on chalked walls.', 'idle', 'stand', 0x0b3954),
      mkBeat('ACT II · MOMENTUM', 'Chain-jumping moving girders, Zenith kept a spotless 100% rhythm across the chasm.', 'run', 'sprint', 0x087e8b),
      mkBeat('ACT III · SLIPSTREAM', 'A sudden down-draft slammed Zenith flat onto the lower steel grating.', 'flat', 'splat', 0x0e4d64, 4.2),
      mkBeat('ACT IV · PEAK FORM', 'Shaking off the tremor, Zenith rockets upward toward the surface sun.', 'jump', 'leap', 0x129490),
    ],
  },
  {
    characterId: 'roster-08',
    title: 'OVERCHARGE',
    origin: 'SECTOR 03 · CAPACITOR GRID',
    quote: '"If it glows lime green, don’t touch it—race it."',
    beats: [
      mkBeat('ACT I · SPARK PLUG', 'Volt woke inside a blown capacitor pod humming with unstable kinetic energy.', 'idle', 'stand', 0x1b4332),
      mkBeat('ACT II · ZIGZAG', 'Bouncing wall-to-wall, Volt discharged lime streaks down every metal shaft.', 'wall-slide', 'slide', 0x2d6a4f),
      mkBeat('ACT III · SHORT CIRCUIT', 'Overloading a boost gate blasted Volt backward through a shower of sparks.', 'hurt', 'recoil', 0x344e41, 4.2),
      mkBeat('ACT IV · LIVE WIRE', 'Now Volt treats every laser corridor like a personal racetrack.', 'run', 'sprint', 0x52b788),
    ],
  },
  {
    characterId: 'roster-09',
    title: 'HOLLOW FREQUENCY',
    origin: 'SECTOR 03 · MIRAGE SECTOR',
    quote: '"Which of us hit the switch—me, or last Tuesday’s me?"',
    beats: [
      mkBeat('ACT I · DOUBLE VISION', 'Phantom first met a copy of himself leaning casually on a pressure plate.', 'walk', 'pace', 0x240046),
      mkBeat('ACT II · FREEFALL', 'The simulation tile beneath him vanished, dropping him between two mirror worlds.', 'fall', 'drop', 0x3c096c),
      mkBeat('ACT III · THUD', 'He landed flat in the lobby again—right next to his own grinning Echo.', 'flat', 'splat', 0x2d1457, 4.2),
      mkBeat('ACT IV · ORCHESTRA', 'Together they clear rooms built for armies. Alone, Phantom never falls behind.', 'jump', 'leap', 0x6a4c93),
    ],
  },
  {
    characterId: 'roster-10',
    title: 'WHITE NOISE',
    origin: 'SECTOR 02 · CRYO LOCK',
    quote: '"Cold steel breaks fast. Stay fluid, stay clear."',
    beats: [
      mkBeat('ACT I · THAW', 'Atlas stepped out of Cryo Lock carrying nothing except frostbite and a map fragment.', 'idle', 'stand', 0x1d3557),
      mkBeat('ACT II · GLIDE', 'Low-gravity updrafts carried Atlas effortlessly above rows of jagged spikes.', 'jump', 'leap', 0x2b5f82),
      mkBeat('ACT III · FROSTFALL', 'When the updraft cut out, Atlas plunged straight down onto the cryo deck.', 'fall', 'drop', 0x16425b, 4.2),
      mkBeat('ACT IV · BREAKOUT', 'With icy precision, Atlas marches into the heart of Deadloop.', 'run', 'sprint', 0x457b9d),
    ],
  },
  {
    characterId: 'roster-11',
    title: 'PHASE DRIFTER',
    origin: 'SECTOR 03 · VEIL LAB',
    quote: '"Solid walls are just polite suggestions."',
    beats: [
      mkBeat('ACT I · EXPERIMENT', 'Nova stepped into the Veil projector and learned to flicker between frames of reality.', 'idle', 'stand', 0x052c3f),
      mkBeat('ACT II · SLIP THROUGH', 'Magenta barriers parted like mist as Nova surged straight into the secure vault.', 'run', 'sprint', 0x0a6c7e),
      mkBeat('ACT III · DESYNC', 'Exiting phase a split-second early rattled Nova across the reinforced steel.', 'hurt', 'recoil', 0x183642, 4.2),
      mkBeat('ACT IV · UNSTOPPABLE', 'Mastering the exact phase cadence, Nova clears airlocks no machine can seal.', 'jump', 'leap', 0x008b9e),
    ],
  },
  {
    characterId: 'roster-12',
    title: 'STARLIGHT ARCHIVE',
    origin: 'SECTOR 03 · SKY PRISM',
    quote: '"Look up—the ceiling is only the next floor’s sky."',
    beats: [
      mkBeat('ACT I · OBSERVER', 'Astra calibrated the prism mirrors that split the simulation’s sunset into shards.', 'walk', 'pace', 0x1b264f),
      mkBeat('ACT II · ASCENSION', 'Trading gravity for momentum, Astra soared cleanly past twin ceiling lasers.', 'jump', 'leap', 0x274690),
      mkBeat('ACT III · REENTRY', 'A gravity flip caught her mid-leap, pancaking her flat onto the prism deck.', 'flat', 'splat', 0x213159, 4.2),
      mkBeat('ACT IV · CONSTELLATION', 'Every scar becomes a waypoint as Astra plots the fastest line to truth.', 'run', 'sprint', 0x3b6998),
    ],
  },
  {
    characterId: 'roster-13',
    title: 'REDLINE REBEL',
    origin: 'SECTOR 04 · CONTAINMENT',
    quote: '"They locked the exits. Good thing I prefer windows."',
    beats: [
      mkBeat('ACT I · BREACH', 'Rogue cut the alarm wire inside Containment and claimed the crimson visor.', 'idle', 'stand', 0x420d1c),
      mkBeat('ACT II · BLITZ', 'Vaulting through timed lasers without pausing, Rogue kept the guards chasing dust.', 'run', 'sprint', 0x7a1226),
      mkBeat('ACT III · AMBUSH', 'A floor piston kicked back hard—sending Rogue skidding across the hatch.', 'hurt', 'recoil', 0x5c1124, 4.2),
      mkBeat('ACT IV · JAILBREAK', 'No trap holds Rogue twice. One breath, one phase, straight to the beacon.', 'jump', 'leap', 0xa41623),
    ],
  },
  {
    characterId: 'roster-14',
    title: 'VELVET SHADOW',
    origin: 'SECTOR 03 · ECHO SANCTUM',
    quote: '"Silent steps open heavier doors than explosives."',
    beats: [
      mkBeat('ACT I · WATCHER', 'Wraith guarded the Echo Sanctum until the core started rewriting its own residents.', 'walk', 'pace', 0x2b1055),
      mkBeat('ACT II · WALL WEAVE', 'Clinging to vertical concrete, Wraith measured every laser gap by heartbeat.', 'wall-slide', 'slide', 0x43187a),
      mkBeat('ACT III · SHATTER', 'An unstable platform vanished beneath her boots, dropping her into a hard landing.', 'fall', 'drop', 0x301060, 4.2),
      mkBeat('ACT IV · RECKONING', 'Now Wraith walks out of the sanctum to erase the loop for good.', 'run', 'sprint', 0x6226a8),
    ],
  },
  {
    characterId: 'roster-15',
    title: 'NEON PULSE',
    origin: 'SECTOR 04 · SYNTH DECK',
    quote: '"Keep the beat, hold the wall, never stop spinning."',
    beats: [
      mkBeat('ACT I · RHYTHM', 'Lyra decoded the Deadloop soundtrack and found every laser cycles to the exact BPM.', 'idle', 'stand', 0x4a0e2f),
      mkBeat('ACT II · CHOREO', 'She turns deadly hallways into choreography—phasing through barriers on the snare.', 'run', 'sprint', 0x7d1149),
      mkBeat('ACT III · ENCORE CRASH', 'Missing one beat dropped Lyra flat across the glowing synth tiles.', 'flat', 'splat', 0x590f35, 4.2),
      mkBeat('ACT IV · FINALE', 'Back on her feet in half a second, Lyra owns the loudest room in Sector 4.', 'jump', 'leap', 0xb51763),
    ],
  },
  {
    characterId: 'roster-16',
    title: 'BLACK & GOLD',
    origin: 'SECTOR 01 · SMELTER ROW',
    quote: '"Tempered by failure, polished by speed."',
    beats: [
      mkBeat('ACT I · FORGE', 'Onyx survived Smelter Row’s collapse by riding falling steel beams like sleds.', 'walk', 'pace', 0x38220f),
      mkBeat('ACT II · SCRAMBLE', 'Hugging blazing walls, Onyx kicked straight upward toward the skylight vents.', 'wall-slide', 'slide', 0x5c3a11),
      mkBeat('ACT III · STRIKE', 'A rogue spark knocked her breathless onto the catwalk floor.', 'hurt', 'recoil', 0x442a10, 4.2),
      mkBeat('ACT IV · CROWN', 'Unbent and relentless, Onyx takes every gold par time in sight.', 'run', 'sprint', 0x8f5b14),
    ],
  },
  {
    characterId: 'roster-17',
    title: 'COBALT CHASER',
    origin: 'SECTOR 02 · AQUEDUCT',
    quote: '"Even if the door closes, my Echo keeps it open."',
    beats: [
      mkBeat('ACT I · CURRENT', 'Aria spent years syncing floodgates beneath the Abyss aqueducts.', 'idle', 'stand', 0x102542),
      mkBeat('ACT II · DOUBLE RUN', 'She planted her first Echo on a switch and ran effortlessly into daylight.', 'run', 'sprint', 0x1d4e89),
      mkBeat('ACT III · SLIP', 'Slick steel betrayed her boot—launching Aria headfirst down the drain shaft.', 'fall', 'drop', 0x133c55, 4.2),
      mkBeat('ACT IV · CLEAR SKY', 'Every floodgate conquered, Aria sprints past the final beacon flag.', 'jump', 'leap', 0x2a6fb0),
    ],
  },
  {
    characterId: 'roster-18',
    title: 'GREENLIGHT',
    origin: 'SECTOR 03 · TEST CHAMBER 18',
    quote: '"My copy went left. I went right. Both of us won."',
    beats: [
      mkBeat('ACT I · TEST SUBJECT', 'Echo was the very first runner synced with the live replay module.', 'walk', 'pace', 0x1b3a1a),
      mkBeat('ACT II · FEEDBACK', 'With lime tracers glowing behind her, she raced alongside two past selves.', 'run', 'sprint', 0x2e6417),
      mkBeat('ACT III · COLLISION', 'Two loops overlapped for one instant—flattening her cleanly onto the test pad.', 'flat', 'splat', 0x224b17, 4.2),
      mkBeat('ACT IV · SYNC MASTER', 'Now every room turns into a cooperative dance with time itself.', 'jump', 'leap', 0x4b8f29),
    ],
  },
  {
    characterId: 'roster-19',
    title: 'DUSK RUNNER',
    origin: 'SECTOR 04 · OUTER RING',
    quote: '"The sun never sets here—it just resets."',
    beats: [
      mkBeat('ACT I · WATCHTOWER', 'Sable watched four hundred failed attempts loop past the Outer Ring glass.', 'idle', 'stand', 0x2a1440),
      mkBeat('ACT II · VAULT', 'She kicked through locked airlocks and braced down razor-thin violet shafts.', 'wall-slide', 'slide', 0x47236b),
      mkBeat('ACT III · RECOIL', 'An apex beam grazed her shoulder and rattled her visor static.', 'hurt', 'recoil', 0x361854, 4.2),
      mkBeat('ACT IV · BREAKPOINT', 'Refusing another reset, Sable leaps toward the crack in the sky.', 'jump', 'leap', 0x6b359e),
    ],
  },
  {
    characterId: 'roster-20',
    title: 'ROSE PROTOCOL',
    origin: 'SECTOR 04 · CORE GARDEN',
    quote: '"Graceful under pressure. Lethal on the clock."',
    beats: [
      mkBeat('ACT I · LAST BLOOM', 'In the only glass dome spared by the Collapse, Kira trained in quiet focus.', 'idle', 'stand', 0x4a162b),
      mkBeat('ACT II · VELOCITY', 'Her rose jacket blurred across moving platforms before the steel even shifted.', 'run', 'sprint', 0x802348),
      mkBeat('ACT III · PETAL DROP', 'A sudden high-gravity flip pressed Kira flat onto the reinforced glass floor.', 'flat', 'splat', 0x611c36, 4.2),
      mkBeat('ACT IV · UNBROKEN', 'Rising effortlessly, Kira turns impossible rooms into signature victories.', 'jump', 'leap', 0xa6315e),
    ],
  },
  {
    characterId: 'builtin-kai',
    title: 'PROTOCOL: VANGUARD',
    origin: 'DEADLOOP · CYBER ARMOR 01',
    quote: '"Every failure writes the armor stronger. Dash forward."',
    beats: [
      mkBeat('ACT I · IGNITION', 'Forged inside the Solar Core, Kai’s cyan armor awakens as the countdown strikes zero.', 'idle', 'stand', 0x092338),
      mkBeat('ACT II · HYPER-DASH', 'Igniting twin directional thrusters, Kai slices horizontally across impossible chasms.', 'run', 'sprint', 0x0d4f73),
      mkBeat('ACT III · OVERLOAD', 'Heavy gravity crushed the prototype plating flat onto the steel—sparks blinding the deck.', 'flat', 'splat', 0x16384d, 4.2),
      mkBeat('ACT IV · TRUTH SEEKER', 'Armor humming at full output, Kai ascends all four worlds to end Deadloop.', 'jump', 'leap', 0x008fb3),
    ],
  },
  {
    characterId: 'builtin-nova',
    title: 'PROTOCOL: NOVA-X',
    origin: 'DEADLOOP · CYBER ARMOR 02',
    quote: '"Phase between the walls. Outlast the machine."',
    beats: [
      mkBeat('ACT I · AWAKENING', 'Coral reactor lines flare to life as NOVA-X steps out of the locked containment bay.', 'idle', 'stand', 0x3b0f21),
      mkBeat('ACT II · QUANTUM SLIP', 'Moving past magenta barriers like light through glass, she rewrites every corridor.', 'run', 'sprint', 0x73183b),
      mkBeat('ACT III · SHOCKWAVE', 'A twin laser burst slammed NOVA-X back, lighting her visor bright amber on impact.', 'hurt', 'recoil', 0x52142d, 4.2),
      mkBeat('ACT IV · ASCENDANT', 'With Dash, Phase, and Echo fused as one, NOVA-X claims the Final Loop.', 'jump', 'leap', 0xa8204c),
    ],
  },
];

export function getCharacterStory(characterId: string): CharacterStory {
  return CHARACTER_STORIES.find((s) => s.characterId === characterId) ?? CHARACTER_STORIES[0];
}
