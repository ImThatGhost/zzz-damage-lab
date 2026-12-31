// Calc-ready Core Passive / Additional Ability / Mindscape effects, one list per agent.
// Text for each effect lives in agentKits.ts; this file holds only the numbers the calc can apply
// (flat stat changes, RES/DEF ignore, DMG bonuses). Skill-specific multipliers, extra-hit procs and
// resource effects (Energy, Decibels, etc.) are not stat changes and stay text-only.
// Mindscape-gated entries only apply when that agent's Mindscape is at or above the level.
// Labels starting with "Additional Ability:" are gated by the agent's team-composition requirement.
// Effects already hard-coded in page.tsx (Cissia, Ye Shunguang) or in teamBuffPresets are not repeated here.

export type KitBuffPreset = {
  label: string;
  stat: string;
  value: string;
  source: string;
  mindscape?: number;
  selfOnly?: boolean;
};

const SRC = "agentKits.ts";
type Opt = { m?: number; self?: boolean };
const b = (label: string, stat: string, value: number, o: Opt = {}): KitBuffPreset => ({
  label, stat, value: String(value), source: SRC,
  ...(o.m ? { mindscape: o.m } : {}), ...(o.self ? { selfOnly: true } : {}),
});
const S: Opt = { self: true };
const M = (m: number, self = false): Opt => ({ m, self });

export const kitBuffPresets: Record<string, KitBuffPreset[]> = {
  Alice: [
    b("M1 Palmful of Cilantro: target DEF -20% after Assault", "Target DEF Reduction%", 20, M(1)),
    b("M4 Rosemary on Her Lips: ignores 10% Physical RES", "Physical RES Reduction%", 10, M(4, true)),
  ],
  "Anby: Soldier 0": [
    b("Core Passive: Voltage Gap: DMG +25% vs Silver Star targets", "DMG%", 25, S),
    b("Additional Ability: Voltage Surge: CRIT Rate +10%", "Crit Rate", 10, S),
    b("M2 Fail-Safe Protocol: CRIT Rate +12%", "Crit Rate", 12, M(2, true)),
    b("M4 Silver Reverb: ignores 12% Electric RES (Silver Star)", "Electric RES Reduction%", 12, M(4, true)),
  ],
  Anton: [b("M4 Everyone Get Fired Up!: squad CRIT Rate +10%", "Crit Rate", 10, M(4))],
  Aria: [
    b("Core Passive: Innate Stage Presence: Anomaly Proficiency +90", "Anomaly Proficiency", 90, S),
    b("M2 Fantastical Beat: ignores 16% DEF", "Target DEF Reduction%", 16, M(2, true)),
    b("M2 Fantastical Beat: +8% more DEF ignored in Moment of Delusion", "Target DEF Reduction%", 8, M(2, true)),
  ],
  "Astra Yao": [
    b("M1 12-Tone Equal Temperament: target All-Attribute RES -18% (3 stacks)", "Target RES Reduction%", 18, M(1)),
    b("M2 Art of Greed: Graceful Andante ATK cap +400", "ATK", 400, M(2)),
  ],
  Banyue: [
    b("Core Passive: Sheer Force +300 (EX Special / Assist Follow-Up)", "Sheer Force", 300, S),
    b("Core Passive: Fire DMG +36% (EX Special / Assist Follow-Up)", "Fire DMG", 36, S),
    b("Core Passive: CRIT DMG +36% (EX Special / Assist Follow-Up)", "Crit DMG", 36, S),
    b("Additional Ability: Mountain's Zenith: Fire DMG +15% (3 Vidyaraja stacks)", "Fire DMG", 15, S),
    b("M1 Greed Burns Like Fire: target Fire RES -10% (Tremor)", "Fire RES Reduction%", 10, M(1)),
    b("M2 Anger Cuts Like a Blade: CRIT DMG +15%", "Crit DMG", 15, M(2, true)),
    b("M2 Anger Cuts Like a Blade: Fire DMG +15%", "Fire DMG", 15, M(2, true)),
    b("M6 Descended Vidyaraja: Fire DMG +24% (+8% per stack x3; edit if per-bonus)", "Fire DMG", 24, M(6, true)),
  ],
  Billy: [b("M6 Starlight Hero: DMG +30% (5 stacks x6%)", "DMG%", 30, M(6, true))],
  "Billy - Starlight": [
    b("Core Passive: Knight's Resolve: CRIT DMG +90% (Drive Suppression)", "Crit DMG", 90, S),
    b("M1 Heroic Entrance: ignores 18% Physical RES (after EX Special)", "Physical RES Reduction%", 18, M(1, true)),
    b("M4 Flames of Justice: CRIT DMG +16% (2 stacks x8%)", "Crit DMG", 16, M(4, true)),
  ],
  Burnice: [b("M2 Extra at No Additional Charge: squad PEN Ratio +20% (5 stacks)", "PEN Ratio", 20, M(2))],
  Caesar: [
    b("M1 Spearhead Advance: nearby enemies All-Attribute RES -15%", "Target RES Reduction%", 15, M(1)),
    b("M2 Legacy of the Far Lands: shield bearer ATK buff x1.5 (+500)", "ATK", 500, M(2)),
    b("M6 Overlord's Will: CRIT Rate +30%", "Crit Rate", 30, M(6, true)),
    b("M6 Overlord's Will: CRIT DMG +60%", "Crit DMG", 60, M(6, true)),
  ],
  Claret: [
    b("Core Passive: Crimson Inscription: CRIT Rate +15%", "Crit Rate", 15, S),
    b("Additional Ability: Bloodline Legacy: Armorer Laceration DMG +25% (Remnant Edge)", "Laceration DMG", 25),
    b("M2 Crown of Inherited Flame: ignores 18% Electric RES", "Electric RES Reduction%", 18, M(2, true)),
  ],
  Corin: [
    b("Additional Ability: Cleanup Assistance: DMG +35% vs Stunned enemies", "DMG%", 35, S),
    b("M1 Open Trauma: DMG +12% vs target", "DMG%", 12, M(1, true)),
    b("M2 Atomic Smash: target Physical RES -10% (20 stacks x0.5%)", "Physical RES Reduction%", 10, M(2)),
  ],
  Ellen: [
    b("Additional Ability: Rising Storm: Ice DMG +30% (10 stacks x3%)", "Ice DMG", 30, S),
    b("M6 The Feast Begins: PEN Ratio +20%", "PEN Ratio", 20, M(6, true)),
  ],
  Evelyn: [
    b("Core Passive: Entangle: CRIT Rate +25% (Binding Seal)", "Crit Rate", 25, S),
    b("M1 Dreamweave: ignores 12% DEF of Bound enemies", "Target DEF Reduction%", 12, M(1, true)),
    b("M2 Dance of Fire: ATK +15%", "ATK%", 15, M(2, true)),
    b("M4 Fate's Melody: CRIT DMG +40% (with shield)", "Crit DMG", 40, M(4, true)),
  ],
  Grace: [b("M2 Lightning Piercer: target Electric RES -8.5%", "Electric RES Reduction%", 8.5, M(2))],
  Harumasa: [
    b("Additional Ability: Overclock: DMG +40% vs Stunned / Anomaly enemies", "DMG%", 40, S),
    b("M6 Tacit Understanding: ignores 15% Electric RES", "Electric RES Reduction%", 15, M(6, true)),
  ],
  Hugo: [
    b("Core Passive: Dark Abyss Reverb: CRIT Rate +12%", "Crit Rate", 12, S),
    b("Core Passive: Dark Abyss Reverb: CRIT DMG +25%", "Crit DMG", 25, S),
    b("Core Passive: ATK +300 (1 Stun agent in squad)", "ATK", 300, S),
    b("Core Passive: ATK +600 more (2 Stun agents in squad; enable both)", "ATK", 600, S),
    b("M4 Dramatic Theory: ignores 12% Ice RES", "Ice RES Reduction%", 12, M(4, true)),
  ],
  "Jane Doe": [b("M2 Adapt to the Environment: ignores 15% DEF (Gnawed)", "Target DEF Reduction%", 15, M(2, true))],
  "Ju Fufu": [
    b("Core Passive: Tiger's Roar: squad CRIT DMG +20%", "Crit DMG", 20),
    b("Core Passive: Tiger's Roar: squad CRIT DMG +30% more (max, needs ATK over 2,800)", "Crit DMG", 30),
    b("M1 Super Scary Little Tiger: CRIT Rate +12%", "Crit Rate", 12, M(1, true)),
    b("M2 Almighty Qingming Warrior: squad CRIT DMG +22%", "Crit DMG", 22, M(2)),
    b("M4 Monster-Slaying Tiger Mystic: CRIT DMG +35%", "Crit DMG", 35, M(4, true)),
  ],
  Kafka: [
    b("Core Passive: Terminating Sonata: Anomaly Proficiency +84", "Anomaly Proficiency", 84, S),
    b("M2 Nightmare in the Mist: Anomaly Proficiency +35", "Anomaly Proficiency", 35, M(2, true)),
    b("M2 Nightmare in the Mist: DMG +25%", "DMG%", 25, M(2, true)),
    b("M6 Castle of Intertwined Fates: ATK +200", "ATK", 200, M(6, true)),
  ],
  Lighter: [
    b("M1 The Champion: Fire RES -10% more", "Fire RES Reduction%", 10, M(1)),
    b("M1 The Champion: Ice RES -10% more", "Ice RES Reduction%", 10, M(1)),
    b("M2 Red Scarf: Elation Fire DMG +5% more (x1.2)", "Fire DMG", 5, M(2)),
    b("M2 Red Scarf: Elation Ice DMG +5% more (x1.2)", "Ice DMG", 5, M(2)),
  ],
  Lucy: [b("M4 Chaos Ball Game: squad CRIT DMG +10% (Cheer On!)", "Crit DMG", 10, M(4))],
  Lycaon: [b("M6 Ruthless Hunter: target takes +50% DMG from Lycaon (5 stacks x10%)", "DMG%", 50, M(6, true))],
  Manato: [
    b("Core Passive: Molten Edge: CRIT Rate +10%", "Crit Rate", 10, S),
    b("Core Passive: Molten Edge: Fire DMG +20%", "Fire DMG", 20, S),
    b("M2 Day & Night, Kitchen & Love: ignores 8% Fire RES", "Fire RES Reduction%", 8, M(2, true)),
    b("M6 Beyond Dreams of the Past: Fire DMG +15% (5 stacks x3%)", "Fire DMG", 15, M(6, true)),
  ],
  Miyabi: [b("M2 Breath Technique: CRIT Rate +15%", "Crit Rate", 15, M(2, true))],
  "Nangong Yu": [
    b("Core Passive: Prodigious Idol: Anomaly Proficiency +60", "Anomaly Proficiency", 60, S),
    b("Core Passive: Prodigious Idol: squad DMG +13%", "DMG%", 13),
    b("M1 Lazy Spotlight: target All-Attribute RES -18%", "Target RES Reduction%", 18, M(1)),
    b("M4 Accomplice's Dance Step: Anomaly Proficiency +40", "Anomaly Proficiency", 40, M(4, true)),
  ],
  Nekomata: [
    b("Core Passive: DMG +60% after Dodge Counter / Quick Assist", "DMG%", 60, S),
    b("M1 Bird Hunter: ignores 16% Physical RES (back attacks)", "Physical RES Reduction%", 16, M(1, true)),
    b("M4 Sharpen Claws: CRIT Rate +14% (2 stacks x7%)", "Crit Rate", 14, M(4, true)),
    b("M6 Predator Lineage: CRIT DMG +54% (3 stacks x18%)", "Crit DMG", 54, M(6, true)),
  ],
  Nicole: [b("M6 Corrupting Energy Field: squad CRIT Rate +15% (10 stacks x1.5%)", "Crit Rate", 15, M(6))],
  Norma: [
    b("Core Passive: En-Nah Barrage: squad DMG +20%", "DMG%", 20),
    b("Core Passive: En-Nah Barrage: ATK +44", "ATK", 44, S),
    b("M1 Visionary Extremism: target All-Attribute RES -15%", "Target RES Reduction%", 15, M(1)),
  ],
  "Orphie & Magus": [
    b("Core Passive: CRIT Rate +25%", "Crit Rate", 25, S),
    b("Core Passive: Zeroed In: ATK +280 (+20 per 0.1 Energy Regen over 1.6, max +700 total)", "ATK", 280),
    b("M1 Luxurious Cat House: ignores 15% Fire RES", "Fire RES Reduction%", 15, M(1, true)),
    b("M1 Luxurious Cat House: Zeroed In agents DMG +20%", "DMG%", 20, M(1)),
    b("M2 Weird Food List: ATK +20% after Ultimate", "ATK%", 20, M(2, true)),
  ],
  "Pan Yinhu": [
    b("M1 Qi Shield: all units deal +10% DMG vs Depleted Qi", "DMG Taken%", 10, M(1)),
    b("M6 Meridian Theory: Sheer Force cap +180", "Sheer Force", 180, M(6)),
  ],
  Phoenix: [
    b("Core Passive: Anomaly Proficiency +85", "Anomaly Proficiency", 85, S),
    b("M2 Curiosity Won't Kill the Cat: DMG +30% vs Sear targets", "DMG%", 30, M(2, true)),
    b("M6 Notes From Confinement: ignores 15% All-Attribute RES", "Target RES Reduction%", 15, M(6, true)),
  ],
  Piper: [b("Core Passive: Power (20+ stacks): squad DMG +18%", "DMG%", 18)],
  Promeia: [
    b("M2 Faltering Conviction: Anomaly Proficiency +40", "Anomaly Proficiency", 40, M(2, true)),
    b("M6 To Be Continued: ignores 15% All-Attribute RES", "Target RES Reduction%", 15, M(6, true)),
  ],
  Pulchra: [
    b("M1 Self-Interest: CRIT Rate +10% vs Binding Trap targets", "Crit Rate", 10, M(1, true)),
    b("M2 Opportunistic: ATK +10% (Hunter's Gait)", "ATK%", 10, M(2, true)),
  ],
  Pyrois: [
    b("Core Passive: CRIT DMG +40%", "Crit DMG", 40, S),
    b("Core Passive: Sunflare: DMG +40%", "DMG%", 40, S),
    b("M1 Shadows of Twilight Past: CRIT Rate +8%", "Crit Rate", 8, M(1, true)),
  ],
  Qingyi: [
    b("M1 Insulation Breakdown: target DEF -15% (Flash Connect)", "Target DEF Reduction%", 15, M(1)),
    b("M1 Insulation Breakdown: CRIT Rate +20% (Flash Connect)", "Crit Rate", 20, M(1, true)),
    b("M6 Eight Meridians: target Attribute RES -20%", "Target RES Reduction%", 20, M(6)),
  ],
  Remielle: [
    b("Core Passive: squad ATK +1,600 (max, 3 Anomaly agents; 6%/12%/40% of her ATK for 1/2/3)", "ATK", 1600),
    b("M2 Fall Into the Noise: Anomaly agents ignore 15% DEF vs Prismatic targets", "Target DEF Reduction%", 15, M(2)),
  ],
  Rina: [
    b("M2 Master's Paragon: DMG +15% on switch-in", "DMG%", 15, M(2, true)),
    b("M6 Stormy Night's Fright: squad Electric DMG +15%", "Electric DMG", 15, M(6)),
  ],
  Robin: [
    b("M1 Life Is Like a Song: squad ignores 20% DEF (Accent Beat consumed)", "Target DEF Reduction%", 20, M(1)),
    b("M2 Talent and Dedication: squad ignores 15% All-Attribute RES", "Target RES Reduction%", 15, M(2)),
    b("M4 Onstage and Backstage: DMG +10%", "DMG%", 10, M(4, true)),
  ],
  Roxy: [
    b("Core Passive: DMG +8%", "DMG%", 8, S),
    b("Core Passive: ATK +960 (max, from Energy Regen over 1.2; edit value)", "ATK", 960, S),
    b("Core Passive: squad CRIT DMG +40% (max, non-Armorer; 0.4% per 1% Roxy CRIT Rate)", "Crit DMG", 40),
    b("Core Passive: squad Armorer Laceration DMG +20% (max; 0.2% per 1% Roxy CRIT Rate)", "Laceration DMG", 20),
    b("M1 Versatile Attendant: target All-Attribute RES -15%", "Target RES Reduction%", 15, M(1)),
    b("M1 Versatile Attendant: CRIT DMG +40%", "Crit DMG", 40, M(1, true)),
    b("M6 Eternity and the Clockwork Doll: ignores 15% Wind RES", "Wind RES Reduction%", 15, M(6, true)),
  ],
  Seed: [
    b("Core Passive: Onslaught: ATK +100", "ATK", 100, S),
    b("Core Passive: Onslaught: CRIT DMG +15%", "Crit DMG", 15, S),
    b("Core Passive: Besiege: DMG +12.5%", "DMG%", 12.5, S),
    b("M2 Light Absorption Technique: ignores 20% DEF (Besiege)", "Target DEF Reduction%", 20, M(2, true)),
    b("M6 Theory of the Heart: CRIT DMG +50%", "Crit DMG", 50, M(6, true)),
  ],
  Severian: [
    b("Core Passive: CRIT DMG +60%", "Crit DMG", 60, S),
    b("Core Passive: DMG +25%", "DMG%", 25, S),
    b("Core Passive: DMG +30% more (another Wind agent in squad)", "DMG%", 30, S),
    b("Core Passive: ATK +850 (max, 8.5 per 1% CRIT Rate up to 100%; edit value)", "ATK", 850, S),
    b("M1 Double Espresso: ignores 15% Wind RES", "Wind RES Reduction%", 15, M(1, true)),
    b("M2 Reins of Reason: PEN Ratio +20%", "PEN Ratio", 20, M(2, true)),
    b("M4 Between Light and Shadow: ATK +10%", "ATK%", 10, M(4, true)),
  ],
  Sigrid: [
    b("Core Passive: Aerial Patrol Spear: CRIT Rate +33%", "Crit Rate", 33, S),
    b("Core Passive: ATK +120", "ATK", 120, S),
    b("Core Passive: DMG +15% vs Contamination targets", "DMG%", 15, S),
    b("M1 Long, Long Ago: ATK +25%", "ATK%", 25, M(1, true)),
    b("M2 Legend's First Act: PEN Ratio +24% (Unbridled Spear / Converging Spear)", "PEN Ratio", 24, M(2, true)),
    b("M4 Hero in Training: DMG +18%", "DMG%", 18, M(4, true)),
  ],
  "Soldier 11": [
    b("Core Passive: Fire DMG +10%", "Fire DMG", 10, S),
    b("Core Passive: Fire DMG +22.5% more vs Stunned enemies", "Fire DMG", 22.5, S),
  ],
  Soukaku: [b("M4 Hypothermia: target Ice RES -10%", "Ice RES Reduction%", 10, M(4))],
  Sunbringer: [
    b("Core Passive: Eternal Day: CRIT Rate +40%", "Crit Rate", 40, S),
    b("Core Passive: Eternal Day: ignores 20% DEF", "Target DEF Reduction%", 20, S),
    b("Core Passive: All Wishes United: Laceration DMG +25%", "Laceration DMG", 25, S),
    b("M1 The Reclusive Void Hunter: ignores 15% Fire RES", "Fire RES Reduction%", 15, M(1, true)),
    b("M4 The Devotee's Phantom: DMG +10%", "DMG%", 10, M(4, true)),
    b("M6 The Hope of Day Break: ignores 15% DEF", "Target DEF Reduction%", 15, M(6, true)),
  ],
  Sunna: [
    b("M1 Loneliness Corruption Symptoms: target DEF -21% (3 stacks x7%)", "Target DEF Reduction%", 21, M(1)),
    b("M6 Hollow Big Bang: CRIT DMG +105% (max; 0.03% of ATK; edit value)", "Crit DMG", 105, M(6, true)),
  ],
  Velina: [
    b("Core Passive: DMG +35% (max, from Energy Regen over 1.2; edit value)", "DMG%", 35, S),
    b("Core Passive: Anomaly Mastery +84 (max; edit value)", "Anomaly Mastery", 84, S),
    b("M4 Tea Party Tribunal: ATK +15%", "ATK%", 15, M(4, true)),
  ],
  Vivian: [
    b("M1 Walking Into the Orchard: Anomaly DMG +16% on Prophecy targets", "Anomaly DMG%", 16, M(1)),
    b("M1 Walking Into the Orchard: Disorder DMG +16% on Prophecy targets", "Disorder DMG%", 16, M(1)),
    b("M2 Stormy Night, Stormy Night: ignores 15% All-Attribute RES", "Target RES Reduction%", 15, M(2, true)),
    b("M4 The Wind Between the Reeds: ATK +12%", "ATK%", 12, M(4, true)),
    b("M6 Vivian: Ether DMG +40%", "Ether DMG", 40, M(6, true)),
  ],
  Yanagi: [
    b("Core Passive: Electric DMG +20% (after EX Special hit)", "Electric DMG", 20, S),
    b("M1 Know Thy Self, Know Thy Enemy: Anomaly Proficiency +80", "Anomaly Proficiency", 80, M(1, true)),
    b("M4 Chessmaster: PEN Ratio +16% vs Exposed targets", "PEN Ratio", 16, M(4)),
  ],
  Yidhari: [
    b("Core Passive: DMG +100% (max, HP below 50%; edit value)", "DMG%", 100, S),
    b("Core Passive: CRIT DMG +30% (HP below 50%)", "Crit DMG", 30, S),
    b("M1 The Past Lost Beneath the Abyss: ignores 20% Ice RES", "Ice RES Reduction%", 20, M(1, true)),
    b("M2 Who Lingers Here, Lost in Thought?: CRIT DMG +40%", "Crit DMG", 40, M(2, true)),
    b("M6 At Last, a Peaceful Dream: Sheer DMG +25% (Erudition)", "DMG%", 25, M(6, true)),
  ],
  Yixuan: [
    b("Core Passive: DMG +60% (Basic / EX / Assist Follow-Up / Chain / Ultimate)", "DMG%", 60, S),
    b("Core Passive: Meditation: CRIT DMG +40%", "Crit DMG", 40, S),
    b("M1 Spiritual Path: CRIT Rate +10%", "Crit Rate", 10, M(1, true)),
    b("M2 Ward Off Misfortune: ignores 15% Ether RES (Ultimate / EX Special)", "Ether RES Reduction%", 15, M(2, true)),
    b("M6 Swift Yet Still: Sheer DMG +20% (Meditation)", "DMG%", 20, M(6, true)),
  ],
  Zhao: [
    b("M1 Righteous Verdict: squad ignores 15% All-Attribute RES", "Target RES Reduction%", 15, M(1)),
    b("M2 Krampus Senior: squad ATK +15%", "ATK%", 15, M(2)),
    b("M2 Krampus Senior: Zhao ATK +5% more (20% total)", "ATK%", 5, M(2, true)),
  ],
  "Zhu Yuan": [
    b("Core Passive: Suppressive Mode: DMG +40% (Enhanced Shotshells)", "DMG%", 40, S),
    b("Core Passive: Suppressive Mode: DMG +40% more vs Stunned", "DMG%", 40, S),
    b("Core Passive: CRIT Rate +30% (after EX Special / Chain / Ultimate)", "Crit Rate", 30, S),
    b("M2 Ether Ember: Ether DMG +50% (5 stacks x10%, Shotshell skills)", "Ether DMG", 50, M(2, true)),
    b("M4 Ether Perforation: ignores 25% Ether RES", "Ether RES Reduction%", 25, M(4, true)),
  ],
};