// Calc-ready Drive Disc 4-piece effects. discDrives.ts only holds the description text, so the numbers the
// calculator can apply live here. 2-piece bonuses are already applied through the stat totals and are not repeated.
// Effects that need a stat the calc does not model (Sharp DMG, Anomaly DMG, Daze, Ult DMG...) stay text-only.
// Fanged Metal and White Water Ballad are hard-coded in page.tsx and intentionally absent.
export type DiscSetBuff = {
  label: string;
  stat: string;
  value: number;
  scope: "self" | "squad";
  specialty?: string[]; // wearer must have one of these specialties
  element?: string; // wearer's base element must match
};

const self = (label: string, stat: string, value: number, o: Partial<DiscSetBuff> = {}): DiscSetBuff => ({ label, stat, value, scope: "self", ...o });
const squad = (label: string, stat: string, value: number, o: Partial<DiscSetBuff> = {}): DiscSetBuff => ({ label, stat, value, scope: "squad", ...o });

export const discSetBuffPresets: Record<string, DiscSetBuff[]> = {
  "Bloodwing Nocturne": [self("CRIT DMG +30%", "Crit DMG", 30)],
  "Monument of the Star": [self("CRIT Rate +12%", "Crit Rate", 12)],
  "Thorned Rose": [self("DMG +15%", "DMG%", 15)],
  "Feathered Fate": [self("Anomaly Proficiency +50 (on entry)", "Anomaly Proficiency", 50)],
  "The Sky Ablaze": [self("CRIT DMG +30% (Ether agents)", "Crit DMG", 30, { element: "Ether" }), self("ATK +10%", "ATK%", 10)],
  "Wuthering Salon": [self("Anomaly Proficiency +50 (2 stacks)", "Anomaly Proficiency", 50), self("Windswept: DMG +18%", "DMG%", 18)],
  "Notes From the Chained": [self("Abloom: Anomaly Proficiency +48", "Anomaly Proficiency", 48)],
  "Bunny in Wonderland": [squad("Squad DMG +18% (3 stacks, Defense wearer)", "DMG%", 18, { specialty: ["Defense"] })],
  "Shining Aria": [self("Anomaly Proficiency +36", "Anomaly Proficiency", 36), self("Stunned enemy: DMG +25%", "DMG%", 25)],
  "Moonlight Lullaby": [squad("Squad DMG +18% (Support wearer)", "DMG%", 18, { specialty: ["Support"] })],
  "Dawn's Bloom": [self("Basic Attack DMG +20%", "Basic DMG%", 20), self("Attack agent: Basic Attack DMG +20%", "Basic DMG%", 20, { specialty: ["Attack"] })],
  "King of the Summit": [squad("Squad CRIT DMG +15% (Stun wearer)", "Crit DMG", 15, { specialty: ["Stun"] }), squad("Squad CRIT DMG +15% (CRIT Rate ≥ 50%)", "Crit DMG", 15, { specialty: ["Stun"] })],
  "Yunkui Tales": [self("CRIT Rate +12% (3 stacks)", "Crit Rate", 12)],
  "Phaethon's Melody": [self("Anomaly Proficiency +45", "Anomaly Proficiency", 45), self("Ether DMG +25%", "Ether DMG", 25)],
  "Shadow Harmony": [self("ATK +12% (3 stacks)", "ATK%", 12), self("CRIT Rate +12% (3 stacks)", "Crit Rate", 12)],
  "Astral Voice": [self("DMG +24% (3 stacks)", "DMG%", 24)],
  "Branch & Blade Song": [self("CRIT DMG +30% (Anomaly Mastery ≥ 115)", "Crit DMG", 30), self("CRIT Rate +12%", "Crit Rate", 12)],
  "Chaos Jazz": [self("Fire DMG +15%", "Fire DMG", 15, { element: "Fire" }), self("Electric DMG +15%", "Electric DMG", 15, { element: "Electric" })],
  "Proto Punk": [squad("Squad DMG +15%", "DMG%", 15)],
  "Polar Metal": [self("Basic Attack DMG +20%", "Basic DMG%", 20), self("Freeze/Shatter: Basic Attack DMG +20%", "Basic DMG%", 20)],
  "Puffer Electro": [self("ATK +15%", "ATK%", 15)],
  "Inferno Metal": [self("Burning enemy: CRIT Rate +28%", "Crit Rate", 28)],
  "Woodpecker Electro": [self("ATK +9%", "ATK%", 9)],
  "Thunder Metal": [self("Shocked enemy: ATK +28%", "ATK%", 28)],
  "Hormone Punk": [self("ATK +25%", "ATK%", 25)],
  "Swing Jazz": [squad("Squad DMG +15%", "DMG%", 15)],
  "Chaotic Metal": [self("CRIT DMG +20%", "Crit DMG", 20)],
};
