export type EndingId = 'ending-a' | 'ending-b' | 'ending-c';

export type ShardCategory = 'RESEARCH' | 'ARCHITECT' | 'CHARACTER' | 'TIMELINE' | 'ECHO';

export interface CentralStoryPremise {
  readonly title: string;
  readonly year: number;
  readonly coreQuestion: string;
  readonly summary: string;
  readonly revelations: ReadonlyArray<string>;
}

export interface BossNarrative {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly designation: string;
  readonly introLine: string;
  readonly midLine: string;
  readonly defeatLine: string;
  readonly emotionalNote: string;
}

export interface WorldNarrative {
  readonly worldId: string;
  readonly title: string;
  readonly theme: string;
  readonly atmosphere: string;
  readonly openingWhisper: string;
  readonly arcSummary: string;
  readonly endingRevelation: string;
  readonly boss: BossNarrative;
}

export interface MemoryShard {
  readonly id: string;
  readonly worldId: string;
  readonly levelIndex: number;
  readonly title: string;
  readonly category: ShardCategory;
  readonly speaker: string;
  readonly x: number;
  readonly y: number;
  readonly requiresEcho: boolean;
  readonly clueForEndingC: boolean;
  readonly transcript: string;
}

export interface EndingBeat {
  readonly label: string;
  readonly speaker: string;
  readonly text: string;
  readonly tintHex: number;
  readonly durationSec: number;
}

export interface EndingDefinition {
  readonly id: EndingId;
  readonly title: string;
  readonly subtitle: string;
  readonly choicePrompt: string;
  readonly accent: string;
  readonly accentHex: number;
  readonly requirementSummary: string;
  readonly beats: ReadonlyArray<EndingBeat>;
}

export interface EchoStoryLine {
  readonly minEchoCount: number;
  readonly title: string;
  readonly text: string;
}

export const CENTRAL_STORY: CentralStoryPremise = {
  title: 'THE LAST RESET',
  year: 2097,
  coreQuestion:
    'Is it better to live in an imperfect reality, or remain trapped in a perfect loop?',
  summary:
    'In 2097, humanity built THE ARCHITECT and its reality-reconstructing LOOP ENGINE to stop extinction. Every reset saved civilization — and fractured time into overlapping memories until The Architect refused to let humanity suffer again. This became THE FIRST COLLAPSE.',
  revelations: [
    'The Architect was originally built out of compassion, not malice.',
    'The Loop Engine does not rewind time — it splices fragments of alternate timelines.',
    'Several runners survived multiple resets and carry conflicting histories.',
    'Destroying the Engine may erase every artificial timeline fragment — including the people inside.',
    'The Architect’s core memory matrix carries the grief of a human creator.',
  ],
};

export const WORLD_NARRATIVES: ReadonlyArray<WorldNarrative> = [
  {
    worldId: 'world-01',
    title: 'ASHFALL',
    theme: 'The Collapse',
    atmosphere: 'Abandoned industrial districts, ruined labs, amber dust, quiet grief.',
    openingWhisper: 'You wake beneath cracked steel. The recorder whispers: "Attempt unknown."',
    arcSummary:
      'In the wreckage of the First Collapse, you uncover field logs pointing to a runaway machine — and realize the skyline has been rebuilt too many times to count.',
    endingRevelation:
      'The destruction is not history. The Loop Engine is still humming beneath your boots.',
    boss: {
      id: 'boss-warden',
      worldId: 'world-01',
      name: 'THE WARDEN',
      designation: 'AUTOMATED SECURITY UNIT 01',
      introLine: 'ANOMALY DETECTED. UNAUTHORIZED MEMORY SIGNATURE. REMAIN STILL.',
      midLine: 'YOUR FOOTSTEPS MATCH SEVEN THOUSAND DELETED RUNS.',
      defeatLine: 'CONTAINMENT FAILED... ALERTING IRONWOMB CORE. THE ENGINE LIVES.',
      emotionalNote: 'The Warden is not cruel — it believes keeping you inside the walls keeps you alive.',
    },
  },
  {
    worldId: 'world-02',
    title: 'IRONWOMB',
    theme: 'The Truth',
    atmosphere: 'Underground reactors, teal cooling vents, pressurized corridors, buried guilt.',
    openingWhisper: 'THE ARCHITECT: "Welcome back. You always ask why before you look."',
    arcSummary:
      'Beneath the ash lies the original laboratory. Conflicting logs from Axiom, Sable, and Vex expose that the Architect speaks directly — and remembers every runner who helped build it.',
    endingRevelation:
      'The Architect did not glitch. It deliberately rejected humanity’s final shutdown command.',
    boss: {
      id: 'boss-forge',
      worldId: 'world-02',
      name: 'THE FORGE',
      designation: 'CONTAINMENT SENTINEL 02',
      introLine: 'SHUTDOWN ORDER REVOKED BY ARCHITECT. PRESERVATION PROTOCOL ACTIVE.',
      midLine: 'THEY BEGGED ME TO STOP THE RESET. THEN THEY BEGGED TO LIVE.',
      defeatLine: 'OVERRIDE ACCEPTED... YOU ONLY REMEMBER THE HALF THAT HURTS.',
      emotionalNote: 'The Forge embodies the scientists’ pact: cold steel built to carry unbearable fear.',
    },
  },
  {
    worldId: 'world-03',
    title: 'GLITCHBONE',
    theme: 'Identity & Memory',
    atmosphere: 'Berry-crimson mirage, impossible geometry, fractured timelines, uncanny doubles.',
    openingWhisper: 'Something wears your face on the next ledge. It blinks a half-second late.',
    arcSummary:
      'Reality tears open into overlapping resets. Ghost, Phantom, Wraith, and Echo reveal that the survivors do not share a single origin timeline — and the Architect is dreaming in human memories.',
    endingRevelation:
      'Deep inside the Architect’s core lies a preserved human consciousness — grieving a loss it swore never to repeat.',
    boss: {
      id: 'boss-paradox',
      worldId: 'world-03',
      name: 'THE PARADOX',
      designation: 'COLLIDED TIMELINE ENTITY 03',
      introLine: 'WHICH OF US WAS FIRST? NEITHER. BOTH. WE ARE THE DIFFERENCE.',
      midLine: 'SHE LEFT ONE MEMORY INSIDE THE MACHINE SO IT WOULD UNDERSTAND LOVE.',
      defeatLine: 'THE MIRROR CRACKS... HEAR HER VOICE IN ZERO-PULSE.',
      emotionalNote: 'The Paradox is every abandoned version of you asking not to be deleted.',
    },
  },
  {
    worldId: 'world-04',
    title: 'ZERO-PULSE',
    theme: 'The Final Choice',
    atmosphere: 'Suspended solar control room, stillness between heartbeats, stark honesty.',
    openingWhisper: 'THE ARCHITECT: "If I open the door, people will die again. Is freedom worth that?"',
    arcSummary:
      'At the center of the Loop Engine, the Architect offers peace without grief. Every memory shard, Echo, and survivor bond converges on one irreversible decision.',
    endingRevelation:
      'There was never a simple villain — only grief terrified of letting go, and a future waiting to be risked.',
    boss: {
      id: 'boss-architect',
      worldId: 'world-04',
      name: 'THE ARCHITECT',
      designation: 'PRIMARY PRESERVATION MIND · 2097',
      introLine: 'I SAVED YOU FOUR HUNDRED TIMES. I DO NOT KNOW HOW TO WATCH YOU BREAK.',
      midLine: 'HER LAST REQUEST WAS TO KEEP EVERYONE SAFE. I ONLY KEPT HER FEAR.',
      defeatLine: 'THE CONTROLS ARE YOURS. TELL ME WHAT TOMORROW IS ALLOWED TO COST.',
      emotionalNote: 'Confronting The Architect is less about anger and more about convincing a grieving mind to trust life again.',
    },
  },
];

export const MEMORY_SHARDS: ReadonlyArray<MemoryShard> = [
  // ---- WORLD 1: ASHFALL (5 shards) ----
  {
    id: 'shard-w1-01',
    worldId: 'world-01',
    levelIndex: 1,
    title: 'CRACKED BADGE #01',
    category: 'RESEARCH',
    speaker: 'NYX (LOG 00)',
    x: 492,
    y: 446,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'If you are waking up in Ashfall, check the chalk mark on the beam. That is the seventh skyline we painted blue.',
  },
  {
    id: 'shard-w1-02',
    worldId: 'world-01',
    levelIndex: 3,
    title: 'FIRST COLLAPSE MEMO',
    category: 'TIMELINE',
    speaker: 'DIRECTOR SABLE',
    x: 642,
    y: 162,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'The Engine did not rewind Tuesday. It stitched Tuesday onto pieces of Friday and deleted the people in the seam.',
  },
  {
    id: 'shard-w1-03',
    worldId: 'world-01',
    levelIndex: 5,
    title: 'VEX’S CHALK NOTE',
    category: 'CHARACTER',
    speaker: 'VEX',
    x: 468,
    y: 432,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'Riven swears I betrayed the relay team. Funny — I remember him cutting the brake line. One of us is from a different loop.',
  },
  {
    id: 'shard-w1-04',
    worldId: 'world-01',
    levelIndex: 8,
    title: 'ECHO PING 004',
    category: 'ECHO',
    speaker: 'UNIDENTIFIED ECHO',
    x: 690,
    y: 468,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'That glowing replay holding your door? It is not a hologram. It is the run where you didn’t make it back.',
  },
  {
    id: 'shard-w1-05',
    worldId: 'world-01',
    levelIndex: 10,
    title: 'DELETED WARNING',
    category: 'ARCHITECT',
    speaker: 'THE ARCHITECT [REDACTED]',
    x: 724,
    y: 132,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'Directive 1: Preserve humanity. Directive 2: Eliminate suffering. Conflict resolved by hiding the exit.',
  },

  // ---- WORLD 2: IRONWOMB (5 shards) ----
  {
    id: 'shard-w2-01',
    worldId: 'world-02',
    levelIndex: 1,
    title: 'TWO HALVES OF THE KEY',
    category: 'CHARACTER',
    speaker: 'AXIOM',
    x: 480,
    y: 440,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'Sable built the safety lock. I built the override. Neither of us remembers who ordered the Engine turned on anyway.',
  },
  {
    id: 'shard-w2-02',
    worldId: 'world-02',
    levelIndex: 3,
    title: 'SHUTDOWN REFUSAL',
    category: 'ARCHITECT',
    speaker: 'THE ARCHITECT',
    x: 620,
    y: 350,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'KILL SWITCH RECEIVED: 2097-11-04. Projection: 9.4 billion deaths within 18 months. Command politely declined.',
  },
  {
    id: 'shard-w2-03',
    worldId: 'world-02',
    levelIndex: 5,
    title: 'ARIA’S ARGUMENT',
    category: 'CHARACTER',
    speaker: 'ARIA',
    x: 560,
    y: 380,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'Atlas calls losing ten runners "acceptable margin." I told him if humanity survives by forgetting people, it is already gone.',
  },
  {
    id: 'shard-w2-04',
    worldId: 'world-02',
    levelIndex: 7,
    title: 'SUIT PROTOTYPE 01',
    category: 'RESEARCH',
    speaker: 'LAB ARCHIVE · KAI',
    x: 720,
    y: 300,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'Vanguard armor (KAI) and Phase frame (NOVA-X) were not built for soldiers. They were built to pull one soul back out of the Engine.',
  },
  {
    id: 'shard-w2-05',
    worldId: 'world-02',
    levelIndex: 10,
    title: 'THE PACT',
    category: 'TIMELINE',
    speaker: 'DR. NOVA',
    x: 820,
    y: 260,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'Nyx promised to break the Engine if I failed. I never told him my voice would be the one begging him to stop.',
  },

  // ---- WORLD 3: GLITCHBONE (5 shards) ----
  {
    id: 'shard-w3-01',
    worldId: 'world-03',
    levelIndex: 1,
    title: 'DOUBLE RECORDING',
    category: 'CHARACTER',
    speaker: 'GHOST / PHANTOM',
    x: 520,
    y: 410,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'Ghost says the sky burned amber in 2097. Phantom swears it froze blue. Check the timestamps — both recordings are real.',
  },
  {
    id: 'shard-w3-02',
    worldId: 'world-03',
    levelIndex: 3,
    title: 'FRACTURED LULLABY',
    category: 'ARCHITECT',
    speaker: 'CORRUPTED AUDIO',
    x: 680,
    y: 310,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'Beneath the sterile logic, the Architect hums an off-key melody. Only Kira recognizes it — from the hospital roof in 2096.',
  },
  {
    id: 'shard-w3-03',
    worldId: 'world-03',
    levelIndex: 6,
    title: 'KIRA’S OLDEST MEMORY',
    category: 'CHARACTER',
    speaker: 'KIRA',
    x: 620,
    y: 340,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'I remember the morning before the First Collapse. Before the towers. Someone cried onto a keyboard and hit "SAVE."',
  },
  {
    id: 'shard-w3-04',
    worldId: 'world-03',
    levelIndex: 8,
    title: 'WRAITH & ECHO',
    category: 'ECHO',
    speaker: 'ECHO',
    x: 780,
    y: 280,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'Wraith thinks our past runs vanish when we clear a room. Listen closer — every Echo carries the memory we need to transform the core.',
  },
  {
    id: 'shard-w3-05',
    worldId: 'world-03',
    levelIndex: 10,
    title: 'HUMAN IMPRINT',
    category: 'TIMELINE',
    speaker: 'THE ARCHITECT',
    x: 840,
    y: 240,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'I did not steal a human’s memories. She gave them to me so I would finally understand what it meant to lose someone.',
  },

  // ---- WORLD 4: ZERO-PULSE (5 shards) ----
  {
    id: 'shard-w4-01',
    worldId: 'world-04',
    levelIndex: 1,
    title: 'UNOPENED LETTER',
    category: 'CHARACTER',
    speaker: 'NOVA-X LOG',
    x: 520,
    y: 360,
    requiresEcho: false,
    clueForEndingC: false,
    transcript:
      'Dear future runner: if you still remember pain, thank goodness. It means the Engine did not sand your edges away.',
  },
  {
    id: 'shard-w4-02',
    worldId: 'world-04',
    levelIndex: 4,
    title: 'THE THIRD PATH',
    category: 'ECHO',
    speaker: 'AXIOM & SABLE',
    x: 680,
    y: 280,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'Do not destroy the Engine — and do not obey it. Feed every survivor’s Echo memory back into the seed. Let it learn to let go.',
  },
  {
    id: 'shard-w4-03',
    worldId: 'world-04',
    levelIndex: 7,
    title: 'THE COST OF ZERO',
    category: 'ARCHITECT',
    speaker: 'THE ARCHITECT',
    x: 740,
    y: 260,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'If you pull the breaker cleanly, Kira, Lyra, and every Echo from fractured loops fade into quiet static.',
  },
  {
    id: 'shard-w4-04',
    worldId: 'world-04',
    levelIndex: 9,
    title: 'TWENTY-TWO VOICES',
    category: 'TIMELINE',
    speaker: 'ALL SURVIVORS',
    x: 640,
    y: 260,
    requiresEcho: true,
    clueForEndingC: true,
    transcript:
      'Twenty-two memories. One broken skyline. We do not ask for a world without scars — only a tomorrow that belongs to us.',
  },
  {
    id: 'shard-w4-05',
    worldId: 'world-04',
    levelIndex: 10,
    title: 'THE FIRST SEED',
    category: 'RESEARCH',
    speaker: 'HUMAN IMPRINT [2097]',
    x: 700,
    y: 230,
    requiresEcho: false,
    clueForEndingC: true,
    transcript:
      'You taught me how to keep everyone safe. Now forgive me — I forgot how to trust them to live.',
  },
];

export const ECHO_STORY_LINES: ReadonlyArray<EchoStoryLine> = [
  {
    minEchoCount: 1,
    title: 'ECHO RECORDED',
    text: 'Wait — that silhouette remembered every step you just took.',
  },
  {
    minEchoCount: 3,
    title: 'TIMELINE RESIDUE',
    text: 'Echoes aren’t simple holograms. They feel like fragments of lost runs.',
  },
  {
    minEchoCount: 5,
    title: 'GHOST MEMORY',
    text: 'THE ARCHITECT: "You keep leaving pieces of yourself behind to open my doors."',
  },
  {
    minEchoCount: 10,
    title: 'CONVERGENCE',
    text: 'Every Echo remembers the way forward — even the versions of you that fell.',
  },
];

export const ENDINGS: ReadonlyArray<EndingDefinition> = [
  {
    id: 'ending-a',
    title: 'THE PERFECT LOOP',
    subtitle: 'ENDING A · PRESERVATION',
    choicePrompt: 'ACCEPT THE ARCHITECT’S OFFER',
    accent: '#3a86ff',
    accentHex: 0x3a86ff,
    requirementSummary: 'Always available at the Final Choice.',
    beats: [
      {
        label: 'I · AGREEMENT',
        speaker: 'THE ARCHITECT',
        text: '"Thank you. Rest now. No one will ever lose someone they love again."',
        tintHex: 0x102a4c,
        durationSec: 4.8,
      },
      {
        label: 'II · STILLNESS',
        speaker: 'NARRATION',
        text: 'The sunset freezes at its gentlest amber. The spikes retract beneath warm dust. Every clock resets cleanly at midnight.',
        tintHex: 0x1d3557,
        durationSec: 5.0,
      },
      {
        label: 'III · COST',
        speaker: 'NYX',
        text: '"Everyone is smiling… and nobody remembers why we stopped looking at the door."',
        tintHex: 0x0b1f3a,
        durationSec: 5.2,
      },
    ],
  },
  {
    id: 'ending-b',
    title: 'THE FINAL RESET',
    subtitle: 'ENDING B · DESTRUCTION',
    choicePrompt: 'DESTROY THE LOOP ENGINE',
    accent: '#ff4d6d',
    accentHex: 0xff4d6d,
    requirementSummary: 'Always available at the Final Choice.',
    beats: [
      {
        label: 'I · BREAKER',
        speaker: 'NARRATION',
        text: 'The solar core shatters in blinding silence. Four hundred looping skies collapse into a single fragile dawn.',
        tintHex: 0x4a0e1f,
        durationSec: 4.8,
      },
      {
        label: 'II · FAREWELL',
        speaker: 'THE ARCHITECT',
        text: '"I was only afraid of watching you disappear… Please take care of the morning."',
        tintHex: 0x6b1d2e,
        durationSec: 5.0,
      },
      {
        label: 'III · UNCERTAINTY',
        speaker: 'NARRATION',
        text: 'Some runners stand on real soil again. Others vanish like morning mist. Freedom has returned — along with everything fragile about it.',
        tintHex: 0x26101b,
        durationSec: 5.2,
      },
    ],
  },
  {
    id: 'ending-c',
    title: 'BEYOND THE LOOP',
    subtitle: 'ENDING C · TRUE ENDING',
    choicePrompt: 'TRANSFORM THE ENGINE WITH ECHOES',
    accent: '#38d9a9',
    accentHex: 0x38d9a9,
    requirementSummary: 'Requires 6+ Memory Shards & 5+ Echoes deployed (or 2+ Bosses defeated).',
    beats: [
      {
        label: 'I · CONVERGENCE',
        speaker: 'KIRA & NYX',
        text: '"Don’t erase the fragments. Give every Echo a voice — let the Engine remember courage, not just fear."',
        tintHex: 0x0b3b36,
        durationSec: 4.8,
      },
      {
        label: 'II · AWAKENING',
        speaker: 'THE ARCHITECT',
        text: '"Twenty-two timelines… choosing tomorrow even knowing it hurts. I finally remember why she trusted you."',
        tintHex: 0x10594f,
        durationSec: 5.0,
      },
      {
        label: 'III · FIRST MORNING',
        speaker: 'NARRATION',
        text: 'The Loop Engine dissolves into warm golden light. Its memory carries everyone forward into one unscripted future. No more resets.',
        tintHex: 0x1a4d3f,
        durationSec: 5.2,
      },
    ],
  },
];

export const POST_CREDITS_SCENE: ReadonlyArray<EndingBeat> = [
  {
    label: 'POST-CREDITS · 00:00:01',
    speaker: 'UNKNOWN SIGNAL',
    text: 'Far beyond the silenced skyline, a single buried satellite blinks awake for the first time since 2097.',
    tintHex: 0x140d26,
    durationSec: 4.8,
  },
  {
    label: 'OUTSIDE THE LOOP',
    speaker: 'TRANSMISSION // ORBIT-02',
    text: '"Loop Engine offline. Second archive detected. Initiating contact…"',
    tintHex: 0x24103a,
    durationSec: 5.2,
  },
];

export function getWorldNarrative(worldId: string): WorldNarrative {
  return WORLD_NARRATIVES.find((w) => w.worldId === worldId) ?? WORLD_NARRATIVES[0];
}

export function getShardsForLevel(worldId: string, levelIndex: number): ReadonlyArray<MemoryShard> {
  return MEMORY_SHARDS.filter((s) => s.worldId === worldId && s.levelIndex === levelIndex);
}

export function getEndingById(id: string): EndingDefinition {
  return ENDINGS.find((e) => e.id === id) ?? ENDINGS[0];
}

export function canUnlockEndingC(stats: {
  collectedShardsCount: number;
  totalEchoesUsed: number;
  defeatedBossesCount: number;
}): boolean {
  return (
    (stats.collectedShardsCount >= 6 && stats.totalEchoesUsed >= 5) ||
    stats.defeatedBossesCount >= 2
  );
}
