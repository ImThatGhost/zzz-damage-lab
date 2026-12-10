import { agentKits } from "./agentKits";

export type AgentClass =
  | "Attack"
  | "Anomaly"
  | "Rupture"
  | "Armorer"
  | "Support"
  | "Defense"
  | "Stun";

export type CustomAbilityTrigger = {
  condition: "always" | "anyTeammate" | "sameElement" | "sameFaction" | "specialty";
  specialty?: AgentClass;
};

export type CustomAbilityIfThen = {
  conditionStat: string;
  operator: ">" | ">=" | "<" | "<=" | "=";
  threshold: string;
  stepSize: string;
  bonusPerStep: string;
  maxBonus: string;
};

export type CustomAbilityBuff = {
  id: string;
  name: string;
  stat: string;
  value: string;
  ifThen?: CustomAbilityIfThen;
};

export type CustomAdditionalAbility = {
  requirement: string;
  triggers?: CustomAbilityTrigger[];
  condition?: CustomAbilityTrigger["condition"];
  specialty?: AgentClass;
  effectName: string;
  buffs?: CustomAbilityBuff[];
  stat?: string;
  value?: string;
  selfOnly?: boolean;
  ifThen?: CustomAbilityIfThen;
};

export type Agent = {
  id: string;
  name: string;
  rank?: "S" | "A";
  element: string;
  specialty: AgentClass;
  group: "DPS" | "Support";
  faction: string;
  specialtyStats?: {
    sheerForce?: number;
    sheerForceAtkConversion?: number;
    sheerForceConversion?: number;
    lacerationDmg?: number;
  };
  baseStats: {
    hp: number;
    atk: number;
    def: number;
    impact: number;
    critRate: number;
    critDamage: number;
    anomalyProficiency: number;
    anomalyMastery: number;
  };
  portrait: string;
  corePassive: string;
  mindscapes: string[];
  mindscapeEffects?: Record<string, { name: string; text: string }>;
  isCustom?: boolean;
  hasAftershock?: boolean;
  hasEtherVeil?: boolean;
  etherVeilDescription?: string;
  etherVeilBuffs?: CustomAbilityBuff[];
  isVoidHunter?: boolean;
  specialElementName?: string;
  additionalAbility?: CustomAdditionalAbility;
};

type AgentRow = {
  id: string;
  name: string;
  element: string;
  specialty: AgentClass;
  faction: string;
};

type Level60Stats = [
  hp: number,
  atk: number,
  def: number,
  impact: number,
  critRate: number,
  critDamage: number,
  anomalyProficiency: number,
  anomalyMastery: number,
];

const blankStats: Agent["baseStats"] = {
  hp: 0,
  atk: 0,
  def: 0,
  impact: 0,
  critRate: 0,
  critDamage: 0,
  anomalyProficiency: 0,
  anomalyMastery: 0,
};

const mindscapes = ["M0", "M1", "M2", "M3", "M4", "M5", "M6"];

const damageSpecialties = new Set<AgentClass>([
  "Attack",
  "Anomaly",
  "Rupture",
  "Armorer",
]);

// Zero values mean that a field is not verified in the cited data.
// Names, elements, specialties, and factions use the current roster records;
// "Unknown" marks a faction that still needs verification.
const roster: AgentRow[] = [
  { id: "alice", name: "Alice", element: "Physical", specialty: "Anomaly", faction: "Spook Shack" },
  { id: "anby", name: "Anby", element: "Electric", specialty: "Stun", faction: "Cunning Hares" },
  { id: "anby_soldier_0", name: "Anby: Soldier 0", element: "Electric", specialty: "Attack", faction: "Obol Squad" },
  { id: "anton", name: "Anton", element: "Electric", specialty: "Attack", faction: "Belobog Heavy Industries" },
  { id: "aria", name: "Aria", element: "Ether", specialty: "Anomaly", faction: "Angels of Delusion" },
  { id: "astra_yao", name: "Astra Yao", element: "Ether", specialty: "Support", faction: "Stars of Lyra" },
  { id: "banyue", name: "Banyue", element: "Fire", specialty: "Rupture", faction: "Krampus" },
  { id: "ben", name: "Ben", element: "Fire", specialty: "Defense", faction: "Belobog Heavy Industries" },
  { id: "billy", name: "Billy", element: "Physical", specialty: "Attack", faction: "Cunning Hares" },
  { id: "billy_starlight", name: "Billy - Starlight", element: "Physical", specialty: "Rupture", faction: "Cunning Hares" },
  { id: "burnice", name: "Burnice", element: "Fire", specialty: "Anomaly", faction: "Sons of Calydon" },
  { id: "caesar", name: "Caesar", element: "Physical", specialty: "Defense", faction: "Sons of Calydon" },
  { id: "cissia", name: "Cissia", element: "Electric", specialty: "Attack", faction: "New Eridu Public Security" },
  { id: "claret", name: "Claret", element: "Electric", specialty: "Armorer", faction: "Roscaelifer" },
  { id: "corin", name: "Corin", element: "Physical", specialty: "Attack", faction: "Victoria Housekeeping Co." },
  { id: "dialyn", name: "Dialyn", element: "Physical", specialty: "Stun", faction: "Krampus" },
  { id: "ellen", name: "Ellen", element: "Ice", specialty: "Attack", faction: "Victoria Housekeeping Co." },
  { id: "evelyn", name: "Evelyn", element: "Fire", specialty: "Attack", faction: "Stars of Lyra" },
  { id: "grace", name: "Grace", element: "Electric", specialty: "Anomaly", faction: "Belobog Heavy Industries" },
  { id: "harumasa", name: "Harumasa", element: "Electric", specialty: "Attack", faction: "Hollow Special Operations Section 6" },
  { id: "hugo", name: "Hugo", element: "Ice", specialty: "Attack", faction: "Mockingbird" },
  { id: "jane_doe", name: "Jane Doe", element: "Physical", specialty: "Anomaly", faction: "New Eridu Public Security" },
  { id: "ju_fufu", name: "Ju Fufu", element: "Fire", specialty: "Stun", faction: "Yunkui Summit" },
  { id: "kafka", name: "Kafka", element: "Electric", specialty: "Anomaly", faction: "Unknown Realm" },
  { id: "koleda", name: "Koleda", element: "Fire", specialty: "Stun", faction: "Belobog Heavy Industries" },
  { id: "lighter", name: "Lighter", element: "Fire", specialty: "Stun", faction: "Sons of Calydon" },
  { id: "lucia", name: "Lucia", element: "Ether", specialty: "Support", faction: "Spook Shack" },
  { id: "lucy", name: "Lucy", element: "Fire", specialty: "Support", faction: "Sons of Calydon" },
  { id: "lycaon", name: "Lycaon", element: "Ice", specialty: "Stun", faction: "Victoria Housekeeping Co." },
  { id: "manato", name: "Manato", element: "Fire", specialty: "Rupture", faction: "Spook Shack" },
  { id: "miyabi", name: "Miyabi", element: "Ice", specialty: "Anomaly", faction: "Hollow Special Operations Section 6" },
  { id: "nangong_yu", name: "Nangong Yu", element: "Ether", specialty: "Stun", faction: "Angels of Delusion" },
  { id: "nekomata", name: "Nekomata", element: "Physical", specialty: "Attack", faction: "Cunning Hares" },
  { id: "nicole", name: "Nicole", element: "Ether", specialty: "Support", faction: "Cunning Hares" },
  { id: "norma", name: "Norma", element: "Fire", specialty: "Stun", faction: "Roscaelifer" },
  { id: "orphie_magus", name: "Orphie & Magus", element: "Fire", specialty: "Attack", faction: "Obol Squad" },
  { id: "pan_yinhu", name: "Pan Yinhu", element: "Physical", specialty: "Defense", faction: "Yunkui Summit" },
  { id: "phoenix", name: "Phoenix", element: "Fire", specialty: "Anomaly", faction: "Krampus" },
  { id: "piper", name: "Piper", element: "Physical", specialty: "Anomaly", faction: "Sons of Calydon" },
  { id: "promeia", name: "Promeia", element: "Ice", specialty: "Anomaly", faction: "Krampus" },
  { id: "pulchra", name: "Pulchra", element: "Physical", specialty: "Stun", faction: "Sons of Calydon" },
  { id: "pyrois", name: "Pyrois", element: "Ether", specialty: "Attack", faction: "Phaethon" },
  { id: "qingyi", name: "Qingyi", element: "Electric", specialty: "Stun", faction: "New Eridu Public Security" },
  { id: "remielle", name: "Remielle", element: "Lumiflux", specialty: "Anomaly", faction: "Covenant of Dayat" },
  { id: "rina", name: "Rina", element: "Electric", specialty: "Support", faction: "Victoria Housekeeping Co." },
  { id: "robin", name: "Robin", element: "Ether", specialty: "Defense", faction: "Unknown Realm" },
  { id: "roxy", name: "Roxy", element: "Wind", specialty: "Stun", faction: "Roscaelifer" },
  { id: "seed", name: "Seed", element: "Electric", specialty: "Attack", faction: "Obol Squad" },
  { id: "seth", name: "Seth", element: "Electric", specialty: "Defense", faction: "New Eridu Public Security" },
  { id: "severian", name: "Severian", element: "Wind", specialty: "Attack", faction: "New Eridu Public Security" },
  { id: "sigrid", name: "Sigrid", element: "Ice", specialty: "Attack", faction: "Roscaelifer" },
  { id: "soldier_11", name: "Soldier 11", element: "Fire", specialty: "Attack", faction: "Obol Squad" },
  { id: "soukaku", name: "Soukaku", element: "Ice", specialty: "Support", faction: "Hollow Special Operations Section 6" },
  { id: "sunbringer", name: "Sunbringer", element: "Genesis Flare", specialty: "Armorer", faction: "Roscaelifer" },
  { id: "sunna", name: "Sunna", element: "Physical", specialty: "Support", faction: "Angels of Delusion" },
  { id: "trigger", name: "Trigger", element: "Electric", specialty: "Stun", faction: "Obol Squad" },
  { id: "velina", name: "Velina", element: "Wind", specialty: "Anomaly", faction: "Roscaelifer" },
  { id: "vivian", name: "Vivian", element: "Ether", specialty: "Anomaly", faction: "Mockingbird" },
  { id: "yanagi", name: "Yanagi", element: "Electric", specialty: "Anomaly", faction: "Hollow Special Operations Section 6" },
  { id: "ye_shunguang", name: "Ye Shunguang", element: "Honed Edge", specialty: "Attack", faction: "Yunkui Summit" },
  { id: "yidhari", name: "Yidhari", element: "Ice", specialty: "Rupture", faction: "Spook Shack" },
  { id: "yixuan", name: "Yixuan", element: "Auric Ink", specialty: "Rupture", faction: "Yunkui Summit" },
  { id: "yuzuha", name: "Yuzuha", element: "Physical", specialty: "Support", faction: "Spook Shack" },
  { id: "zhao", name: "Zhao", element: "Ice", specialty: "Defense", faction: "Krampus" },
  { id: "zhu_yuan", name: "Zhu Yuan", element: "Ether", specialty: "Attack", faction: "New Eridu Public Security" },
];

// In-game rarity rank for the built-in roster. Agents not in this set are S-Rank.
const aRankAgentIds = new Set([
  "anby",
  "anton",
  "ben",
  "billy",
  "corin",
  "lucy",
  "manato",
  "nicole",
  "pan_yinhu",
  "piper",
  "pulchra",
  "seth",
  "soukaku",
]);

// Gachabase Lv. 60/60 stats in the field order defined by Level60Stats.
// Core F passive stat bonuses are listed separately by Gachabase and stay separate from raw base stats.
// A 0 means Gachabase does not list that standard stat field for the agent.
const level60Stats: Record<string, Level60Stats> = {
  alice: [7673, 880, 606, 86, 5, 50, 118, 142],
  anby: [7500, 658, 612, 136, 5, 50, 93, 94],
  anby_soldier_0: [7673, 929, 612, 93, 19.4, 50, 93, 94],
  anton: [7219, 791, 622, 95, 19.4, 50, 90, 86],
  aria: [7749, 863, 619, 87, 5, 50, 116, 151],
  astra_yao: [8609, 715, 600, 83, 5, 50, 92, 93],
  banyue: [8497, 859, 445, 95, 19.4, 50, 89, 90],
  ben: [8577, 653, 724, 95, 5, 50, 90, 86],
  billy: [6907, 787, 606, 91, 19.4, 50, 91, 92],
  billy_starlight: [8497, 859, 445, 95, 19.4, 50, 89, 90],
  burnice: [7368, 863, 600, 83, 5, 50, 120, 118],
  caesar: [9526, 711, 753, 123, 5, 50, 90, 87],
  cissia: [7673, 938, 606, 93, 5, 50, 93, 94],
  claret: [5651, 0, 441, 93, 33.8, 50, 79, 80],
  corin: [6976, 807, 604, 93, 5, 78.8, 96, 93],
  dialyn: [8250, 758, 612, 110, 19.4, 50, 93, 94],
  ellen: [7673, 938, 606, 93, 19.4, 50, 93, 94],
  evelyn: [7788, 929, 612, 93, 19.4, 50, 90, 92],
  grace: [7482, 825, 600, 83, 5, 50, 116, 151],
  harumasa: [7405, 915, 600, 90, 19.4, 50, 95, 80],
  hugo: [7940, 919, 616, 95, 19.4, 50, 90, 86],
  jane_doe: [7788, 880, 606, 86, 5, 50, 114, 148],
  ju_fufu: [8250, 765, 597, 118, 19.4, 50, 96, 93],
  kafka: [7788, 872, 612, 86, 5, 50, 168, 112],
  koleda: [8127, 735, 594, 134, 5, 50, 96, 97],
  lighter: [8253, 797, 612, 137, 5, 50, 90, 91],
  lucia: [8477, 758, 594, 83, 5, 50, 95, 96],
  lucy: [8025, 658, 612, 86, 5, 50, 93, 94],
  lycaon: [8416, 728, 606, 137, 5, 50, 90, 91],
  manato: [7724, 755, 443, 95, 5, 50, 90, 87],
  miyabi: [7673, 880, 606, 86, 5, 50, 238, 116],
  nangong_yu: [8373, 746, 622, 120, 5, 50, 93, 126],
  nekomata: [7560, 910, 587, 92, 19.4, 50, 96, 97],
  nicole: [8145, 649, 622, 88, 5, 50, 93, 90],
  norma: [7799, 762, 582, 106, 19.4, 50, 98, 99],
  orphie_magus: [7788, 929, 612, 93, 5, 50, 90, 92],
  pan_yinhu: [8453, 661, 712, 94, 5, 50, 90, 91],
  phoenix: [7673, 872, 612, 86, 5, 50, 118, 152],
  piper: [6976, 758, 612, 86, 5, 50, 118, 116],
  promeia: [7788, 872, 612, 86, 5, 50, 114, 148],
  pulchra: [7612, 665, 606, 136, 5, 50, 90, 92],
  pyrois: [7673, 924, 612, 94, 19.4, 50, 93, 94],
  qingyi: [8250, 758, 612, 136, 5, 50, 93, 94],
  remielle: [7482, 823, 600, 83, 5, 50, 170, 115],
  rina: [8609, 717, 600, 83, 5, 50, 92, 93],
  robin: [8754, 750, 706, 90, 5, 50, 95, 96],
  roxy: [8418, 741, 641, 100, 19.4, 50, 63, 110],
  seed: [7673, 929, 612, 93, 5, 78.8, 93, 94],
  seth: [8701, 643, 746, 94, 5, 50, 90, 86],
  severian: [7826, 933, 606, 94, 5, 78.8, 90, 91],
  sigrid: [7788, 938, 606, 93, 19.4, 50, 90, 92],
  soldier_11: [7673, 888, 612, 93, 19.4, 50, 93, 94],
  soukaku: [8025, 665, 597, 86, 5, 50, 96, 93],
  sunbringer: [5736, 0, 441, 93, 33.8, 50, 77, 78],
  sunna: [8477, 750, 600, 98, 5, 50, 95, 96],
  trigger: [7923, 750, 600, 131, 5, 50, 95, 96],
  velina: [7788, 872, 612, 86, 5, 50, 165, 112],
  vivian: [7673, 880, 606, 86, 5, 50, 118, 144],
  yanagi: [7788, 872, 612, 86, 5, 50, 114, 148],
  ye_shunguang: [7673, 938, 606, 83, 19.4, 50, 93, 94],
  yidhari: [8497, 859, 448, 95, 19.4, 50, 90, 87],
  yixuan: [8373, 872, 441, 93, 19.4, 50, 90, 92],
  yuzuha: [8829, 758, 612, 86, 5, 50, 93, 124],
  zhao: [9117, 765, 701, 93, 5, 50, 96, 93],
  zhu_yuan: [7482, 919, 600, 90, 5, 78.8, 92, 93],
};

// Class-specific Level 60 stats recorded by Gachabase. Rupture agents convert
// 30% of ATK and gain 0.1 Sheer Force per point of Max HP.
const level60SpecialtyStats: Record<string, NonNullable<Agent["specialtyStats"]>> = {
  banyue: { sheerForce: 0, sheerForceAtkConversion: 0.3, sheerForceConversion: 0.1 },
  billy_starlight: { sheerForce: 0, sheerForceAtkConversion: 0.3, sheerForceConversion: 0.1 },
  claret: { lacerationDmg: 150 },
  manato: { sheerForce: 0, sheerForceAtkConversion: 0.3, sheerForceConversion: 0.1 },
  sunbringer: { lacerationDmg: 150 },
  yidhari: { sheerForce: 0, sheerForceAtkConversion: 0.3, sheerForceConversion: 0.1 },
  yixuan: { sheerForce: 0, sheerForceAtkConversion: 0.3, sheerForceConversion: 0.1 },
};

// Square Agent icons sourced from each Agent's Gachabase Release page.
const portraitUrls: Record<string, string> = {
  alice: "https://i.gachabase.net/XBTDgXxAnbnmTwWAIp3qkVRi633RgFJj0vC66Emk4A0/q:50/f:webp/plain/zzz/assets/73cb4c1c089db0f95dce8def4397116b.png",
  anby: "https://i.gachabase.net/Q-YqSHyHz58IYIfkLFMpuajQyW7Z3daGvaScgE8ALOU/q:50/f:webp/plain/zzz/assets/3c9765a8e32d9ac058fa66c467970b02.png",
  anby_soldier_0: "https://i.gachabase.net/_U4boq_w29Z5nl9mn-3-0emboSlVbWduRMFa_U_cJf8/q:50/f:webp/plain/zzz/assets/468a5aea6346e2be13517e6e117cac69.png",
  anton: "https://i.gachabase.net/Smz-h_Bv95C93fHhddhYX2aR5wjWyzZaDLbRGbpWK0M/q:50/f:webp/plain/zzz/assets/864281723eff5f364bd7dd03bc03db70.png",
  aria: "https://i.gachabase.net/LpJNhynTaJWKvSfa2KNjXf6_aQMrsLqlr5YpIlkuV_g/q:50/f:webp/plain/zzz/assets/67d9859574441652392d025e98b3241d.png",
  astra_yao: "https://i.gachabase.net/G-X2Jjl6nb1Myun1UNE3YztEH262-6Wk55pEAXv_RbQ/q:50/f:webp/plain/zzz/assets/a44d064d8e864a20dbe94ed1cdc344ac.png",
  banyue: "https://i.gachabase.net/S4ADnfW9VYATX9wUzQPfHXx5TqgtTIhUFaHA0Gv3zHQ/q:50/f:webp/plain/zzz/assets/3fb40cbaaf790a7c3d7d9020d9f41606.png",
  ben: "https://i.gachabase.net/V9Zel4wrVa9fKzk4V7-96a-qOf0ynGk7mvkreWPkJ2c/q:50/f:webp/plain/zzz/assets/a23a60e037ff82923c7741098e01da1b.png",
  billy: "https://i.gachabase.net/TUXaEMm9d7s5FfgziyN6ToRTVaVI9pg2YmG9OY5oZ8U/q:50/f:webp/plain/zzz/assets/fb6b547120bba62f4767d2dc5c694eae.png",
  billy_starlight: "https://i.gachabase.net/jth79Fitbamyy-AehqnC_SL0w9RtbFR8H1O9En7F7Bw/q:50/f:webp/plain/zzz/assets/42114d964bff0b5dcea4ff6f71594b85.png",
  burnice: "https://i.gachabase.net/Yy-Qres9LxEKTTJG5vMvbv0bnBZHsFUPdVoBM48cIc4/q:50/f:webp/plain/zzz/assets/32951530ae9818b0b31c3261820c5419.png",
  caesar: "https://i.gachabase.net/9P--8ENy--m1Ph_RJ37sdw1eUtdeeIxvuxxtv8pk44A/q:50/f:webp/plain/zzz/assets/0586bd6fbddf7887b57a2a9226f14149.png",
  cissia: "https://i.gachabase.net/nqbSdCM887FxoHqELBO8L8gjpiEvD9zDV64vyAdLnjU/q:50/f:webp/plain/zzz/assets/0804993e19ea636bdcfbfb779a0c32f3.png",
  claret: "https://i.gachabase.net/Bd91jfgZYAaVra0xkd3Hl3xAc7qR6qOjiL9KSF3oel0/q:50/f:webp/plain/zzz/assets/88b4f7d2baf88a63d792ba6d78e13fe8.png",
  corin: "https://i.gachabase.net/OD7LV6Fef-BL_7VPPJ1lKvC4GJaPAr34sExkhtaTIhg/q:50/f:webp/plain/zzz/assets/4ea7a26c25b33ac7b6f1241367f839d7.png",
  dialyn: "https://i.gachabase.net/Eg7PbgpfnGWXdlOthq6G9Kkq2SOy7rpHNqRvasLHp6A/q:50/f:webp/plain/zzz/assets/0343c4645bf6564394a5f8e263bfca1c.png",
  ellen: "https://i.gachabase.net/z2er5IJOgHVOm43NJH4PZYZ-Zm6NpbZT-vUw809B2k0/q:50/f:webp/plain/zzz/assets/cfb6bc2550d1ae9676166b3ad40bb631.png",
  evelyn: "https://i.gachabase.net/sVeh8XHO9xo4mgSQlSCSpEAPO1o8MJv7qLT9FfKiwW8/q:50/f:webp/plain/zzz/assets/1ff4b563898be891e3b7a3902618853d.png",
  grace: "https://i.gachabase.net/oDVPDNKzlZa_W6rsYojkRCeAbEXNb9Hjg2F4syj0PKI/q:50/f:webp/plain/zzz/assets/34551b5833d6e4bbb42d39eeea0d4078.png",
  harumasa: "https://i.gachabase.net/zcHfjp63-hf37xmX4ZLUknJbr5iSlD-60olZwVvmi3k/q:50/f:webp/plain/zzz/assets/047944013ad775f2f13eb367e4ba4f2c.png",
  hugo: "https://i.gachabase.net/KZhIz6_lp2qROzXXI4tM16F8_0XQS2UZM8SZ1yvPqtU/q:50/f:webp/plain/zzz/assets/3ecb79f698995c3ece15fe8d1675d6c0.png",
  jane_doe: "https://i.gachabase.net/HT0oYoP4CESqNozg_4E2bWLEbwYe2rtb0Nr8X6oeqvQ/q:50/f:webp/plain/zzz/assets/30bee96e60f0f67d7002a3aba598ae44.png",
  ju_fufu: "https://i.gachabase.net/U2Sg6BM_ebEXQqP98ihbfbLCSRXrBAygsNKvZAuWxac/q:50/f:webp/plain/zzz/assets/eaffd2b3bc19122ccdf10c4bf516a288.png",
  koleda: "https://i.gachabase.net/rQvwRp2j6ElQkXOkdBoWywGTO4I583vJFXTBklnlM7c/q:50/f:webp/plain/zzz/assets/9f0b4ef5db83ca9fb4284d3c683e69c6.png",
  kafka: "https://i.gachabase.net/Uk8uaC95xgJVLvJggdK-c65i50z9sUydML2IvghSyP4/q:50/f:webp/plain/zzz/assets/49ae4324e2739b53b1fbed2c062bf21d.png",
  lighter: "https://i.gachabase.net/I5R-rKDj7mCZNCyLxonbXav7em8TdU4eBA9tecPi6Uc/q:50/f:webp/plain/zzz/assets/f613e88b2dddadf102343af72bacdaa9.png",
  lucia: "https://i.gachabase.net/pnMd6FdGV8_vXCv2HrDoHbJiOkSd2n63ot8KRl2-Xi8/q:50/f:webp/plain/zzz/assets/fbd2b2dc05ad95d20f2721beea8e56a8.png",
  lucy: "https://i.gachabase.net/4eGoLdKKaV-X-5Lq1R-xlkw2aIxIEvHMLaso3AMJA98/q:50/f:webp/plain/zzz/assets/57f3ff545ee0b1809fb8898a61f38a33.png",
  lycaon: "https://i.gachabase.net/-aiBC_baGQjm0hjh80MnPdwbpdh0UcpZKC7T6fhzxV0/q:50/f:webp/plain/zzz/assets/e88c0535734d31e0548f04280cf27378.png",
  manato: "https://i.gachabase.net/YYjRbkW4CNBEznNWaQN5-RUACMUZKpCqvJRmzqUuBBE/q:50/f:webp/plain/zzz/assets/64c690c95deaf0b2ae87c41991e5a5ec.png",
  miyabi: "https://i.gachabase.net/84uMZmLPhGqLwSQzCX-3LB-2w5AJLI4eusoClNb4liA/q:50/f:webp/plain/zzz/assets/efb976ba5c7bbc8cafef8188f0fc71d7.png",
  nangong_yu: "https://i.gachabase.net/mot6DQinjogCPNOoVQ70XytHm_6fURFZAjYaU97NSoE/q:50/f:webp/plain/zzz/assets/596023bce0874c4b19d151b45866f3a7.png",
  nekomata: "https://i.gachabase.net/cksCoaalFoihp6Z2vOTVkEiUOXb7yjpfB6YyNW2pX6I/q:50/f:webp/plain/zzz/assets/d90a2e97c1d53f49ba2aa78958cb6bc5.png",
  nicole: "https://i.gachabase.net/ovM4VCTFKeIVrGPJheczHmg65yMf7vRnomTrObhzbgU/q:50/f:webp/plain/zzz/assets/12ed5e9e25b596513a34b747e50a7280.png",
  norma: "https://i.gachabase.net/ZCzHYreyZcNjBTh-HiFeXL7mazPZS4lVSvWEcZkklxc/q:50/f:webp/plain/zzz/assets/136be6592f54d191d26e33e3d8cd955c.png",
  orphie_magus: "https://i.gachabase.net/N5JiSCixaGOw_s1Qmp6I75NNIK7iqCs-j4ppI6zpZ-o/q:50/f:webp/plain/zzz/assets/e1ae015914c6c5f8839b9774bab42fd7.png",
  pan_yinhu: "https://i.gachabase.net/8xWVRQmNMERawYFF0grDDHhPyN0_vhQq_UU_sNzeeLQ/q:50/f:webp/plain/zzz/assets/0287a5b8495d281dc40a41c27317747d.png",
  phoenix: "https://i.gachabase.net/Q8yI3fRjH78_90yEL5qQWt6w-Lx77il4hkYtKgxrTtM/q:50/f:webp/plain/zzz/assets/9cded7076c7833d6214c43659d075633.png",
  piper: "https://i.gachabase.net/BI-kpZQYfQudrBVu8NU8gOmmYQqzu3lL7s1AVRPXAVA/q:50/f:webp/plain/zzz/assets/3fa244e72dfa1673b5aaf158061c7819.png",
  promeia: "https://i.gachabase.net/t0uhfVBvItk8eZW0u11hL8AuOmPwmy8pOeqhbKn4ycc/q:50/f:webp/plain/zzz/assets/ad8691dcf5a089401d6a0a30925162b4.png",
  pulchra: "https://i.gachabase.net/B9WC1kSEFllqCH0EC0e9xj3SsE02CB2TzWZ3RJ04JR0/q:50/f:webp/plain/zzz/assets/55df0b32ee4ba72d3121ae2c673cdac0.png",
  pyrois: "https://i.gachabase.net/Gy_iIMRiGELzURErIzNxmp79h5T0-rRyeITHuDzG3GA/q:50/f:webp/plain/zzz/assets/ca36ef74d0203412de654820c7015e2d.png",
  qingyi: "https://i.gachabase.net/mses99lnbMUacDqpur-IBl8j7TWJiT5bBVRA7Yd7Sks/q:50/f:webp/plain/zzz/assets/a1979673f097e96eec0b2f20eb513ef6.png",
  remielle: "https://i.gachabase.net/HDpsgwMQAABcbnwdg-hno-gjQ_ExE08ud1ngMMNOAy8/q:50/f:webp/plain/zzz/assets/3133a8a3d5acc5b3c48d95b915c0001a.png",
  rina: "https://i.gachabase.net/Z_0BPPOC5MxvcyiogXatpCYqOMc4jknjbBs-H2d1m4g/q:50/f:webp/plain/zzz/assets/9da302acd93c121cccd36bc60aff4cf2.png",
  robin: "https://i.gachabase.net/Kqtwopikv_PF_ha9aITgx5K2mNhneMBRCU6wACKu6mA/q:50/f:webp/plain/zzz/assets/0cbeab1bc0949f02bcbeac87635c4fca.png",
  roxy: "https://i.gachabase.net/DijdTpaLWeJmg39VwoMIkRzIVyKh8cy96PpISuBx68c/q:50/f:webp/plain/zzz/assets/386b80141590c07add669b27246d96df.png",
  seed: "https://i.gachabase.net/NmEhmziRhGybw1gaP4e94wljM9gMTyjBDzpUHkWelmc/q:50/f:webp/plain/zzz/assets/cf6a2c52411f787c1aaedef0ea714029.png",
  seth: "https://i.gachabase.net/c-l6-2uBfeE6limWq7DviLjKHcSyFsvl1m8H4AZiUqk/q:50/f:webp/plain/zzz/assets/e8666c77f4165d7e30870a9c4579ab8f.png",
  severian: "https://i.gachabase.net/rfibKKH-wVXDjYEZRPR4bbQU1sfenB9nzp-aEXAPR1o/q:50/f:webp/plain/zzz/assets/cd03523923aae9b7a11236f6c3232979.png",
  sigrid: "https://i.gachabase.net/1ZQko9XffUov9fmq53qNaBXpBRqI-GVzU9o3c3RICnc/q:50/f:webp/plain/zzz/assets/b7bded3b9323dd19c7851248407bb1bf.png",
  soldier_11: "https://i.gachabase.net/bIfDqrH1MzcMb_-uo9HY-9XjBl0dxBWa5BVEZ2S5VGA/q:50/f:webp/plain/zzz/assets/27161da7f41384e40069477da896bbec.png",
  soukaku: "https://i.gachabase.net/KpRQ5GSNXh2TktMHPy-sukWiP2A4DP17LI0CJN7NxxA/q:50/f:webp/plain/zzz/assets/a4c42f6261a3ca6fbb231fbaf81213ca.png",
  sunbringer: "https://i.gachabase.net/0zgIg-I_MQppkeCMaQO3OuJOSn_lB8Ax7EGrIoiAgs8/q:50/f:webp/plain/zzz/assets/6b0c232fce010491568399344ca5804b.png",
  sunna: "https://i.gachabase.net/ooILAaJDQfZG5xnwBqwbZ3b-2LkMljqdxa5G7Qg-QFI/q:50/f:webp/plain/zzz/assets/4b4e0e6888e17718b14d7070d6624e58.png",
  trigger: "https://i.gachabase.net/3DKa3mJdWQ2VSLRRL2zwqJAmLmYKPbTeLw78m_sltUw/q:50/f:webp/plain/zzz/assets/0f407c34390c90ec495e3b37ab73039a.png",
  velina: "https://i.gachabase.net/svfSjt71bKwgDqhooAdBhVvhC_8jRS8JXGAwpbHHC58/q:50/f:webp/plain/zzz/assets/88f8cc259b213fa688827936db7983a7.png",
  vivian: "https://i.gachabase.net/9QjxfECf_WLVRVGu2Unc9Rp28SGBCENKnhX7RngXbls/q:50/f:webp/plain/zzz/assets/042a2e96a24ba114d5a52abccc6ff708.png",
  yanagi: "https://i.gachabase.net/JN7SInIG2CftFVVDS80zQLa1j4cbJZ6NKQ1o-nX7kxw/q:50/f:webp/plain/zzz/assets/fbdf4bb5120ddd6d3529f7335239b68e.png",
  ye_shunguang: "https://i.gachabase.net/qOP4FbKWGmHKisIcsyNrV_ad5Tsgb-1YY3LQMEymGBA/q:50/f:webp/plain/zzz/assets/616c0377d0a2b4e78f66bd46839fe1a8.png",
  yidhari: "https://i.gachabase.net/qSnE-JaHXzZSjKASMkK975RYF5Bf-an1bBDFqyUEIio/q:50/f:webp/plain/zzz/assets/f0bce0b50ac08705a1e13c8d42da8fdc.png",
  yixuan: "https://i.gachabase.net/xWHq3TyMM3MfW3RFBN5wFM1SxaCvXL4UNbBQkjWw76k/q:50/f:webp/plain/zzz/assets/36a78e2f51878ad77b54ca973b5a7a18.png",
  yuzuha: "https://i.gachabase.net/Z3EsVImef0z9d-27vHb7fxYXIprI8YHnR-5_KKm4vMs/q:50/f:webp/plain/zzz/assets/975e4ba2e4161a6e6f841b8679cb838f.png",
  zhao: "https://i.gachabase.net/ni0iWLFUBF06XUX6BjEj3U7sGyoXikiNJDaLvfrGf3A/q:50/f:webp/plain/zzz/assets/e9aa026226f0231bad4f50777287e78c.png",
  zhu_yuan: "https://i.gachabase.net/HEwFkNYywaQzlSXJyedHlAQSMcFFGG2785NQM8GKjbI/q:50/f:webp/plain/zzz/assets/9b50c3cc0f91f0d08740d78849628234.png",
};

function toBaseStats(values?: Level60Stats): Agent["baseStats"] {
  if (!values) return { ...blankStats };

  const [
    hp,
    atk,
    def,
    impact,
    critRate,
    critDamage,
    anomalyProficiency,
    anomalyMastery,
  ] = values;

  return {
    hp,
    atk,
    def,
    impact,
    critRate,
    critDamage,
    anomalyProficiency,
    anomalyMastery,
  };
}

export const officialAgents: Agent[] = roster.map((row) => ({
  ...row,
  rank: aRankAgentIds.has(row.id) ? "A" : "S",
  group: damageSpecialties.has(row.specialty) ? "DPS" : "Support",
  baseStats: toBaseStats(level60Stats[row.id]),
  specialtyStats: level60SpecialtyStats[row.id],
  portrait: portraitUrls[row.id] ?? "",
  corePassive: agentKits[row.id]?.core ?? "Not entered yet",
  mindscapes: [...mindscapes],
  mindscapeEffects: agentKits[row.id]?.mindscapeEffects,
}));

// Kept for compatibility with app/page.tsx.
// The actual custom agents added through the UI remain separate in React state.
export const agents: Agent[] = officialAgents;

export function createCustomAgent(
  name: string,
  specialty: AgentClass,
  hasAftershock = false,
  portrait = "",
  rank: "S" | "A" = "S"
): Agent {
  const group = damageSpecialties.has(specialty) ? "DPS" : "Support";

  return {
    id: `custom-${Date.now()}`,
    name,
    rank,
    element: "Unknown",
    specialty,
    group,
    faction: "Custom",
    baseStats: { ...blankStats },
    portrait,
    corePassive: "Not entered yet",
    mindscapes: [...mindscapes],
    isCustom: true,
    hasAftershock,
  };
}