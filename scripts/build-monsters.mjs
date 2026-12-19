// Builds data/monsters.ts (every monster as an Enemies-page preset) from zzz.nanoka.cc data.
// Run once on your computer whenever you want to refresh the list (Node 18+, no installs needed):
//
//   node scripts/build-monsters.mjs --list "<URL of the monster list JSON>" --detail "<URL of one monster's JSON, with its ID replaced by {id}>"
//
// Optional: --level 70 (default; stats stop growing at 70)   --out data/monsters.ts
//           --images public/monsters (where monster pictures are saved; default)   --no-images (skip pictures)
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const ELEMENTS = [["Physical", "physical"], ["Fire", "fire"], ["Ice", "ice"], ["Electric", "electric"], ["Ether", "ether"], ["Wind", "wind"]];
const SKIP_IDS = new Set(["30007"]); // Dead End Butcher is already built into the site (with its stun duration)

// Which entries of the list are real combat monsters (not placeholders, random cards or Bangboo Exam enemies).
export function wanted(id, entry) {
  const en = entry?.en ?? "";
  if (!(Number(id) < 930000) || SKIP_IDS.has(String(id))) return false;
  return Boolean(en) && !/^(OfficialName_|BriefName_|Random Enemy Card)/.test(en) && en !== "Unknown Unit";
}

// The card rank shown on nanoka.cc: rarity 4 = S, 3 = A, 2 = B (rarity 1 has no rank letter).
export function rankOf(detail) {
  return { 4: "S", 3: "A", 2: "B" }[Number(detail?.rarity)];
}

// One monster's JSON -> one Enemies-page preset (the monster's first phase, scaled to the given level).
export function convert(detail, level = 70) {
  const entries = Object.values(detail?.monster_info ?? {});
  const info = entries[0];
  if (!info?.stats) return null;
  const stats = info.stats;
  const scaled = (name) => {
    const base = stats[name];
    if (typeof base !== "number") return undefined;
    const curve = info.curves?.[name];
    if (!curve?.curve?.length || !curve.ratio) return base;
    return (base * curve.curve[Math.min(level - 1, curve.curve.length - 1)]) / curve.ratio;
  };
  const perElement = (suffix) => Object.fromEntries(ELEMENTS.map(([label, key]) => [label, Number(stats[`${key}${suffix}`] ?? 0) / 100 || 0]));
  const maxAnomalyBuildup = Object.fromEntries(ELEMENTS.flatMap(([label, key]) => {
    const value = detail.element_abnormal?.[String(stats[`${key}_buildup_curve`])];
    return typeof value === "number" ? [[label, value]] : [];
  }));
  const stunnable = stats.is_stun === true;
  const defense = scaled("defence");
  return {
    id: `builtin-monster-${detail.id}`,
    rank: rankOf(detail),
    name: detail.name,
    level,
    defense: defense === undefined ? 0 : Math.round(defense * 10) / 10,
    resistances: perElement("_damage_res"),
    notes: `ID ${detail.id}. Stats at Lv. ${level}.${entries.length > 1 ? " First phase." : ""}`,
    faction: detail.group_desc || undefined,
    hp: scaled("hp") === undefined ? undefined : Math.floor(scaled("hp")),
    atk: scaled("attack") === undefined ? undefined : Math.floor(scaled("attack")),
    impact: stunnable && scaled("stun") !== undefined ? Math.floor(scaled("stun")) : undefined,
    stunMultiplier: stunnable && typeof stats.stun_damage_taken_ratio === "number" ? 100 + stats.stun_damage_taken_ratio / 100 : undefined,
    weaknesses: ELEMENTS.filter(([, key]) => info.element?.[key] === 1).map(([label]) => label),
    anomalyResistances: perElement("_buildup_res"),
    dazeResistances: perElement("_stun_res"),
    maxAnomalyBuildup: Object.keys(maxAnomalyBuildup).length ? maxAnomalyBuildup : undefined,
  };
}

// The picture file name for a monster: boss cards first (image_path), then the small icon.
export function imageNames(detail) {
  const names = [];
  const base = (path) => String(path ?? "").split("/").pop().replace(/\.png$/i, ".webp");
  if (detail?.image_path) names.push(base(detail.image_path));
  const icon = Object.values(detail?.monster_info ?? {})[0]?.icon;
  if (icon) names.push(base(icon));
  return names.filter((name) => /\.webp$/i.test(name));
}

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : undefined; };
async function getJson(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
}

// Saves one picture (once) into the images folder. Returns the file name, or undefined if it isn't available.
const savedImages = new Map();
async function saveImage(name, imageBase, dir) {
  if (savedImages.has(name)) return savedImages.get(name);
  const job = (async () => {
    try {
      const response = await fetch(imageBase + name);
      if (!response.ok) return undefined;
      await writeFile(`${dir}/${name}`, Buffer.from(await response.arrayBuffer()));
      return name;
    } catch { return undefined; }
  })();
  savedImages.set(name, job);
  return job;
}

async function main() {
  const listUrl = arg("list");
  const detailUrl = arg("detail");
  const level = Number(arg("level")) || 70;
  const out = arg("out") ?? "data/monsters.ts";
  const withImages = !process.argv.includes("--no-images");
  const imageDir = arg("images") ?? "public/monsters";
  const imageBase = arg("img-base") ?? `${new URL(listUrl).origin}/assets/zzz/`;
  if (withImages) await mkdir(imageDir, { recursive: true });
  if (!listUrl || !detailUrl?.includes("{id}")) {
    console.error('Usage: node scripts/build-monsters.mjs --list "<list JSON URL>" --detail "<one monster JSON URL with its ID replaced by {id}>"');
    process.exit(1);
  }
  const list = await getJson(listUrl);
  const ids = Object.entries(list).filter(([id, entry]) => wanted(id, entry)).map(([id]) => id).sort((a, b) => Number(a) - Number(b));
  console.log(`${ids.length} monsters to download (level ${level})…`);

  const presets = [];
  const failed = [];
  const noImage = [];
  let next = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      try {
        const detail = await getJson(detailUrl.replace("{id}", id));
        const preset = convert(detail, level);
        if (!preset) { failed.push(`${id} (no stats)`); continue; }
        if (withImages) {
          for (const name of imageNames(detail)) {
            const saved = await saveImage(name, imageBase, imageDir);
            if (saved) { preset.image = `/monsters/${saved}`; break; }
          }
          if (!preset.image) noImage.push(preset.name);
        }
        presets.push(preset);
      } catch (error) { failed.push(`${id} (${error.message})`); }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker)); // a few at a time, to be gentle on their server
  if (withImages) {
    for (const id of SKIP_IDS) {
      try {
        for (const name of imageNames(await getJson(detailUrl.replace("{id}", id)))) { if (await saveImage(name, imageBase, imageDir)) { console.log(`Built-in monster ${id}: saved /monsters/${name}`); break; } }
      } catch (error) { console.log(`Built-in monster ${id}: no picture (${error.message})`); }
    }
  }
  presets.sort((a, b) => Number(a.id.split("-").pop()) - Number(b.id.split("-").pop()));

  const lines = presets.map((preset) => `  ${JSON.stringify(preset)},`).join("\n");
  await writeFile(out, `// Generated by scripts/build-monsters.mjs from zzz.nanoka.cc data (stats at Lv. ${level}). Re-run the script to refresh; don't edit by hand.
export type MonsterPreset = { id: string; name: string; level: number; defense: number; resistances: Record<string, number>; notes: string; faction?: string; hp?: number; atk?: number; impact?: number; stunMultiplier?: number; weaknesses?: string[]; anomalyResistances?: Record<string, number>; dazeResistances?: Record<string, number>; maxAnomalyBuildup?: Record<string, number>; rank?: string; image?: string };

export const monsterPresets: MonsterPreset[] = [
${lines}
];
`);
  console.log(`Wrote ${presets.length} monsters to ${out}.`);
  const byRank = (rank) => presets.filter((preset) => preset.rank === rank).map((preset) => preset.name);
  for (const rank of ["S", "A", "B"]) console.log(`Rank ${rank} (${byRank(rank).length}): ${byRank(rank).join(", ")}`);
  if (withImages) console.log(`Pictures saved to ${imageDir}; ${presets.length - noImage.length} monsters have one${noImage.length ? `, ${noImage.length} without` : ""}.`);
  if (failed.length) console.log(`Skipped ${failed.length}: ${failed.join(", ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
