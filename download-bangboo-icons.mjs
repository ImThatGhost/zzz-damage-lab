// Run from your project root:  node download-bangboo-icons.mjs
// Asks the fandom wiki API which Bangboo icon files exist, then saves them to public/bangboo/<slug>.png
import { mkdir, writeFile } from "node:fs/promises";

const API = "https://zenless-zone-zero.fandom.com/api.php";
const headers = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
  "Accept": "application/json,image/*,*/*",
};
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const wanted = ["Agent Gulliver", "Amillion", "Ariel", "Bangvolver", "Belion", "Biggest Fan", "Birkblick", "Butler", "Mercury", "Miss Esme", "Officer Cui", "Plugboo", "Red Moccus", "Resonaboo", "Robin", "Rocketboo", "Safety", "Sharkboo", "Snap", "Sprout", "Ultra Jake", "Sleepwalkerboo", "Avocaboo", "Baddieboo", "Bagboo", "Bild N. Boolok", "Boollseye", "Booltergeist", "Booressure", "Brawlerboo", "Cryboo", "Devilboo", "Electroboo", "Excaliboo", "Exploreboo", "Knightboo", "Luckyboo", "Magnetiboo", "Overtimeboo", "Paperboo", "Penguinboo", "Pom-Pom", "Sumoboo"];

await mkdir("public/bangboo", { recursive: true });

// 1. list every file on the wiki whose name starts with "Bangboo"
const params = new URLSearchParams({ action: "query", list: "allimages", aiprefix: "Bangboo", ailimit: "500", format: "json" });
let files = [];
try {
  const res = await fetch(`${API}?${params}`, { headers });
  console.log("API status:", res.status);
  const text = await res.text();
  if (!res.ok) { console.log("API error body:", text.slice(0, 300)); process.exit(1); }
  files = JSON.parse(text).query.allimages;
} catch (error) {
  console.log("Could not reach the wiki API:", error.cause?.code ?? error.message);
  console.log("Check your internet connection / VPN / firewall, then run again.");
  process.exit(1);
}
console.log(`Wiki lists ${files.length} files starting with "Bangboo".`);

// 2. match each Bangboo to a file and download it
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
const save = async (name, url, label) => {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  await writeFile(`public/bangboo/${slug(name)}.png`, Buffer.from(await res.arrayBuffer()));
  console.log("saved  ", name, "<-", label);
};
// fallback: search every file on the wiki (any naming) for this Bangboo
const searchWiki = async (name) => {
  const q = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${name} icon`, gsrnamespace: "6", gsrlimit: "15", prop: "imageinfo", iiprop: "url", format: "json" });
  const res = await fetch(`${API}?${q}`, { headers });
  const pages = Object.values((await res.json()).query?.pages ?? {});
  return pages.filter((p) => p.imageinfo?.[0]?.url).map((p) => ({ name: p.title.replace(/^File:/, ""), url: p.imageinfo[0].url }));
};
const missing = [];
for (const name of wanted) {
  const exact = files.find((f) => norm(f.name) === norm(`Bangboo ${name} Icon png`));
  const matches = files.filter((f) => norm(f.name).includes(norm(name)));
  let file = exact ?? matches.find((f) => /icon/i.test(f.name) && !/(portrait|splash|\d{3,})/i.test(f.name)) ?? matches.find((f) => /icon/i.test(f.name)) ?? matches[0];
  try {
    if (!file) {
      const found = (await searchWiki(name)).filter((f) => norm(f.name).includes(norm(name)));
      file = found.find((f) => /icon/i.test(f.name)) ?? found[0];
    }
    if (!file) { console.log("NO FILE FOUND", name); missing.push(name); continue; }
    await save(name, file.url, file.name);
  } catch (error) {
    console.log("FAILED ", name, "-", error.cause?.code ?? error.message);
    missing.push(name);
  }
}
if (missing.length) {
  console.log("\nStill missing (" + missing.length + "):", missing.join(", "));
  console.log("These may not have an icon on the wiki yet. Save them by hand as public/bangboo/<slug>.png:");
  for (const name of missing) console.log("  ", name, "->", slug(name) + ".png");
} else console.log("\nAll icons saved.");
console.log("Done. Icons are in public/bangboo/");