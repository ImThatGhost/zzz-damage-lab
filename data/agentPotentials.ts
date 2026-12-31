// Potential Vision (Potential I-VI) per agent. Text comes from Potiental_unlocks.txt.
// Only bonuses the calc can represent are applied. New moves, skill-specific multipliers,
// and levels with no stated number stay text-only.

export type PotentialBuff = {
  label: string;
  stat: string;
  value: string;
  source: string;
  selfOnly?: boolean;
  excludeSpecialty?: string;
};

export const potentialText: Record<string, string[]> = {
  "Ellen": [
    "Unlocks the character's Potential mechanics and associated combat changes.\nNEW MECHANIC:\nPotential Awakening: Permafrost Zone",
    "Potential Awakening: Permafrost Zone\nEllen's Additional Ability: Rising Storm CRIT DMG increases by 2% per stack.",
    "Potential Awakening: Permafrost Zone\nEllen's Additional Ability: Rising Storm CRIT DMG increases by 2.6% per stack.",
    "Potential Awakening: Permafrost Zone\nEllen's Additional Ability: Rising Storm CRIT DMG increases by 3.2% per stack.",
    "Potential Awakening: Permafrost Zone\nEllen's Additional Ability: Rising Storm CRIT DMG increases by 3.8% per stack.",
    "Potential Awakening: Permafrost Zone\nEllen's Additional Ability: Rising Storm CRIT DMG increases by 4.8% per stack. At 10 stacks, the attack ignores 10% of the target's Ice RES."
  ],
  "Anby: Soldier 0": [
    "Unlocks the following new combat option:\nSpecial Attack: Azure Flash - Boundary\nNEW MECHANIC:\nAwakened Potential: Electropulse",
    "Awakened Potential: Electropulse\nIncreases Aftershock DMG against enemies marked with Silver Star by 34%.",
    "Awakened Potential: Electropulse\nIncreases Aftershock DMG against enemies marked with Silver Star by 38%.",
    "Awakened Potential: Electropulse\nIncreases Aftershock DMG against enemies marked with Silver Star by 42%.",
    "Awakened Potential: Electropulse\nIncreases Aftershock DMG against enemies marked with Silver Star by 46%.",
    "Awakened Potential: Electropulse\nIncreases Aftershock DMG against enemies marked with Silver Star by 50%."
  ],
  "Burnice": [
    "Unlocks the following new combat option:\nEX Special Attack: Intense Heat Tossing Method\nWhen Burnice has Emberflow, entering the battlefield activates this attack. After squad members trigger Afterburn 12 times, Burnice gains 1 point of Emberflow. When Burnice enters the battlefield with Emberflow, she automatically consumes 1 stack to activate this attack. This entry is considered a Quick Assist.\nWhen Afterburn triggered by Basic Attack: Mixed Flame Blend hits an enemy, it counts as 2 triggers toward Emberflow generation.",
    "Awakened Potential: Boiling Point Party\nFor every 0.1 points of initial Energy Regen above 1.8, Burnice gains:\n- 1 Anomaly Mastery.\n- 1% DMG Bonus.\nThe Afterburn interval is reduced to 1.35 seconds.",
    "Awakened Potential: Boiling Point Party\nFor every 0.1 points of initial Energy Regen above 1.8, Burnice gains:\n- 1.3 Anomaly Mastery.\n- 1.25% DMG Bonus.\nThe Afterburn interval remains 1.35 seconds.",
    "Awakened Potential: Boiling Point Party\nFor every 0.1 points of initial Energy Regen above 1.8, Burnice gains:\n- 1.6 Anomaly Mastery.\n- 1.5% DMG Bonus.\nThe Afterburn interval remains 1.35 seconds.",
    "Awakened Potential: Boiling Point Party\nFor every 0.1 points of initial Energy Regen above 1.8, Burnice gains:\n- 2 Anomaly Mastery.\n- 1.75% DMG Bonus.\nThe Afterburn interval remains 1.35 seconds.",
    "Awakened Potential: Boiling Point Party\nWhen Burnice's initial Energy Regen is greater than or equal to 1.8, every additional 0.1 points of initial Energy Regen increases:\n- Anomaly Mastery by 2.5.\n- DMG by 2%.\nThese bonuses are capped at:\n- 25 Anomaly Mastery.\n- 20% DMG Bonus.\nAdditionally, Core Passive: Nitro-Fuel Cocktail's Afterburn interval is reduced to 1.35 seconds."
  ],
  "Grace": [
    "Unlocks the following new combat options:\n- Vortex Cluster Grenade Base Multiplier.\n- Special Attack: Obstruction Removal - Cycle.\n- Pulse Grenade Multiplier.\nThese are additional move entries associated with Grace's Potential awakening.",
    "Awakened Potential: Overclocked Engineering Engine\nWhen Grace consumes Zap, she gains Enhanced Zap, increasing her Electric DMG by 10% for 25 seconds.",
    "Awakened Potential: Overclocked Engineering Engine\nWhen Grace consumes Zap, she gains Enhanced Zap, increasing her Electric DMG by 15% for 25 seconds.",
    "Awakened Potential: Overclocked Engineering Engine\nWhen Grace consumes Zap, she gains Enhanced Zap, increasing her Electric DMG by 20% for 25 seconds.",
    "Awakened Potential: Overclocked Engineering Engine\nWhen Grace consumes Zap, she gains Enhanced Zap, increasing her Electric DMG by 25% for 25 seconds.",
    "Awakened Potential: Overclocked Engineering Engine\nWhen Grace consumes Zap, she gains Enhanced Zap, increasing her Electric DMG by 30% for 25 seconds.\nRepeated triggers reset the duration of Enhanced Zap."
  ],
  "Soldier 11": [
    "Unlocks the following new combat option:\nBasic Attack: Fire Assault\nAfter activating this Potential, Soldier 11 gains access to an enhanced combat move associated with her Fire Suppression mechanics.",
    "Awakened Potential: Infernal Blaze\nIn Additional Ability: Fields of Fire, Soldier 11's CRIT DMG is increased by 16%.",
    "Awakened Potential: Infernal Blaze\nIn Additional Ability: Fields of Fire, Soldier 11's CRIT DMG is increased by 24%.",
    "Awakened Potential: Infernal Blaze\nIn Additional Ability: Fields of Fire, Soldier 11's CRIT DMG is increased by 32%.",
    "Awakened Potential: Infernal Blaze\nIn Additional Ability: Fields of Fire, Soldier 11's CRIT DMG is increased by 40%.",
    "Awakened Potential: Infernal Blaze\nIn Additional Ability: Fields of Fire, Soldier 11's CRIT DMG is increased by 48%."
  ],
  "Harumasa": [
    "Unlocks the following new combat options:\n1. Chasing Thunder\n2. EX Special Attack: Nowhere to Run - Patrol\n3. Zanshin - Scattered Blossoms\nThese additional moves become available through Potential Vision. Their individual damage multipliers are level-scaled separately.",
    "Awakened Potential: Focus\nWhen activating an EX Special Attack, Chain Attack, or Ultimate, increases ATK by 4%.\nDash Attack: Hiten no Tsuru - Slash and Chasing Thunder ignore 5% of the target's Electric RES for 12 seconds.\nRepeated triggers reset the duration.\nExtends the duration of Core Passive's Gleaming Edge to 10 seconds.",
    "Awakened Potential: Focus\nWhen activating an EX Special Attack, Chain Attack, or Ultimate, increases ATK by 6%.\nDash Attack: Hiten no Tsuru - Slash and Chasing Thunder ignore 7.5% of the target's Electric RES for 12 seconds.\nRepeated triggers reset the duration.\nExtends the duration of Core Passive's Gleaming Edge to 10 seconds.",
    "Awakened Potential: Focus\nWhen activating an EX Special Attack, Chain Attack, or Ultimate, increases ATK by 8%.\nDash Attack: Hiten no Tsuru - Slash and Chasing Thunder ignore 10% of the target's Electric RES for 12 seconds.\nRepeated triggers reset the duration.\nExtends the duration of Core Passive's Gleaming Edge to 10 seconds.",
    "Awakened Potential: Focus\nWhen activating an EX Special Attack, Chain Attack, or Ultimate, increases ATK by 10%.\nDash Attack: Hiten no Tsuru - Slash and Chasing Thunder ignore 12.5% of the target's Electric RES for 12 seconds.\nRepeated triggers reset the duration.\nExtends the duration of Core Passive's Gleaming Edge to 10 seconds.",
    "Awakened Potential: Focus\nWhen activating an EX Special Attack, Chain Attack, or Ultimate, increases ATK by 12%.\nDash Attack: Hiten no Tsuru - Slash and Chasing Thunder ignore 15% of the target's Electric RES for 12 seconds.\nRepeated triggers reset the duration.\nExtends the duration of Core Passive's Gleaming Edge to 10 seconds."
  ],
  "Lycaon": [
    "Unlocks the following new combat option:\nAssist Follow-Up: Vengeful Counterattack - Glacial Waltz\nThis adds a new Assist Follow-Up move to Lycaon's combat options.",
    "Potential Awakening: Glacial Rush\nWhile Encircle Prey is active, when Lycaon performs a Basic Attack, Dash Attack, or Dodge Counter as a non-active Agent, his Impact is increased by 5%.",
    "Potential Awakening: Glacial Rush\nWhile Encircle Prey is active, when Lycaon performs a Basic Attack, Dash Attack, or Dodge Counter as a non-active Agent, his Impact is increased by 7.5%.",
    "Potential Awakening: Glacial Rush\nWhile Encircle Prey is active, when Lycaon performs a Basic Attack, Dash Attack, or Dodge Counter as a non-active Agent, his Impact is increased by 10%.",
    "Potential Awakening: Glacial Rush\nWhile Encircle Prey is active, when Lycaon performs a Basic Attack, Dash Attack, or Dodge Counter as a non-active Agent, his Impact is increased by 12.5%.",
    "Potential Awakening: Glacial Rush\nWhile Encircle Prey is active, when Lycaon performs a Basic Attack, Dash Attack, or Dodge Counter as a non-active Agent, his Impact is increased by 15%."
  ],
  "Jane Doe": [
    "Unlocks the following new combat option:\nEX Special Attack: Aerial Sweep - Onslaught\nThis adds a new EX Special Attack move to Jane's combat options.",
    "Potential Awakening: Lethal Dance\nIncreases the CRIT DMG of Assault triggered by Jane by 10%.",
    "Potential Awakening: Lethal Dance\nIncreases the CRIT DMG of Assault triggered by Jane by 15%.",
    "Potential Awakening: Lethal Dance\nIncreases the CRIT DMG of Assault triggered by Jane by 20%.",
    "Potential Awakening: Lethal Dance\nIncreases the CRIT DMG of Assault triggered by Jane by 25%.",
    "Potential Awakening: Lethal Dance\nIncreases the CRIT DMG of Assault triggered by Jane by 30%."
  ],
  "Nekomata": [
    "Unlocks Nekomata's Potential Awakening and the following new combat mechanics:\nNekomata gains access to the Purr Energy resource.\nNekomata gains 40 Purr Energy upon entering the battlefield. In Investigation Zone mode, this effect can trigger once every 180 seconds.\nWhile Nekomata is in combat, she gains 1 Purr Energy every second, up to a maximum of 60. Different skills restore different amounts of Purr Energy when they hit an enemy.\nWhen Nekomata has at least 40 Purr Energy and triggers a Perfect Dodge, pressing the Dodge button consumes 30 Purr Energy and activates Dodge: Disappearing Tail. Pressing Basic Attack afterward performs Dodge Counter: Fluffy Piercing Claw once without consuming Purr Energy.\nWhen Nekomata has at least 40 Purr Energy, holding Basic Attack consumes 40 Purr Energy and activates Dodge Counter: Fluffy Piercing Claw.\nWhen using Dodge Counter: Fluffy Piercing Claw, Nekomata enters the Pawpad Ambush state for 40 seconds. Repeated triggers reset the duration.\nWhile Pawpad Ambush is active, all of Nekomata's attacks count as hitting enemies from behind.\nWhile Pawpad Ambush is active, Nekomata's attacks trigger Super Mean Pawprint, dealing an additional instance of Physical DMG equal to 30% of her ATK. This effect can trigger once every second.\nNekomata restores additional Purr Energy:\n- Ultimate: 20 Purr Energy.\n- Chain Attack: 10 Purr Energy.\n- EX Special Attack: 5 Purr Energy.\nHer Basic Attack: Kitty Slash and Basic Attack: Crimson Blade also receive changes to their final-hit behavior against Stunned enemies.",
    "Potential Awakening: Nightborne Instinct\nWhile Nekomata is in the Pawpad Ambush state, her CRIT DMG increases by 10%.",
    "Potential Awakening: Nightborne Instinct\nWhile Nekomata is in the Pawpad Ambush state, her CRIT DMG increases by 20%.",
    "Potential Awakening: Nightborne Instinct\nWhile Nekomata is in the Pawpad Ambush state, her CRIT DMG increases by 30%.",
    "Potential Awakening: Nightborne Instinct\nWhile Nekomata is in the Pawpad Ambush state, her CRIT DMG increases by 40%.",
    "Potential Awakening: Nightborne Instinct\nWhile Nekomata is in the Pawpad Ambush state, her CRIT DMG increases by 60%."
  ],
  "Rina": [
    "Unlocks Rina's Potential Awakening.\nRina gains access to the enhanced effects associated with her Core Passive: Mini Destruction Partner.",
    "Potential Awakening: Big Cleanup\nRina's PEN Ratio increases by 0.4%.\nWhile the buff gained from Core Passive: Mini Destruction Partner is active, for every 1% of Rina's PEN Ratio, all squad members gain additional ATK and DEF.",
    "Potential Awakening: Big Cleanup\nRina's PEN Ratio increases by 0.8%.\nWhile the buff gained from Core Passive: Mini Destruction Partner is active, for every 1% of Rina's PEN Ratio, all squad members gain additional ATK and DEF.",
    "Potential Awakening: Big Cleanup\nRina's PEN Ratio increases by 1.2%.\nWhile the buff gained from Core Passive: Mini Destruction Partner is active, for every 1% of Rina's PEN Ratio, all squad members gain additional ATK and DEF.",
    "Potential Awakening: Big Cleanup\nRina's PEN Ratio increases by 1.6%.\nWhile the buff gained from Core Passive: Mini Destruction Partner is active, for every 1% of Rina's PEN Ratio, all squad members gain additional ATK and DEF.",
    "Potential Awakening: Big Cleanup\nRina's PEN Ratio increases by 1.6%.\nWhile the buff gained from Core Passive: Mini Destruction Partner is active, for every 1% of Rina's PEN Ratio, all squad members gain:\n- 8 ATK.\n- 6.5 DEF.\nThe bonuses granted to squad members are capped at:\n- 576 ATK.\n- 468 DEF.\nThese bonuses remain active while the buff from Core Passive: Mini Destruction Partner is active."
  ],
  "Koleda": [
    "Unlocks the following new combat mechanics:\nKoleda can now hold up to 2 stacks of Furnace Fire.\nWhen using an Assist Follow-Up, EX Special Attack, or Ultimate, holding Basic Attack allows Koleda to perform a Dash Attack.\nWhen Koleda has Furnace Fire, holding Basic Attack during a Dash Attack or Dodge Counter allows her to perform an enhanced Basic Attack.\nHer enhanced Basic Attack consumes all available Furnace Fire stacks.\nWhen switching Agents during the first hit of the enhanced Basic Attack, the second hit can automatically be performed.",
    "Potential Awakening: Demolition Ops\nIncreases Laceration DMG dealt by Armorer Agents in the squad.\nIncreases CRIT DMG dealt by non-Armorer Agents in the squad.",
    "Potential Awakening: Demolition Ops\nFurther increases the bonuses provided by Demolition Ops.",
    "Potential Awakening: Demolition Ops\nFurther increases the bonuses provided by Demolition Ops.",
    "Potential Awakening: Demolition Ops\nFurther increases the bonuses provided by Demolition Ops.",
    "Potential Awakening: Demolition Ops\nIncreases Laceration DMG dealt by Armorer Agents in the squad by 12%.\nIncreases CRIT DMG dealt by non-Armorer Agents in the squad by 35%.\nADDITIONAL EFFECT:\nKoleda's Core Passive: Belobog Management can activate when the squad includes a Rupture or Armorer Agent."
  ],
  "Vivian": [
    "Unlocks Vivian's Potential Awakening:\nBallad of Stars and Moonlight.\nIntroduces additional effects associated with Basic Attack: Featherbloom and Vivian's Abloom damage.",
    "Potential Awakening: Ballad of Stars and Moonlight\nIncreases the Anomaly Buildup Rate of Basic Attack: Featherbloom by 11%.\nIncreases Vivian's Abloom DMG ratio by 20%.\nEach time Vivian triggers Featherbloom, all squad members gain 7% DMG Bonus for 30 seconds.\nThis effect can stack up to 3 times.\nVivian also gains Anomaly Mastery for each stack.\nIncreases all squad members' Disorder DMG by 15%.",
    "Potential Awakening: Ballad of Stars and Moonlight\nFurther increases the Anomaly Buildup Rate of Basic Attack: Featherbloom and Vivian's Abloom DMG ratio.",
    "Potential Awakening: Ballad of Stars and Moonlight\nIncreases the Anomaly Buildup Rate of Basic Attack: Featherbloom by 23%.\nIncreases Vivian's Abloom DMG ratio by 42%.",
    "Potential Awakening: Ballad of Stars and Moonlight\nFurther increases the Anomaly Buildup Rate of Basic Attack: Featherbloom and Vivian's Abloom DMG ratio.",
    "Potential Awakening: Ballad of Stars and Moonlight\nIncreases the Anomaly Buildup Rate of Basic Attack: Featherbloom by 35%.\nIncreases Vivian's Abloom DMG ratio by 65%.\nEach time Vivian triggers Featherbloom, all squad members gain 7% DMG Bonus for 30 seconds.\nThis effect can stack up to 3 times, granting up to 21% DMG Bonus.\nVivian gains Anomaly Mastery for each stack.\nIncreases all squad members' Disorder DMG by 15%."
  ],
  "Ju Fufu": [
    "Unlocks additional combat mechanics associated with Core Passive: Fu-rocious Might.\nNEW MECHANICS:\nWhen Ju Fufu has yet to use Hu Wei, Hu Wei automatically attacks enemies and gains Might upon hitting them.\nWhen Hu Wei hits an enemy and Ju Fufu has at least 100 Might, while Ju Fufu is not the currently active Agent, Ju Fufu launches Chain Attack: Suppressing Tiger Cauldron centered around the target enemy.\nWhen entering combat, Ju Fufu gains at least 60 Energy. This effect can trigger once every 180 seconds in Investigation Zone mode.\nWhen any squad member hits a Stunned boss, Ju Fufu gains 100 Might. This effect can trigger once every 20 seconds.\nWhen Chain Attack: Suppressing Tiger Cauldron hits a Stunned boss, Ju Fufu restores 4 Momentum.",
    "Potential Awakening: Righteous Soul\nWhile in the Tiger's Roar state, the character's Chain Attack and Ultimate final DMG is increased.\nBasic Attack: Hu Wei and Dash Attack: Tiger Seven Forms - Mountain King's Game - Hu Wei also gain increased Daze.",
    "Potential Awakening: Righteous Soul\nFurther improves the effects of Righteous Soul.",
    "Potential Awakening: Righteous Soul\nFurther improves the effects of Righteous Soul.",
    "Potential Awakening: Righteous Soul\nFurther improves the effects of Righteous Soul.",
    "Potential Awakening: Righteous Soul\nWhile in the Tiger's Roar state:\n- The character's Chain Attack final DMG is increased by 10%.\n- The character's Ultimate final DMG is increased by 25%.\n- Daze dealt by Basic Attack: Hu Wei is increased by 50%.\n- Daze dealt by Dash Attack: Tiger Seven Forms - Mountain King's Game - Hu Wei is increased by 50%."
  ]
};

// Moves added or re-described by Potential. Agents not listed are still pending verification.
export const potentialMoves: Record<string, string[]> = {
  "Ju Fufu": ["UPDATED \u00b7 Core Passive: Fu-rocious Might", "UPDATED \u00b7 Additional Ability: Aura of Authority"],
  "Vivian": ["NEW · EX Special Attack: Fluttering Frock - Plunge", "NEW · EX Special Attack: Noblewoman - Twirl", "UPDATED · Basic Attack: Fluttering Frock - Suspension", "UPDATED · Basic Attack: Featherbloom", "UPDATED · Core Passive: Dirge of Destiny"],
  "Jane Doe": ["NEW · EX Special Attack: Aerial Sweep - Onslaught", "UPDATED · Basic Attack: Dancing Blades", "UPDATED · Basic Attack: Salchow Jump", "UPDATED · EX Special Attack: Aerial Sweep - Clearout"],
  "Koleda": ["UPDATED · Basic Attack: Smash 'n' Bash", "UPDATED · Dash Attack: Tremble!", "UPDATED · Dodge Counter: Don't Look Down on Me", "UPDATED · Assist Follow-Up: Hammer Bell", "UPDATED · Special Attack: Hammer Time", "UPDATED · EX Special Attack: Boiling Furnace", "UPDATED · Ultimate: Hammerquake", "UPDATED · Additional Ability: Belobog Management"],
  "Rina": ["NEW \u00b7 Basic Attack: Morning Cleanup", "NEW \u00b7 Basic Attack: Midnight Cleanup"],
  "Nekomata": ["NEW · Dodge: Disappearing Tail", "NEW · Dodge Counter: Fluffy Piercing Claw", "UPDATED · Basic Attack: Kitty Slash", "UPDATED · Basic Attack: Crimson Blade", "UPDATED · Special Attack: Surprise Attack", "UPDATED · EX Special Attack: Super Surprise Attack!", "UPDATED · Core Passive: Stealthy Paws", "UPDATED · Additional Ability: Catwalk"],
  "Lycaon": ["NEW · Assist Follow-Up: Vengeful Counterattack - Glacial Waltz", "UPDATED · Defensive Assist: Disrupted Hunt", "UPDATED · Core Passive: Metallic Paws", "UPDATED · Additional Ability: Elegant Predator"],
  "Ellen": [
    "NEW · Basic Attack: Glacial Blade Wave",
    "NEW · Basic Attack: Icy Blade",
    "UPDATED · Dash Attack: Arctic Ambush",
    "UPDATED · Core Passive: Sharp-Toothed"
  ],
  "Anby: Soldier 0": [
    "NEW · Special Attack: Azure Flash - Boundary",
    "UPDATED · Basic Attack: Penetrating Shock",
    "UPDATED · Dodge Counter: Ground Flash Counter",
    "UPDATED · Special Attack: Azure Flash",
    "UPDATED · Special Attack: Thunder Smite"
  ],
  "Burnice": [
    "NEW · EX Special Attack: Intense Heat Tossing Method",
    "UPDATED · Basic Attack: Mixed Flame Blend",
    "UPDATED · Quick Assist: Energizing Specialty Drink",
    "UPDATED · EX Special Attack: Intense Heat Stirring Method",
    "UPDATED · EX Special Attack: Intense Heat Stirring Method - Double Shot"
  ],
  "Grace": [
    "NEW · Special Attack: Obstruction Removal - Cycle",
    "UPDATED · Basic Attack: High-Pressure Spike",
    "UPDATED · Dodge Counter: Violation Penalty",
    "UPDATED · Special Attack: Obstruction Removal",
    "UPDATED · EX Special Attack: Supercharged Obstruction Removal"
  ],
  "Soldier 11": [
    "NEW · Basic Attack: Fire Assault",
    "NEW · Basic Attack: Fire Charge",
    "NEW · Basic Attack: Blazing Rush",
    "UPDATED · Basic Attack: Warmup Sparks",
    "UPDATED · Basic Attack: Fire Suppression",
    "UPDATED · EX Special Attack: Fervent Fire",
    "UPDATED · Chain Attack: Uplifting Flame",
    "UPDATED · Ultimate: Bellowing Flame"
  ],
  "Harumasa": [
    "UPDATED · Basic Attack: Ha-Oto no Ya",
    "UPDATED · Dash Attack: Hiten no Tsuru - Slash",
    "UPDATED · Core Passive: Day Break",
    "UPDATED · Ultimate: Zanshin"
  ]
};

// Vivian's Abloom DMG ratio increase by Potential level (0-6). III and V state no number, so they keep the level below.
export const vivianAbloomMultiplier = (level: number) => [1, 1, 1.2, 1.2, 1.42, 1.42, 1.65][level] ?? 1;

const SRC = "agentPotentials.ts";
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI"];

// getStat returns the owner's pre-combat stat (used by the Burnice and Rina scaling effects).
export function potentialBuffs(agent: string, level: number, getStat: (stat: string) => number): PotentialBuff[] {
  // Ju Fufu's updated Core Passive and Additional Ability apply from Potential I.
  if (agent === "Ju Fufu" && level >= 1) {
    const impact = Math.min(20, Math.max(0, Math.floor((getStat("ATK") - 2800) / 100)) * 3.4);
    return [
      { label: "Potential: Impact from initial ATK over 2,800", stat: "Impact", value: String(Number(impact.toFixed(2))), source: SRC, selfOnly: true },
      { label: "Additional Ability: Potential Tiger's Roar Stun DMG Multiplier", stat: "Stun DMG Multiplier%", value: "20", source: SRC },
    ];
  }
  if (level < 2 || !potentialText[agent]) return [];
  const i = level - 2; // index into the Potential II-VI value tables
  const tag = `Potential ${ROMAN[level]}`;
  const buff = (label: string, stat: string, value: number, extra: Partial<PotentialBuff> = {}): PotentialBuff =>
    ({ label: `${tag}: ${label}`, stat, value: String(Number(value.toFixed(2))), source: SRC, ...extra });
  // Labels starting with "Additional Ability:" are gated by the team requirement.
  const ability = (label: string, stat: string, value: number): PotentialBuff =>
    ({ label: `Additional Ability: ${tag} ${label}`, stat, value: String(value), source: SRC, selfOnly: true });
  const self = { selfOnly: true };

  switch (agent) {
    case "Ellen":
      return [
        ability("Rising Storm CRIT DMG (10 stacks)", "Crit DMG", [20, 26, 32, 38, 48][i]),
        ...(level === 6 ? [ability("Ice RES ignore (10 stacks)", "Ice RES Reduction%", 10)] : []),
      ];
    case "Soldier 11":
      return [ability("Fields of Fire CRIT DMG", "Crit DMG", [16, 24, 32, 40, 48][i])];
    case "Grace":
      return [buff("Enhanced Zap Electric DMG", "Electric DMG", [10, 15, 20, 25, 30][i], self)];
    case "Harumasa":
      return [buff("Focus ATK", "ATK%", [4, 6, 8, 10, 12][i], self)];
    case "Lycaon":
      return [buff("Glacial Rush Impact (off-field, Encircle Prey)", "Impact%", [5, 7.5, 10, 12.5, 15][i], self)];
    case "Nekomata":
      return [buff("Pawpad Ambush CRIT DMG", "Crit DMG", [10, 20, 30, 40, 60][i], self)];
    case "Burnice": {
      // The small epsilon stops float error dropping a whole 0.1 step (e.g. 2.4 - 1.8).
      const steps = Math.max(0, Math.floor((getStat("Energy Regen") - 1.8) / 0.1 + 1e-6));
      let mastery = steps * [1, 1.3, 1.6, 2, 2.5][i];
      let dmg = steps * [1, 1.25, 1.5, 1.75, 2][i];
      if (level === 6) { mastery = Math.min(mastery, 25); dmg = Math.min(dmg, 20); }
      return [
        buff("Anomaly Mastery from Energy Regen", "Anomaly Mastery", mastery, self),
        buff("DMG from Energy Regen", "DMG%", dmg, self),
      ];
    }
    case "Rina": {
      const pen = [0.4, 0.8, 1.2, 1.6, 1.6][i];
      return [
        buff("PEN Ratio", "PEN Ratio", pen, self),
        // Only Potential VI states the ATK per 1% PEN Ratio.
        ...(level === 6 ? [
          buff("squad ATK from Rina PEN Ratio", "ATK", Math.min(576, Math.floor(getStat("PEN Ratio") + pen) * 8)),
          buff("squad DEF from Rina PEN Ratio", "DEF", Math.min(468, Math.floor(getStat("PEN Ratio") + pen) * 6.5)),
        ] : []),
      ];
    }
    case "Koleda":
      // Only Potential VI states numbers.
      return level === 6 ? [
        buff("Armorer Laceration DMG", "Laceration DMG", 12),
        buff("non-Armorer CRIT DMG", "Crit DMG", 35, { excludeSpecialty: "Armorer" }),
      ] : [];
    case "Vivian":
      return [
        buff("squad DMG (3 Featherbloom stacks)", "DMG%", 21),
        buff("squad Disorder DMG", "Disorder DMG%", 15),
        // Only Potential VI states the Anomaly Mastery per stack.
        ...(level === 6 ? [buff("Anomaly Mastery (3 Featherbloom stacks)", "Anomaly Mastery", 18, self)] : []),
      ];
    default:
      return [];
  }
}