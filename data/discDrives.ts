export type DiscDriveSet = {
  id: string;
  name: string;
  category: string;
  twoPieceBonus: string;
  fourPieceBonus: string;
  imageUrl: string;
  sourceUrl: string;
  twoPieceEffect?: string;
  fourPieceEffect?: string;
  twoPieceBuffs?: Array<{ stat: string; value: string }>;
  fourPieceBuffs?: Array<{ stat: string; value: string }>;
};

const imagePaths = [
  "MvNL531Jv-6b1ZZe2Lf_8O68_xUO4pLGZZUfLAX95Yo/3f709574db3c036a0bd2ffb745aefe4b.png",
  "Kr_R2ClC2s24rt7XTYS48Xq1r3_6kjxfzuWJondKEis/f07096351950a4917e10b042a41c1063.png",
  "f_-VscGvLEJXN2-lVapxiXJnrgP1oT2hIYw3qFBT2ro/7d266d90348c2cadcd3c9d999d730d33.png",
  "71fvYj4alE_ULIM7b_6AC0i0rDf-f6JlpzT5cfOz9wE/fe3975119562ae2884d49be791f7b580.png",
  "_VFs1fbNYZGAPAAeOxI7Za_UAuwtLFO60JOYyxmWWVg/0f561afaac8c0eaae76c1602c6fe8500.png",
  "dIzKG-N4g77rTLG7FEj8uBNkq5p8zNcUBn2oHlZDDtM/6293540a55c4caddceb82ebe1d72bf94.png",
  "xNr0UEmLWRHhiyC86KfyRSAhVq8A0drKzgjk3qcvJc4/63bafb3e7d732dbd9da955dc2df0e8a6.png",
  "ls4kGRM380L7pNigAn24sZ7feAFPHb_jg4PdtDxQwhA/5d27190b80c4274367bb0dbb7be688da.png",
  "fnmqFg3Bvm6XsIbAlnrCsrBKb7m-Vk2Er38ibh35g3U/31ab8c3f4f7f42940dd0f89cc433cbeb.png",
  "-ck6MqR4I-FBkuW75fjUgU43OCvHf_AZnLTyDC-wKH0/392bf32f80810cd33cf28c3739c8b703.png",
  "853rtEN18vWa0ElDBzbGD1dGHTirv7z2-Kvo5D4mxNc/6c67770e629be75c999db217c577e2a4.png",
  "4l7fMkxmtCW-qOeAYuY-garBmMYR2a6P-9wikON4I4U/edd7fdd3bb722c8b1bce134192881b5c.png",
  "VpJ0WmAk78tMmR9_L8-vSaiVZOPGivl8_UlPkamYnkw/ac2c375bbb43c8951980c69287f60263.png",
  "h9oqBO3tpA_bd5wZuwAAPQTAYxGKqb5j3WXzJy8jrS4/237bfb1af944d05ed1e34dd50ebe2762.png",
  "HJ2EPiRQPtqqf_0k_VGKEnUv26nBngoHSBWus33RAEo/a3d583f3661cbccf203cff4a0364a4c0.png",
  "cd4-YOJohm26uPM_jUCYk6wX16yqrPaa31NKAh1qFAg/9ebf5073e1bf64046303012b25b0898d.png",
  "I3wZXCowkA_SEzZXnguZd8PTfodfDmDdoC5KT4BY26M/e1fffe5d32a52b8241db626b511e88ab.png",
  "pcoRm2rXG-BVkz4QvYRtTt4eFhKBkKr3QRvsuP0AbR4/c1beab9ab989f0c398c386082171e370.png",
  "wWy8sxpV6R95Ci0IONSbFadUHRE4R7S1q3x374EbVIY/3cb28d0850bbcbc620095db89f5d1815.png",
  "lXo3FLLo8dpdOErGTQGJS6bw-iEEz7yZbc0Gs7pCjyM/db6275f7ef6b8844eb54a22c858e0efa.png",
  "YVqzZqo9XJtzffETFAYdgcP26smlC_ccWFe0gqHVCpk/065ea507034c12a8dc2860d2b7b3c2c5.png",
  "o-9dnzeEdok2wvTeCYNS1MZLiTrgACJ9oqdASKiBLPw/9cdbb5e66404176dd133642fcfcb7303.png",
  "CU7uy_SnYkorCVbBbiNZsU3re3VYHNqaYVt1j5-25zo/7bd84976e4eba0a244429fc613a4c87a.png",
  "Lb87M6mXqJ6hREr9hc6F38FhSMqsJ2CBTXaX02WKNvU/7464db0eb079747509958f0e149de406.png",
  "HBMZM0s3I7NVSoMwCdjeWADJhqu4-1rE1DQOoAbznl8/851469d20554fa94a90e30eb1c6a9d87.png",
  "X9EliQ4Fxp5XDDu-PkawG7pN5aoo2bCLygQoFZ7SuSA/e29b17b92c64ea5055a77466acdfbd8e.png",
  "-W6k24x0UzHReILJmpzRjZdfQE7XB5jQDoyyEEqiaIc/56ed818b95de66766a111d5ef567dfea.png",
  "csDCLfGma1v1sPfJ-99TdIPkeT5nQiW6mXMapCD7ECQ/c61001d81603a678c4dcaa008abccf88.png",
  "vNAy0tjEkBHoqLUQUSHgAAJqVr_cckvvKJeXvQ54XV0/c3f18eec822ca4eadeb3099b75d52875.png",
  "DI1jepdFWf-g-i0EJtG0gSdcj_rVix_V0KCQf0p2RUU/7c3d0a819705573a55691b3c55f6c0be.png",
  "N0o6Nl_kct8u5mAi2H5XsvefLyUsSEA_7_AeRAwiVCA/45e0d33bd61bd75a5cee9b1cb52e47a8.png",
  "d5dFVVUPb9JlhWVF_Q-I7WUZ2NR2iqL573J_zXsZJ1s/eb4d5c3941e30b708d49761bf4514f23.png",
];

const rows = `
34400|Bloodwing Nocturne|Energy Regen|Energy Regen +20%|CRIT DMG +30% and Daze +5%. If the equipper is a Stun character, using an EX Special Attack or Chain Attack with CRIT Rate at least 50% increases all squad members' Sharp DMG by 8% for 25s.
34300|Monument of the Star|DEF|DEF +16%|CRIT Rate +12%. When the equipper deals Fire Sharp DMG, they ignore 20% of the enemy's DEF.
34200|Thorned Rose|DEF|DEF +16%|DMG +15%. When initial DEF is at least 1,000/1,800, CRIT Rate increases by 8/16%.
34100|Feathered Fate|Anomaly Proficiency|Anomaly Proficiency +30|On entering or switching in, Anomaly Proficiency +50. Lumiflux characters also gain Attribute Anomaly DMG +15% for 15s; this buff persists off-field.
34000|The Sky Ablaze|Ether DMG|Ether DMG +10%|Ether Agents gain CRIT DMG +30%. Using an EX Special Attack or Ultimate increases ATK by 10% for 30s.
33900|Wuthering Salon|Wind DMG|Wind DMG +10%|Using an EX Special Attack grants Anomaly Proficiency +25, stacking twice for 40s. Triggering Windswept increases DMG by 18% for 40s.
33800|Notes From the Chained|Ice DMG|Ice DMG +10%|Triggering Abloom grants Anomaly Proficiency +48 for 30s. Triggering Freeze increases All-Attribute Anomaly DMG and Disorder DMG by 16% for 30s.
33700|Bunny in Wonderland|HP|HP +10%|For Defense characters: using an EX Special Attack or any squad Defensive/Evasive Assist increases squad DMG by 6%, stacking 3 times for 25s.
33600|Shining Aria|Ether DMG|Ether DMG +10%|Basic Attack hits grant Anomaly Proficiency +36 for 8s. When any enemy is Stunned, equipper DMG +25% for 18s.
33500|White Water Ballad|Physical DMG|Physical DMG +10%|Within an Ether Veil, CRIT Rate +10%. For Attack characters, activating/extending the Veil additionally grants CRIT Rate +10% and ATK +10% for 30s.
33400|Moonlight Lullaby|Energy Regen|Energy Regen +20%|Support characters using EX Special Attack or Ultimate increase all squad DMG by 18% for 25s.
33300|Dawn's Bloom|Basic Attack DMG|Basic Attack DMG +15%|Basic Attack DMG +20%. Attack characters using EX Special Attack or Ultimate further increase Basic Attack DMG by 20% for 25s.
33200|King of the Summit|Daze|Daze +6%|Stun characters using EX Special Attack or Chain Attack increase squad CRIT DMG by 15%; if CRIT Rate is at least 50%, gain another 15% for 15s.
33100|Yunkui Tales|HP|HP +10%|Using EX Special Attack, Chain Attack, or Ultimate grants CRIT Rate +4%, stacking 3 times for 15s. At 3 stacks, Sheer DMG +10%.
33000|Phaethon's Melody|Anomaly Mastery|Anomaly Mastery +8%|Any squad EX Special Attack grants equipper Anomaly Proficiency +45 for 8s. If another character triggers it, equipper Ether DMG +25%.
32900|Shadow Harmony|Aftershock / Dash Attack DMG|Aftershock and Dash Attack DMG +15%|Matching-attribute Aftershock or Dash Attack hits grant ATK +4% and CRIT Rate +4% per stack, up to 3 for 15s.
32800|Astral Voice|ATK|ATK +10%|A squad Quick Assist grants Astral stacks (up to 3 for 15s); each stack increases the entering character's DMG by 8%.
32700|Branch & Blade Song|CRIT DMG|CRIT DMG +16%|With Anomaly Mastery at least 115, CRIT DMG +30%. Squad Freeze/Shatter increases equipper CRIT Rate by 12% for 15s.
31800|Chaos Jazz|Anomaly Proficiency|Anomaly Proficiency +30|Fire and Electric DMG +15%. While off-field, EX Special Attack and Assist Attack DMG +20%; this persists 5s after switching on-field, triggering at most every 7.5s.
31900|Proto Punk|Shield Effect|Shield effect +15%|Any squad Defensive or Evasive Assist increases squad DMG by 15% for 10s.
31300|Freedom Blues|Anomaly Proficiency|Anomaly Proficiency +30|EX Special Attack hits reduce target's Anomaly Buildup RES to equipper's attribute by 20% for 8s; same-attribute effects do not stack.
32500|Polar Metal|Ice DMG|Ice DMG +10%|Basic Attack and Dash Attack DMG +20%; squad Freeze or Shatter adds another 20% for 12s.
31100|Puffer Electro|PEN Ratio|PEN Ratio +8%|Ultimate DMG +20%. Launching an Ultimate increases equipper ATK by 15% for 12s.
32200|Inferno Metal|Fire DMG|Fire DMG +10%|Hitting a Burning enemy increases equipper CRIT Rate by 28% for 8s.
31000|Woodpecker Electro|CRIT Rate|CRIT Rate +8%|Critical hits with Basic Attack, Dodge Counter, or EX Special Attack increase equipper ATK by 9% for 6s; each skill tracks its own duration.
31500|Soul Rock|DEF|DEF +16%|After receiving an attack and losing HP, equipper takes 40% less DMG for 2.5s. Triggers once every 15s.
31200|Shockstar Disco|Impact|Impact +6%|Basic Attacks, Dash Attacks, and Dodge Counters inflict 20% more Daze to the main target.
32400|Thunder Metal|Electric DMG|Electric DMG +10%|While an enemy is Shocked, equipper ATK +28%.
31400|Hormone Punk|ATK|ATK +10%|Upon becoming active in combat, equipper ATK +25% for 10s. Triggers once every 20s.
32600|Fanged Metal|Physical DMG|Physical DMG +10%|When any squad member inflicts Assault, equipper deals 35% additional DMG to the target for 12s.
31600|Swing Jazz|Energy Regen|Energy Regen +20%|Launching a Chain Attack or Ultimate increases all squad members' DMG by 15% for 12s.
32300|Chaotic Metal|Ether DMG|Ether DMG +10%|CRIT DMG +20%. When a squad member triggers Corruption DMG, gain another 5.5% CRIT DMG per stack, up to 6 stacks for 8s.
`.trim().split("\n");

export const discDrives: DiscDriveSet[] = rows.map((line, index) => {
  const [id, name, category, twoPieceBonus, fourPieceBonus] = line.split("|");
  const slug = name.toLowerCase().replaceAll("'", "").replaceAll("&", "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return {
    id,
    name,
    category,
    twoPieceBonus,
    fourPieceBonus,
    imageUrl: `https://i.gachabase.net/${imagePaths[index].split("/")[0]}/q:50/f:webp/plain/zzz/assets/${imagePaths[index].split("/")[1]}`,
    sourceUrl: `https://zzz.gachabase.net/drive-discs/${id}/${slug}/release/3.4.0?lang=en`,
  };
});
