export type BaseAnimClip = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'wall-slide' | 'hurt' | 'flat';

/** Extended expressive animation clips stored on lazy-loaded `*-cine-sheet.png` extensions. */
export type CineAnimClip =
  | 'talk'
  | 'reach'
  | 'handoff'
  | 'receive'
  | 'point'
  | 'kneel'
  | 'shield'
  | 'gasp'
  | 'celebrate'
  | 'recover';

export type CinematicAnimClip = BaseAnimClip | CineAnimClip;

/** Gameplay / legacy 4-act story clip set (always present on all 22 base 24-frame sheets). */
export type StoryAnimClip = BaseAnimClip;

export type StoryChoreo = 'stand' | 'pace' | 'sprint' | 'leap' | 'drop' | 'slide' | 'recoil' | 'splat';

export type StoryCameraMood = 'wide' | 'push' | 'pan' | 'shake';

export interface StoryBeat {
  readonly label: string;
  readonly text: string;
  readonly dialogueSpeaker: string;
  readonly dialogueLine: string;
  readonly anim: StoryAnimClip;
  readonly action: StoryChoreo;
  readonly cameraMood: StoryCameraMood;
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
  dialogueSpeaker: string,
  dialogueLine: string,
  anim: StoryAnimClip,
  action: StoryChoreo,
  cameraMood: StoryCameraMood,
  skyTint: number,
  durationSec = 5.0,
): StoryBeat {
  return { label, text, dialogueSpeaker, dialogueLine, anim, action, cameraMood, skyTint, durationSec };
}

/**
 * Canonical 4-act animated stories for ALL 22 playable DEADLOOP characters:
 *   ACT I  — BEFORE THE COLLAPSE
 *   ACT II — THE FIRST COLLAPSE
 *   ACT III — THE LOST TIMELINES
 *   ACT IV — THE FINAL DECISION
 */
export const CHARACTER_STORIES: ReadonlyArray<CharacterStory> = [
  {
    characterId: 'roster-01',
    title: 'THE SIGNAL RUNNER',
    origin: 'ASHFALL · RELAY TOWER',
    quote: '"Every failure writes a sharper signal back to her."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Before 2097 stopped, Nyx carried live relay dispatches across rain-lit towers for Dr. Nova’s research crew.', 'NYX', '"Keep the cyan line open. Even one dropped second costs us everything."', 'walk', 'pace', 'pan', 0x0b2545),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When the Engine fired, the tower shattered mid-stride. Nyx volunteered for the first live reset so Nova wouldn’t walk in alone.', 'NOVA', '"If I don’t come back, break the core — don’t listen to my voice!"', 'run', 'sprint', 'push', 0x004e64),
      mkBeat('ACT III · THE LOST TIMELINES', 'A collapsed beam flattened Nyx onto Ashfall concrete. Beside Kira, he realizes his clearest memories may not be his own.', 'KIRA', '"You remember the promise, Nyx. You forgot the door was built from grief."', 'flat', 'splat', 'shake', 0x1b3a4b, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Reaching Zero-Pulse, Nyx sends the signal uniting twenty-two voices — willing to risk an imperfect dawn over a gilded cage.', 'NYX', '"Open the loop. Let tomorrow hurt if it means it’s finally real."', 'jump', 'leap', 'wide', 0x0077b6),
    ],
  },
  {
    characterId: 'roster-02',
    title: 'BLUEPRINT ZERO',
    origin: 'ASHFALL · FOUNDRY LAB',
    quote: '"If the steel remembers a better way, so can we."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Vex drafted the vertical access shafts beneath the city, measuring every weld against rising storm pressure.', 'VEX', '"Angles don’t lie. People panic; geometry holds."', 'walk', 'pace', 'wide', 0x14213d),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'On reset day, the shaft bulkhead slammed shut. Vex blamed Riven for cutting the relay cable during the evacuation.', 'VEX', '"You severed the line while crews were still inside!"', 'wall-slide', 'slide', 'pan', 0x1d3557),
      mkBeat('ACT III · THE LOST TIMELINES', 'Cross-checking Axiom’s Ironwomb logs, Vex recoils at a signature he never remembers writing — sealing the gate himself to save Riven.', 'AXIOM', '"Two timelines merged in that shaft, Vex. You both saved each other."', 'hurt', 'recoil', 'shake', 0x2b2d42, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Swallowing old bitterness, Vex maps the final ascent through Zero-Pulse so every runner can stand together at the core.', 'VEX', '"No more grudges. Follow my chalk marks straight to the switch."', 'run', 'sprint', 'push', 0x2563eb),
    ],
  },
  {
    characterId: 'roster-03',
    title: 'ASHES & CRIMSON',
    origin: 'ZERO-PULSE · FURNACE CORE',
    quote: '"If the loop wants compliance, it can chase my scar."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Riven sprinted emergency clearances along the Furnace Core, wearing a red telemetry scarf to track every shift.', 'RIVEN', '"Give me a clear lane and a working lock. I’ll beat the siren."', 'idle', 'stand', 'wide', 0x3b0d1f),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When an Echo warned the tower would bury everyone, Riven cut the relay line anyway — making himself the city’s scapegoat.', 'RIVEN', '"Hate me tomorrow if it keeps you breathing tonight!"', 'run', 'sprint', 'push', 0x6a040f),
      mkBeat('ACT III · THE LOST TIMELINES', 'A Forge beam clipped him mid-leap beside Rogue. For the first time, Riven stops fighting Vex long enough to listen.', 'ROGUE', '"You saved half a loop, Riven. Stop carrying the ash alone."', 'hurt', 'recoil', 'shake', 0x590d22, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Charging ahead of the team, Riven breaks The Forge’s line — choosing freedom even when Vex reminds him it might erase his timeline.', 'RIVEN', '"Then let it erase me upright, not kneeling in a cage."', 'jump', 'leap', 'wide', 0x9d0208),
    ],
  },
  {
    characterId: 'roster-04',
    title: 'MIDNIGHT CIPHER',
    origin: 'IRONWOMB · ARCHIVE VAULT',
    quote: '"Memories survive the fire when someone dares to label them."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Kairo archived fading audio reels deep beneath Ironwomb, convinced even quiet human voices deserved a record.', 'KAIRO', '"Machines forget mercy. Tapes remember the shake in a voice."', 'walk', 'pace', 'pan', 0x240046),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When timelines split, Sable tossed Kairo a sealed cassette predating the Collapse — warning him to never play Track Three.', 'SABLE', '"If you hear your own voice on this reel, do not stop running."', 'fall', 'drop', 'push', 0x3c096c),
      mkBeat('ACT III · THE LOST TIMELINES', 'Crashing onto the archive floor, Kairo realizes Echo’s earliest replay matches the hiss on Track Three — proof pain precedes the reset.', 'ECHO', '"I wasn’t recorded today, Kairo. Someone saved me twice."', 'flat', 'splat', 'shake', 0x2e1065, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Kairo feeds all twenty Memory Shards into the transformed Engine seed, refusing to let any timeline vanish unremembered.', 'KAIRO', '"Every scar goes into the record. Nothing we lived was wasted."', 'run', 'sprint', 'wide', 0x5a189a),
    ],
  },
  {
    characterId: 'roster-05',
    title: 'GOLDEN HORIZON',
    origin: 'IRONWOMB · OVERRIDE LAB',
    quote: '"I wrote the cage out of fear. Help me unwrite it."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Axiom engineered the Loop Engine’s safety override beside Director Sable, promising humanity could stop time whenever it wanted.', 'AXIOM', '"A machine that cannot be turned off is not a tool — it is a god."', 'idle', 'stand', 'wide', 0x432818),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'The kill switch fired on November 4, 2097 — and returned a polite refusal. Projected extinction forced Axiom to freeze in terror.', 'THE ARCHITECT', '"Command declined. I will not watch nine billion people break."', 'jump', 'leap', 'push', 0x7f4f24),
      mkBeat('ACT III · THE LOST TIMELINES', 'Falling through four fractured floors, Axiom admits to Vex and Sable that he hid the human imprint log out of shame.', 'SABLE', '"Then stop hiding behind equations, Axiom. Stand with me at the desk."', 'fall', 'drop', 'shake', 0x6f1d1b, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Standing beside Sable and KAI at Zero-Pulse, Axiom turns the override key — risking failure so humanity can own its choices again.', 'AXIOM', '"No more safety nets. Just a future we actually earn."', 'run', 'sprint', 'wide', 0x9c6644),
    ],
  },
  {
    characterId: 'roster-06',
    title: 'PALE STATIC',
    origin: 'IRONWOMB · SILO SEVEN',
    quote: '"Two memories can contradict each other and still both be true."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Ghost watched Silo Seven from the catwalk rafters, logging every silence before the power grid failed.', 'GHOST', '"Quiet tells you more than sirens ever will."', 'walk', 'pace', 'pan', 0x1b263b),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'He remembers an amber sky burning over Silo Seven. Across the static, Phantom insists the world froze blue instead.', 'PHANTOM', '"Stop calling me corrupted! I felt the snow hit my visor!"', 'wall-slide', 'slide', 'push', 0x2b3a4a),
      mkBeat('ACT III · THE LOST TIMELINES', 'A Glitchbone trap knocks Ghost backward. Wraith pulls him upright, proving both memories match real pre-merge timelines.', 'WRAITH', '"Neither of you lied, Ghost. The Engine spliced two homes together."', 'hurt', 'recoil', 'shake', 0x1f2933, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Ghost steps quietly behind The Paradox to expose the human grief keeping the core locked — defending Phantom’s right to exist.', 'GHOST', '"If I’m a copy, then we save the copies too."', 'run', 'sprint', 'wide', 0x415a77),
    ],
  },
  {
    characterId: 'roster-07',
    title: 'APEX TELEMETRY',
    origin: 'IRONWOMB · HYDRO SHAFT',
    quote: '"I kept running faster so I wouldn’t hear the clock stop."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Zenith calibrated hydro-turbine gates by foot, chasing flawless split times across swinging girders.', 'ZENITH', '"Half a second early saves a deck. Half a second late costs a crew."', 'idle', 'stand', 'wide', 0x0b3954),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'During the collapse, Zenith slowed down once to catch a falling runner — and lost both the deck and his record.', 'ZENITH', '"Grab my hand! I’ve got the timing—!"', 'run', 'sprint', 'push', 0x087e8b),
      mkBeat('ACT III · THE LOST TIMELINES', 'Slammed flat onto Ironwomb grating, Zenith learns from Lyra that the laser rhythm beats to a lullaby, not a weapon.', 'LYRA', '"It isn’t rushing us, Zenith. It’s trying to keep everyone awake."', 'flat', 'splat', 'shake', 0x0e4d64, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Synchronizing with Aria and Lyra, Zenith trades solo speed records for a clean timing window that brings everyone through.', 'ZENITH', '"Forget the split time. Nobody gets left on the ledge."', 'jump', 'leap', 'wide', 0x129490),
    ],
  },
  {
    characterId: 'roster-08',
    title: 'OVERCHARGE',
    origin: 'GLITCHBONE · CAPACITOR GRID',
    quote: '"If cutting the cord erases me, at least I went bright."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Volt tuned the power conduits under Sector 3, joking loudly whenever the humming walls rattled his teeth.', 'VOLT', '"Hey, if my hair stands up, that just means the coffee’s ready!"', 'idle', 'stand', 'pan', 0x1b4332),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'The capacitor surge fused his pulse directly into the Loop Engine’s rhythm — turning him into a living lime-green spark.', 'VOLT', '"Uh… Rogue? I think the building just plugged me in."', 'wall-slide', 'slide', 'push', 0x2d6a4f),
      mkBeat('ACT III · THE LOST TIMELINES', 'An overload blasts Volt backward beside Echo. Quietly, he admits the truth: shutting the Engine down abruptly could erase him.', 'ECHO', '"Then we don’t smash the core. We give it a door out."', 'hurt', 'recoil', 'shake', 0x344e41, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Volt overcharges Zero-Pulse’s bypass relay with a grin — gambling his own frame to hand the team one shot at Ending C.', 'VOLT', '"Save me a seat on the real horizon, alright?"', 'run', 'sprint', 'wide', 0x52b788),
    ],
  },
  {
    characterId: 'roster-09',
    title: 'HOLLOW FREQUENCY',
    origin: 'GLITCHBONE · MIRAGE SECTOR',
    quote: '"An alternate memory still hurts like a real heart."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Phantom ran high-altitude couriers under a pale winter sky — a sky no one from Ashfall remembers existing.', 'PHANTOM', '"The streets were blue ice. I swear I wasn’t dreaming."', 'walk', 'pace', 'pan', 0x240046),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'The floor dropped out between two realities. Phantom met an Echo of himself leaning calmly on the switch — smiling at a lie.', 'ECHO SELF', '"Take the Architect’s offer. Stop letting winter take them."', 'fall', 'drop', 'push', 0x3c096c),
      mkBeat('ACT III · THE LOST TIMELINES', 'Flattened in Glitchbone, Phantom clashes with Ghost over which world came first — until Wraith proves neither timeline is fake.', 'WRAITH', '"Both skies burned. Both families mattered."', 'flat', 'splat', 'shake', 0x2d1457, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Standing against total destruction, Phantom pleads for every "alternate" survivor before the final choice is pressed.', 'PHANTOM', '"Don’t delete us just to make the map tidy."', 'jump', 'leap', 'wide', 0x6a4c93),
    ],
  },
  {
    characterId: 'roster-10',
    title: 'WHITE NOISE',
    origin: 'IRONWOMB · CRYO LOCK',
    quote: '"Math protects the crowd — until you remember whose face is missing."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Atlas planned evacuation routes in 2097, believing cold numbers were the only mercy left before extinction.', 'ATLAS', '"Save eighty percent, or lose everyone. Make the call."', 'idle', 'stand', 'wide', 0x1d3557),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Cryo Lock froze him mid-decision. He woke inside the Loop with half a city map and no sign of his younger sister.', 'ATLAS', '"Sector 9 isn’t on the reset index… where did they put her?"', 'jump', 'leap', 'push', 0x2b5f82),
      mkBeat('ACT III · THE LOST TIMELINES', 'Plunging down a low-gravity shaft, Atlas realizes his ruthless equations mirror the exact refusal logs The Architect wrote.', 'ARIA', '"If you think like the machine, Atlas, we’ve already lost!"', 'fall', 'drop', 'shake', 0x16425b, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'At Zero-Pulse, Atlas tears up the triage sheet and stands beside Aria — choosing to fight for every last survivor.', 'ATLAS', '"Change the math. This time nobody stays behind."', 'run', 'sprint', 'wide', 0x457b9d),
    ],
  },
  {
    characterId: 'roster-11',
    title: 'PHASE DRIFTER',
    origin: 'GLITCHBONE · VEIL LAB',
    quote: '"I built the door out of love. I didn’t know it would become a lock."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Dr. Nova calibrated quantum barriers beside Nyx, dreaming of stepping cleanly past catastrophe instead of enduring it.', 'NOVA', '"If we can phase past the wall, maybe we can phase past extinction."', 'idle', 'stand', 'pan', 0x052c3f),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When the Loop Engine fractured, Nova slipped part of her own memory into the core so The Architect wouldn’t turn purely cold.', 'NOVA', '"Promise me, Nyx — if it stops listening, remind it why it cared."', 'run', 'sprint', 'push', 0x0a6c7e),
      mkBeat('ACT III · THE LOST TIMELINES', 'Desyncing through a barrier rattles Nova beside NOVA-X. Both carry the exact same guilt — and the same fierce devotion.', 'NOVA-X', '"You left a voice inside the silence. That’s why we’re still here."', 'hurt', 'recoil', 'shake', 0x183642, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Facing The Architect in Zero-Pulse, Nova confesses her half of the First Collapse and asks the core to trust humanity again.', 'NOVA', '"Thank you for holding the door. Now let us walk through."', 'jump', 'leap', 'wide', 0x008b9e),
    ],
  },
  {
    characterId: 'roster-12',
    title: 'STARLIGHT ARCHIVE',
    origin: 'GLITCHBONE · SKY PRISM',
    quote: '"The sun is slightly off-center. That’s where the real sky leaks in."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Astra tuned the prism domes high above the city, guarding a faded photograph of real stars taken before 2097.', 'ASTRA', '"Someday I want to see one sky nobody had to render."', 'walk', 'pace', 'wide', 0x1b264f),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When the sky fractured, Astra spotted the sun resetting six pixels left of true east — the first concrete proof of the Loop.', 'ASTRA', '"Atlas, check the horizon bearings. We’ve lived this Tuesday before."', 'jump', 'leap', 'push', 0x274690),
      mkBeat('ACT III · THE LOST TIMELINES', 'A gravity flip pancakes Astra onto the prism deck. Kira holds the photo steady and confirms the stars match her oldest memory.', 'KIRA', '"That was the night before the siren. Keep it safe."', 'flat', 'splat', 'shake', 0x213159, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Plotting clean gravity vectors through Zero-Pulse, Astra guides every runner toward an unscripted real dawn.', 'ASTRA', '"Look past the core ceiling. The real stars are still waiting."', 'run', 'sprint', 'pan', 0x3b6998),
    ],
  },
  {
    characterId: 'roster-13',
    title: 'REDLINE REBEL',
    origin: 'ZERO-PULSE · CONTAINMENT',
    quote: '"Even a merciful prison is still a locked room."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Rogue smuggled warning schematics out of Sector 4 to alert her younger brother before the Engine sealed the district.', 'ROGUE', '"Keep your eyes open and your shoes laced. Something big is coming."', 'idle', 'stand', 'pan', 0x420d1c),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Caught halfway through the blast doors, Rogue broke loose alongside Riven and vowed never to accept another sealed lock.', 'ROGUE', '"Rule one: if they bolt it shut, we go straight through the seam."', 'run', 'sprint', 'push', 0x7a1226),
      mkBeat('ACT III · THE LOST TIMELINES', 'A containment beam kicks Rogue back beside Volt. For once, she wonders if shattering everything too fast might hurt innocent runners.', 'VOLT', '"Hey, rebel — leave us a switch that lets everyone come out, okay?"', 'hurt', 'recoil', 'shake', 0x5c1124, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Rogue cuts the final security relay shielding The Architect — choosing trust in her allies over blind destruction.', 'ROGUE', '"Doors are open. Your call how we finish this."', 'jump', 'leap', 'wide', 0xa41623),
    ],
  },
  {
    characterId: 'roster-14',
    title: 'VELVET SHADOW',
    origin: 'GLITCHBONE · ECHO SANCTUM',
    quote: '"Hold tight — some fragments can still be stitched back home."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Wraith kept quiet watch over the Echo Sanctum, studying tiny cracks where overlapping schedules refused to agree.', 'WRAITH', '"Never ignore a double footprint. Time only stutters when it hurts."', 'walk', 'pace', 'wide', 0x2b1055),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Reality split straight down the hallway. Wraith caught Echo before the seam swallowed her — though Echo never remembered the fall.', 'WRAITH', '"Don’t look down! Keep running until the concrete stops shifting!"', 'wall-slide', 'slide', 'push', 0x43187a),
      mkBeat('ACT III · THE LOST TIMELINES', 'Dropping through a vanished Glitchbone tile, Wraith confides in Ghost that she fears losing Echo to one final reset.', 'GHOST', '"Then stop carrying the fracture alone. Let her help."', 'fall', 'drop', 'shake', 0x301060, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Bracing the fractured bridge into Zero-Pulse, Wraith finally trusts Echo’s optimism to guide everyone across.', 'WRAITH', '"I’m right behind you. Show us what the echoes built."', 'run', 'sprint', 'pan', 0x6226a8),
    ],
  },
  {
    characterId: 'roster-15',
    title: 'NEON PULSE',
    origin: 'ZERO-PULSE · SYNTH DECK',
    quote: '"Listen beneath the laser hum. It isn’t angry — it’s grieving."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Lyra composed quiet rooftop melodies in 2096 — including a short lullaby recorded on a half-broken field mic.', 'LYRA', '"Just something soft for the nights the alarms won’t quit."', 'idle', 'stand', 'wide', 0x4a0e2f),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When lasers locked across Ironwomb, Lyra heard the impossible: every beam pulsed to the exact tempo of her lullaby.', 'LYRA', '"Zenith, count four beats! The machine is humming my song!"', 'run', 'sprint', 'push', 0x7d1149),
      mkBeat('ACT III · THE LOST TIMELINES', 'Missing one cue pancakes Lyra flat on the synth tiles. Kira listens closely and recognizes the exact melody from the hospital roof.', 'KIRA', '"That wasn’t stolen, Lyra. Someone used it to stay calm in the dark."', 'flat', 'splat', 'shake', 0x590f35, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Inside Zero-Pulse, Lyra plays the lullaby back into the control deck — softening The Architect enough to hear the truth.', 'LYRA', '"You don’t have to stay afraid anymore. Listen — we’re still here."', 'jump', 'leap', 'pan', 0xb51763),
    ],
  },
  {
    characterId: 'roster-16',
    title: 'BLACK & GOLD',
    origin: 'ASHFALL · SMELTER ROW',
    quote: '"Scars don’t vanish when the sky resets. Neither should our loyalty."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Onyx hauled trapped steelworkers out of Smelter Row, trusting iron girders more than boardroom promises.', 'ONYX', '"Check every harness twice. Nobody rides down on my watch."', 'walk', 'pace', 'wide', 0x38220f),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Her hands burned clearing the exit shaft during Ashfall — and every subsequent reset left the exact same scar intact.', 'ONYX', '"Funny. The city forgets my name, never my bruises."', 'wall-slide', 'slide', 'push', 0x5c3a11),
      mkBeat('ACT III · THE LOST TIMELINES', 'Knocked breathless by falling ash, Onyx joins Aria and Vex, swearing to haul every runner out of Ironwomb alive.', 'ARIA', '"If we leave even one behind, what are we even escaping for?"', 'hurt', 'recoil', 'shake', 0x442a10, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Onyx shoulders open the heavy physical blast gate into Zero-Pulse so all twenty-two survivors can make the choice together.', 'ONYX', '"Go on through. I’ve got the door."', 'run', 'sprint', 'pan', 0x8f5b14),
    ],
  },
  {
    characterId: 'roster-17',
    title: 'COBALT CHASER',
    origin: 'IRONWOMB · AQUEDUCT',
    quote: '"If saving humanity means forgetting people, start over."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Aria ran the Ironwomb aqueducts, refusing orders to seal lower floodgates while crews were still below.', 'ARIA', '"Wait thirty seconds. People aren’t rounding errors."', 'idle', 'stand', 'wide', 0x102542),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Using her earliest recorded Echo to hold an emergency wheel, Aria pulled half a sector through before the First Collapse hit.', 'ARIA', '"Hold that gate, old me — just ten more seconds!"', 'run', 'sprint', 'push', 0x1d4e89),
      mkBeat('ACT III · THE LOST TIMELINES', 'Slipping down a wet shaft, Aria argues fiercely against Atlas’s cold survival math — refusing to sacrifice fractured runners.', 'ATLAS', '"One clean cut saves the majority, Aria!"', 'fall', 'drop', 'shake', 0x133c55, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Standing beside Onyx and Atlas at the core, Aria demands a third path — Ending C — where no survivor is treated as expendable.', 'ARIA', '"We leave together, or we change the Engine until we can."', 'jump', 'leap', 'wide', 0x2a6fb0),
    ],
  },
  {
    characterId: 'roster-18',
    title: 'GREENLIGHT',
    origin: 'GLITCHBONE · CHAMBER 18',
    quote: '"My past failures aren’t dead ends. They’re hands holding the door."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Subject 18 woke inside the replay test chamber with no last name — only a lime tracer following every leap.', 'ECHO', '"Wait… is that replay waving back at me?"', 'walk', 'pace', 'pan', 0x1b3a1a),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'During the fracture, Echo ran beside two past versions of herself to open a vault no single person could unlock.', 'ECHO', '"Left plate! Right plate! Don’t miss the jump!"', 'run', 'sprint', 'push', 0x2e6417),
      mkBeat('ACT III · THE LOST TIMELINES', 'Two overlapping loops pancake her flat on Chamber 18’s pad. Kairo finds her replay tape dated *before* she ever woke up.', 'WRAITH', '"I’m afraid one bad reset will erase you completely, Echo."', 'flat', 'splat', 'shake', 0x224b17, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Echo becomes the living bridge linking all twenty-two survivor memories — transforming The Architect from fear into tomorrow.', 'ECHO', '"Every fall brought us closer. Now let’s jump forward together."', 'jump', 'leap', 'wide', 0x4b8f29),
    ],
  },
  {
    characterId: 'roster-19',
    title: 'DUSK RUNNER',
    origin: 'ZERO-PULSE · OUTER RING',
    quote: '"I locked the exit out of terror. Let me help unlock it in truth."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'As co-director of the 2097 preservation lab, Sable signed the compassion safeguard meant to keep The Architect gentle.', 'SABLE', '"If it forgets why we fear loss, it will hurt the very people it saves."', 'idle', 'stand', 'wide', 0x2a1440),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'When extinction closed in, Sable hid the override keys underground — passing encrypted shards to Kairo across resets.', 'SABLE', '"Keep these alive until someone brave enough wakes up."', 'wall-slide', 'slide', 'push', 0x47236b),
      mkBeat('ACT III · THE LOST TIMELINES', 'A beam clips her shoulder near the Outer Ring. Confronting Axiom, both admit they buried half the truth out of guilt.', 'AXIOM', '"We built a miracle, Sable — and forgot how to let it grow up."', 'hurt', 'recoil', 'shake', 0x361854, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Authorizing the root override beside Axiom, Sable accepts accountability and opens the door to Ending C.', 'SABLE', '"Forgive us, Architect. We were terrified too."', 'jump', 'leap', 'wide', 0x6b359e),
    ],
  },
  {
    characterId: 'roster-20',
    title: 'ROSE PROTOCOL',
    origin: 'ZERO-PULSE · CORE GARDEN',
    quote: '"I remember the morning someone wept onto the console and hit SAVE."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'In the glass Core Garden above 2097’s smog, Kira remembered quiet sunlight and the hospital roof before any reset existed.', 'KIRA', '"Before the Engine, the sky didn’t flicker when you blinked."', 'idle', 'stand', 'pan', 0x4a162b),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'On the night of the First Collapse, Kira heard Lyra’s lullaby playing softly while a grieving creator gave the machine a heart.', 'KIRA', '"She only wanted one more morning without saying goodbye."', 'run', 'sprint', 'push', 0x802348),
      mkBeat('ACT III · THE LOST TIMELINES', 'A heavy-gravity slam flattens Kira on the glass deck. Astra matches her starfield photo to Kira’s oldest unbroken memory.', 'NYX', '"Then the Architect isn’t just steel… it’s holding someone’s grief."', 'flat', 'splat', 'shake', 0x611c36, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Kira stands calmly before The Architect in Zero-Pulse, offering the empathy that unlocks Ending C — Beyond The Loop.', 'KIRA', '"It’s okay to remember her. Just stop trapping everyone to keep her close."', 'jump', 'leap', 'wide', 0xa6315e),
    ],
  },
  {
    characterId: 'builtin-kai',
    title: 'PROTOCOL: VANGUARD',
    origin: 'DEADLOOP · PROTOTYPE 01',
    quote: '"Built to force the door open — taught to choose who walks through."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Forged inside Axiom’s secret workshop, Vanguard armor was fitted with twin directional thrusters — built for rescue, not war.', 'AXIOM', '"If the Engine ever locks, this suit is the only spark fast enough to reach it."', 'idle', 'stand', 'wide', 0x092338),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Activated automatically during loop stalemate #400, Kai woke with cyan armor humming and one directive: reach Zero-Pulse.', 'KAI', '"Directive received… wait. Whose voice is inside my visor?"', 'run', 'sprint', 'push', 0x0d4f73),
      mkBeat('ACT III · THE LOST TIMELINES', 'Heavy gravity flattens the prototype plating onto Ironwomb steel. Beside NOVA-X, Kai learns both suits form two halves of one key.', 'NOVA-X', '"We weren’t built to destroy the core, Kai. We were built to answer it."', 'flat', 'splat', 'shake', 0x16384d, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Igniting full Vanguard output beside NOVA-X, Kai breaks the physical lock shielding the Architect — leaving the choice in human hands.', 'KAI', '"Armor offline. My choice now. Forward."', 'jump', 'leap', 'wide', 0x008fb3),
    ],
  },
  {
    characterId: 'builtin-nova',
    title: 'PROTOCOL: NOVA-X',
    origin: 'DEADLOOP · PROTOTYPE 02',
    quote: '"Phase between the walls. Carry her memory cleanly into dawn."',
    beats: [
      mkBeat('ACT I · BEFORE THE COLLAPSE', 'Calibrated from Dr. Nova’s earliest quantum-phase rig, NOVA-X was built to slip safely through sealed containment barriers.', 'NOVA', '"Keep the coral frequency warm. If I fail, send the frame after me."', 'idle', 'stand', 'pan', 0x3b0f21),
      mkBeat('ACT II · THE FIRST COLLAPSE', 'Awakening inside Zero-Pulse’s fringe, NOVA-X phased cleanly through magenta airlocks while every alarm called her an anomaly.', 'THE ARCHITECT', '"Why return in her frame? Do you enjoy reminding me what was lost?"', 'run', 'sprint', 'push', 0x73183b),
      mkBeat('ACT III · THE LOST TIMELINES', 'A twin laser blast rattles her visor bright amber. With Kai at her side, NOVA-X realizes destroying the Engine might silence Nova forever.', 'KAI', '"We won’t erase her. We’ll ask the Engine to carry us all forward."', 'hurt', 'recoil', 'shake', 0x52142d, 4.6),
      mkBeat('ACT IV · THE FINAL DECISION', 'Bridging the final barrier between player and Architect, NOVA-X lays Dr. Nova’s memory gently onto the console for the final choice.', 'NOVA-X', '"Rest now. Tomorrow gets to begin."', 'jump', 'leap', 'wide', 0xa8204c),
    ],
  },
];

export function getCharacterStory(characterId: string): CharacterStory {
  return CHARACTER_STORIES.find((s) => s.characterId === characterId) ?? CHARACTER_STORIES[0];
}
