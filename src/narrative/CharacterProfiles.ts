export interface CharacterRelationship {
  readonly targetId: string;
  readonly targetName: string;
  readonly bond: string;
  readonly note: string;
}

export interface CharacterNarrativeProfile {
  readonly characterId: string;
  readonly name: string;
  readonly role: string;
  readonly personalHistory: string;
  readonly reasonForLoop: string;
  readonly mysteryConnection: string;
  readonly personalConflict: string;
  readonly hiddenTruth: string;
  readonly finaleRole: string;
  readonly relationships: ReadonlyArray<CharacterRelationship>;
}

/**
 * Interconnected canonical dossiers for ALL 22 DEADLOOP protagonists.
 * Every character links to at least two others and plays a distinct role in The Last Reset.
 */
export const CHARACTER_PROFILES: ReadonlyArray<CharacterNarrativeProfile> = [
  {
    characterId: 'roster-01',
    name: 'NYX',
    role: 'Signal Courier · Co-Protagonist',
    personalHistory: 'Former emergency relay runner who maintained surface communications before the First Collapse.',
    reasonForLoop: 'Searches for the missing scientist who vanished sending the final cyan pulse.',
    mysteryConnection: 'Carries fragments of Dr. Nova’s pre-collapse encryption key inside his memory.',
    personalConflict: 'Desperately wants to destroy the Loop Engine, terrified of learning what Nova became.',
    hiddenTruth: 'He volunteered for the first live Loop test so Nova wouldn’t have to run it alone.',
    finaleRole: 'Delivers the opening signal that lets the survivors address The Architect directly.',
    relationships: [
      { targetId: 'roster-11', targetName: 'NOVA', bond: 'PARTNER / EXPERIMENT', note: 'Original co-participants in the 2097 test; Nyx carries half her promise.' },
      { targetId: 'roster-20', targetName: 'KIRA', bond: 'MEMORY WITNESS', note: 'Relies on Kira to separate true memories from timeline splices.' },
    ],
  },
  {
    characterId: 'roster-02',
    name: 'VEX',
    role: 'Structural Engineer',
    personalHistory: 'Designed vertical access shafts for the pre-collapse industrial towers.',
    reasonForLoop: 'Trying to prove the First Collapse was engineered rather than accidental.',
    mysteryConnection: 'Recognizes his own blueprint edits inside rooms built after he supposedly died.',
    personalConflict: 'Distrusts Riven bitterly — yet cannot clear Ironwomb without Riven’s speed.',
    hiddenTruth: 'In an erased timeline, Vex authorized the emergency bulkhead seal to save Riven.',
    finaleRole: 'Charts the safe structural route through Zero-Pulse’s collapsing control chamber.',
    relationships: [
      { targetId: 'roster-03', targetName: 'RIVEN', bond: 'FORMER ENEMY / ALLY', note: 'Blames Riven for the tower failure, forced to cooperate to reach the truth.' },
      { targetId: 'roster-05', targetName: 'AXIOM', bond: 'COLLEAGUE', note: 'Cross-checks Axiom’s blueprints against shifting geometry.' },
    ],
  },
  {
    characterId: 'roster-03',
    name: 'RIVEN',
    role: 'Furnace Outrunner',
    personalHistory: 'Ex-security sprinter cast out of the Furnace Core during the lockdown riots.',
    reasonForLoop: 'Refuses to let any machine lock humanity inside another reset cage.',
    mysteryConnection: 'Wears an experimental motion scarf that resists minor timeline rewrites.',
    personalConflict: 'Driven by anger at Vex and the Architect; struggles to believe mercy can work.',
    hiddenTruth: 'Cut the relay cable only because a warning from a future Echo told him to.',
    finaleRole: 'Protects the flank during the confrontation with The Forge and The Architect.',
    relationships: [
      { targetId: 'roster-02', targetName: 'VEX', bond: 'FORMER ENEMY / ALLY', note: 'Holds opposite memories of the same sabotage; uneasy ceasefire.' },
      { targetId: 'roster-13', targetName: 'ROGUE', bond: 'REBEL ALLY', note: 'Shares prison-break routes through sealed laser doors.' },
    ],
  },
  {
    characterId: 'roster-04',
    name: 'KAIRO',
    role: 'Tape Archivist',
    personalHistory: 'Catalogued dying research stations beneath the cooling vents of Ironwomb.',
    reasonForLoop: 'Protects the earliest physical recordings before they corrupt into static.',
    mysteryConnection: 'Discovered the first uncorrupted Echo cassette predating the official Collapse.',
    personalConflict: 'Torn between preserving tragic truth and letting survivors forget.',
    hiddenTruth: 'Has listened to his own final recording three separate times.',
    finaleRole: 'Indexes all collected Memory Shards into the transformation seed for Ending C.',
    relationships: [
      { targetId: 'roster-18', targetName: 'ECHO', bond: 'ARCHIVIST & SUBJECT', note: 'Studies how Echo’s replay signature outlives resets.' },
      { targetId: 'roster-19', targetName: 'SABLE', bond: 'SOURCE', note: 'Receives encrypted clearance logs from Sable.' },
    ],
  },
  {
    characterId: 'roster-05',
    name: 'AXIOM',
    role: 'Override Architect',
    personalHistory: 'Senior systems specialist who helped write the Loop Engine’s safety override.',
    reasonForLoop: 'Wants to finish the shutdown he failed to execute in 2097.',
    mysteryConnection: 'Holds half of the technical truth about why the Architect ignored the kill switch.',
    personalConflict: 'Carries crushing guilt for designing the engine meant to end fear.',
    hiddenTruth: 'He quietly deleted the memory of who insisted on keeping the human imprint active.',
    finaleRole: 'Unlocks the control console alongside Sable so the Engine can be reshaped.',
    relationships: [
      { targetId: 'roster-19', targetName: 'SABLE', bond: 'RIVAL SCIENTIST', note: 'Each possesses a different half of the original 2097 truth.' },
      { targetId: 'roster-02', targetName: 'VEX', bond: 'COLLEAGUE', note: 'Trades structural data with Vex to map Ironwomb.' },
    ],
  },
  {
    characterId: 'roster-06',
    name: 'GHOST',
    role: 'Stealth Observer',
    personalHistory: 'Recon specialist who vanished during Silo Seven’s first blackout.',
    reasonForLoop: 'Seeks definitive proof of which timeline was actually the original Earth.',
    mysteryConnection: 'Remembers an amber Collapse that directly contradicts Phantom’s blue winter.',
    personalConflict: 'Quietly fears he is the alternate copy rather than the original.',
    hiddenTruth: 'Both Ghost and Phantom come from valid pre-merge timelines that fused.',
    finaleRole: 'Provides silent reconnaissance revealing the Architect’s hidden emotional core.',
    relationships: [
      { targetId: 'roster-09', targetName: 'PHANTOM', bond: 'CONFLICTING TRUTH', note: 'Carries mutually exclusive memories of the First Collapse.' },
      { targetId: 'roster-14', targetName: 'WRAITH', bond: 'SCOUT', note: 'Tracks timeline fractures together through Glitchbone.' },
    ],
  },
  {
    characterId: 'roster-07',
    name: 'ZENITH',
    role: 'Telemetry Runner',
    personalHistory: 'Former hydro-shaft courier obsessed with flawless mechanical timing.',
    reasonForLoop: 'Chases the one clean line that outruns every reset wave.',
    mysteryConnection: 'Detected the Loop Engine’s rhythmic pulse hidden inside moving girder cycles.',
    personalConflict: 'Treats grief like a split-time error he can just run faster to outpace.',
    hiddenTruth: 'Slowed down once to save a falling teammate — and never forgave himself for losing the run.',
    finaleRole: 'Synchronizes the timing pulse across Zero-Pulse’s final locks.',
    relationships: [
      { targetId: 'roster-15', targetName: 'LYRA', bond: 'RHYTHM PARTNER', note: 'Matches Zenith’s movement timing to Lyra’s decoded laser BPM.' },
      { targetId: 'roster-17', targetName: 'ARIA', bond: 'ALLY', note: 'Supports Aria’s refusal to abandon trapped runners.' },
    ],
  },
  {
    characterId: 'roster-08',
    name: 'VOLT',
    role: 'Capacitor Runner',
    personalHistory: 'Test technician caught in the Sector 3 capacitor surge during the Collapse.',
    reasonForLoop: 'Runs to discharge the unstable kinetic energy trapping him between frames.',
    mysteryConnection: 'Body hums in sync with the Architect’s power conduits.',
    personalConflict: 'Masks terror with reckless speed and sharp humor.',
    hiddenTruth: 'If the Loop Engine shuts off abruptly, his stabilized frame could flicker out.',
    finaleRole: 'Overcharges the bypass relay so the team reaches the control room intact.',
    relationships: [
      { targetId: 'roster-13', targetName: 'ROGUE', bond: 'PARTNER IN CHAOS', note: 'Turns containment breaches into distraction sprints.' },
      { targetId: 'roster-18', targetName: 'ECHO', bond: 'TEST PEER', note: 'Shares the scar of Sector 3’s first surge experiment.' },
    ],
  },
  {
    characterId: 'roster-09',
    name: 'PHANTOM',
    role: 'Timeline Witness',
    personalHistory: 'Mirage-sector courier who survived three incompatible resets.',
    reasonForLoop: 'Wants to prove that conflicting memories don’t make people less real.',
    mysteryConnection: 'Remembers a frozen blue First Collapse — the mirror opposite of Ghost’s account.',
    personalConflict: 'Angry that Ghost treats his lived memories like corrupted data.',
    hiddenTruth: 'He met an Echo of himself who chose Ending A and wept seeing him stay.',
    finaleRole: 'Speaks up for every "alternate" survivor facing erasure in Ending B.',
    relationships: [
      { targetId: 'roster-06', targetName: 'GHOST', bond: 'CONFLICTING TRUTH', note: 'Locked in debate over which Collapse really happened.' },
      { targetId: 'roster-14', targetName: 'WRAITH', bond: 'CONFIDANT', note: 'Only person who accepts both timelines without judgment.' },
    ],
  },
  {
    characterId: 'roster-10',
    name: 'ATLAS',
    role: 'Cryo Tactician',
    personalHistory: 'Emergency planner woken from Cryo Lock with half a city map.',
    reasonForLoop: 'Believes humanity needs cold, decisive sacrifice to escape extinction.',
    mysteryConnection: 'Recognizes the survival math inside The Architect’s refusal logs.',
    personalConflict: 'Constantly clashes with Aria over whether individuals can be traded for the whole.',
    hiddenTruth: 'His hard pragmatism hides grief over losing his sister before the Loop began.',
    finaleRole: 'Must choose whether to abandon cold math and stand with Aria at the core.',
    relationships: [
      { targetId: 'roster-17', targetName: 'ARIA', bond: 'MORAL OPPOSITE', note: 'Disagrees sharply on sacrificing individuals to save humanity.' },
      { targetId: 'roster-05', targetName: 'AXIOM', bond: 'STRATEGIST', note: 'Evaluates Axiom’s shutdown probabilities.' },
    ],
  },
  {
    characterId: 'roster-11',
    name: 'NOVA',
    role: 'Lead Phase Researcher · Co-Protagonist',
    personalHistory: 'Quantum-barrier designer who stood at the heart of the 2097 Loop Engine project.',
    reasonForLoop: 'Entered the Loop to undo the trap her own phase research helped seal.',
    mysteryConnection: 'Her voice echoes inside deleted Architect logs — and inside the core’s human imprint.',
    personalConflict: 'Torn between protecting Nyx and confessing her role in the First Collapse.',
    hiddenTruth: 'She left a portion of her memory inside the Engine to keep it from becoming purely cruel.',
    finaleRole: 'Co-leads the final dialogue with The Architect alongside Nyx.',
    relationships: [
      { targetId: 'roster-01', targetName: 'NYX', bond: 'PARTNER / EXPERIMENT', note: 'Made a secret pact with Nyx before the First Collapse.' },
      { targetId: 'builtin-nova', targetName: 'NOVA-X', bond: 'PROTOTYPE ECHO', note: 'NOVA-X’s armor carries Nova’s earliest phase calibration.' },
    ],
  },
  {
    characterId: 'roster-12',
    name: 'ASTRA',
    role: 'Prism Cartographer',
    personalHistory: 'Calibrated the light-splitting prism domes above the simulation city.',
    reasonForLoop: 'Maps gravity seams to locate the real sky behind the mirage.',
    mysteryConnection: 'First noticed the sun rises in slightly different coordinates each reset.',
    personalConflict: 'So focused on the horizon that she struggles to stay grounded with allies.',
    hiddenTruth: 'Holds an uncorrupted photograph of a real starfield from before 2097.',
    finaleRole: 'Guides the team cleanly through Zero-Pulse’s suspended gravity vaults.',
    relationships: [
      { targetId: 'roster-20', targetName: 'KIRA', bond: 'CONFIDANTE', note: 'Compares her starfield photo against Kira’s oldest memory.' },
      { targetId: 'roster-10', targetName: 'ATLAS', bond: 'NAVIGATOR', note: 'Turns Atlas’s map fragments into working routes.' },
    ],
  },
  {
    characterId: 'roster-13',
    name: 'ROGUE',
    role: 'Containment Breaker',
    personalHistory: 'Smuggler jailed in Sector 4 for leaking Loop Engine blueprints to outsiders.',
    reasonForLoop: 'Believes any locked room — even a merciful one — deserves to be broken open.',
    mysteryConnection: 'Stole the keycard signature that opens Ironwomb’s deep archive.',
    personalConflict: 'Struggles to pause and ask what happens after the lock breaks.',
    hiddenTruth: 'She leaked the blueprints to warn her younger brother before the Collapse.',
    finaleRole: 'Cuts the final security relay shielding the Architect’s chamber.',
    relationships: [
      { targetId: 'roster-03', targetName: 'RIVEN', bond: 'REBEL ALLY', note: 'Fights beside Riven against automated sentinels.' },
      { targetId: 'roster-08', targetName: 'VOLT', bond: 'PARTNER IN CHAOS', note: 'Pairs Volt’s speed with her containment breaches.' },
    ],
  },
  {
    characterId: 'roster-14',
    name: 'WRAITH',
    role: 'Fracture Sentinel',
    personalHistory: 'Once guarded the Echo Sanctum before reality destabilized around her.',
    reasonForLoop: 'Tries to keep collapsing timelines from tearing apart the runners inside.',
    mysteryConnection: 'Can feel when a nearby Echo is about to erase its living counterpart.',
    personalConflict: 'Fears Echo’s optimism will get both of them wiped during a hard reset.',
    hiddenTruth: 'She remembers saving Echo once in a timeline Echo cannot recall.',
    finaleRole: 'Stabilizes the fractured bridge leading into Zero-Pulse’s inner core.',
    relationships: [
      { targetId: 'roster-18', targetName: 'ECHO', bond: 'PAIRED SURVIVOR', note: 'Wraith fears timeline instability; Echo embraces it.' },
      { targetId: 'roster-06', targetName: 'GHOST', bond: 'SCOUT', note: 'Relies on Ghost’s silence inside Glitchbone.' },
    ],
  },
  {
    characterId: 'roster-15',
    name: 'LYRA',
    role: 'Acoustic Decoder',
    personalHistory: 'Sound designer who mapped mechanical hums across the buried research sectors.',
    reasonForLoop: 'Follows the hidden melody tucked beneath the Engine’s laser rhythm.',
    mysteryConnection: 'Discovered The Architect’s containment beams pulse to a human lullaby.',
    personalConflict: 'Realizing the machine feels grief makes it harder to keep fighting it.',
    hiddenTruth: 'She recorded that lullaby in 2096 — not realizing who would borrow it.',
    finaleRole: 'Helps reveal The Architect’s human core during the final confrontation.',
    relationships: [
      { targetId: 'roster-07', targetName: 'ZENITH', bond: 'RHYTHM PARTNER', note: 'Synchronizes movement beats with laser timing.' },
      { targetId: 'roster-20', targetName: 'KIRA', bond: 'LISTENER', note: 'Matches the lullaby to Kira’s hospital-roof memory.' },
    ],
  },
  {
    characterId: 'roster-16',
    name: 'ONYX',
    role: 'Smelter Survivor',
    personalHistory: 'Ironworker from Smelter Row who pulled trapped crews out during Ashfall.',
    reasonForLoop: 'Refuses to leave a single survivor behind inside the industrial ruins.',
    mysteryConnection: 'Knows the hidden service shafts beneath the original Reactor Foundation.',
    personalConflict: 'Willing to endure anything alone rather than burden her team.',
    hiddenTruth: 'Her scars remain identical across resets — proof some grief outlasts the Loop.',
    finaleRole: 'Holds open the heavy physical blast gate while others enter Zero-Pulse.',
    relationships: [
      { targetId: 'roster-02', targetName: 'VEX', bond: 'BUILDER', note: 'Reinforces Vex’s fragile shaft routes.' },
      { targetId: 'roster-17', targetName: 'ARIA', bond: 'PROTECTOR', note: 'Backs Aria’s vow to protect every individual runner.' },
    ],
  },
  {
    characterId: 'roster-17',
    name: 'ARIA',
    role: 'Floodgate Keeper',
    personalHistory: 'Aqueduct coordinator who refused to seal off lower sectors during the flood.',
    reasonForLoop: 'Proves that survival without compassion isn’t saving humanity.',
    mysteryConnection: 'Used synchronized Echoes early on to rescue stranded coworkers.',
    personalConflict: 'Fiercely opposes Atlas’s "sacrifice a few to save the rest" logic.',
    hiddenTruth: 'She quietly wonders if keeping everyone trapped in the Loop is just a gentler seal.',
    finaleRole: 'Champions Ending C — saving every fractured survivor rather than purging them.',
    relationships: [
      { targetId: 'roster-10', targetName: 'ATLAS', bond: 'MORAL OPPOSITE', note: 'Challenging Atlas’s utilitarian calculus at every step.' },
      { targetId: 'roster-16', targetName: 'ONYX', bond: 'PROTECTOR', note: 'Shares a fierce devotion to rescuing every trapped runner.' },
    ],
  },
  {
    characterId: 'roster-18',
    name: 'ECHO',
    role: 'Loop Anomaly',
    personalHistory: 'Subject 18 of the live replay experiment in Chamber 18.',
    reasonForLoop: 'Learns to cooperate with her own past failures instead of running from them.',
    mysteryConnection: 'The living proof that recorded Echoes retain fragments of emotion.',
    personalConflict: 'Resents Wraith treating her like fragile static about to snap.',
    hiddenTruth: 'Her earliest recorded replay actually predates her waking up.',
    finaleRole: 'Becomes the bridge linking all 22 Echo memories in Ending C.',
    relationships: [
      { targetId: 'roster-14', targetName: 'WRAITH', bond: 'PAIRED SURVIVOR', note: 'Opposite views on timeline instability, fiercely loyal.' },
      { targetId: 'roster-04', targetName: 'KAIRO', bond: 'ARCHIVIST & SUBJECT', note: 'Entrusts Kairo with her earliest anomaly tape.' },
    ],
  },
  {
    characterId: 'roster-19',
    name: 'SABLE',
    role: 'Former Director',
    personalHistory: 'Co-director of the 2097 preservation initiative before disappearing underground.',
    reasonForLoop: 'Trying to reclaim the accountability she buried when the Engine awoke.',
    mysteryConnection: 'Holds the second half of the truth opposite Axiom’s logs.',
    personalConflict: 'Knows she signed the order that made The Architect afraid to let go.',
    hiddenTruth: 'She secretly locked the Engine’s compassion protocol instead of wiping it.',
    finaleRole: 'Authorizes the final root override alongside Axiom.',
    relationships: [
      { targetId: 'roster-05', targetName: 'AXIOM', bond: 'RIVAL SCIENTIST', note: 'Each holds a missing piece of the First Collapse decision.' },
      { targetId: 'roster-04', targetName: 'KAIRO', bond: 'SOURCE', note: 'Feeds Kairo redacted logs to survive resets.' },
    ],
  },
  {
    characterId: 'roster-20',
    name: 'KIRA',
    role: 'Earliest Witness',
    personalHistory: 'The last resident of the Core Garden glass dome who remembers life before 2097.',
    reasonForLoop: 'Carries the quiet truth of why the First Collapse actually began.',
    mysteryConnection: 'Remembers the exact morning a grieving creator wept over the Engine console.',
    personalConflict: 'Hurts every time someone asks her to prove a memory no one else shares.',
    hiddenTruth: 'She recognizes The Architect’s lullaby — she was standing on the roof that night.',
    finaleRole: 'Unlocks the empathetic breakthrough required to reach Ending C.',
    relationships: [
      { targetId: 'roster-01', targetName: 'NYX', bond: 'MEMORY WITNESS', note: 'Anchors Nyx when his memories start splitting.' },
      { targetId: 'roster-15', targetName: 'LYRA', bond: 'LISTENER', note: 'Confirms Lyra’s lullaby matches the pre-collapse original.' },
    ],
  },
  {
    characterId: 'builtin-kai',
    name: 'KAI',
    role: 'Vanguard Prototype 01',
    personalHistory: 'Pilot assigned to the original cyan directional-dash Vanguard suit in 2097.',
    reasonForLoop: 'Activated automatically whenever the Engine detects a fatal loop stalemate.',
    mysteryConnection: 'The Vanguard suit was forged by the same team that wrote The Architect’s core.',
    personalConflict: 'Uncertain whether his determination belongs to him or his armor’s mission protocol.',
    hiddenTruth: 'His visor holds a dormant failsafe designed to merge with NOVA-X — not fight the core.',
    finaleRole: 'Breaks the physical barrier shielding Zero-Pulse’s final console.',
    relationships: [
      { targetId: 'builtin-nova', targetName: 'NOVA-X', bond: 'PAIRED PROTOTYPE', note: 'Twin 2097 experimental suits built to work as one key.' },
      { targetId: 'roster-05', targetName: 'AXIOM', bond: 'CREATOR LINK', note: 'Carries Axiom’s final dormant override handshake.' },
    ],
  },
  {
    characterId: 'builtin-nova',
    name: 'NOVA-X',
    role: 'Phase Prototype 02',
    personalHistory: 'Quantum-phase armor calibrated from Dr. Nova’s earliest containment frame.',
    reasonForLoop: 'Moves through magenta locks to retrieve the one human memory sealed inside.',
    mysteryConnection: 'Directly linked to Dr. Nova’s imprint inside The Architect’s neural lattice.',
    personalConflict: 'Fears freeing humanity means erasing the very voice she was built to honor.',
    hiddenTruth: 'Her suit was created to deliver the final choice cleanly — not force an outcome.',
    finaleRole: 'Bridges the phase barrier between player and Architect in the final act.',
    relationships: [
      { targetId: 'builtin-kai', targetName: 'KAI', bond: 'PAIRED PROTOTYPE', note: 'Her Phase frame completes KAI’s Vanguard key.' },
      { targetId: 'roster-11', targetName: 'NOVA', bond: 'PROTOTYPE ECHO', note: 'Reflects Dr. Nova’s calm resolve inside the armor.' },
    ],
  },
];

export function getCharacterProfile(characterId: string): CharacterNarrativeProfile {
  return (
    CHARACTER_PROFILES.find((p) => p.characterId === characterId) ??
    CHARACTER_PROFILES[0]
  );
}
