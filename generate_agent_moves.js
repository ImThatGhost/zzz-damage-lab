const fs = require("node:fs");
const path = require("node:path");

const appSource = fs.readFileSync("app/page.tsx", "utf8");
const agentsSource = fs.readFileSync("data/agents.ts", "utf8");
const pageDir = "data/.agent-skill-pages";
const roster = [...agentsSource.matchAll(/\{ id: "([^"]+)", name: "([^"]+)"/g)].map((match) => ({ id: match[1], name: match[2] }));
const sourceIds = new Map();
for (const match of appSource.matchAll(/^\s*("[^"]+"|[A-Za-z0-9 &-]+): \{[^\r\n]+source: "https:\/\/zzz\.gachabase\.net\/(?:diff\/)?agents\/(\d+)\/([^/?]+)[^"]*"/gm)) {
  sourceIds.set(match[1].replaceAll('"', ""), { id: match[2], slug: match[3], url: match[0].match(/https:\/\/zzz\.gachabase\.net\/[^\"]+/)?.[0] });
}

function endOfArray(source, start) {
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "[") depth += 1;
    else if (char === "]" && --depth === 0) return index;
  }
  throw new Error("Unclosed array in Gachabase page");
}

function objectChunks(arrayText) {
  const objects = [];
  let depth = 0;
  let quote = "";
  let escaped = false;
  let start = -1;
  for (let index = 0; index < arrayText.length; index += 1) {
    const char = arrayText[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "{") {
      if (depth === 0) start = index;
      depth += 1;
    } else if (char === "}" && --depth === 0) objects.push(arrayText.slice(start, index + 1));
  }
  return objects;
}

function decodePageText(value) {
  try {
    return JSON.parse(`"${value}"`);
  } catch {
    return value.replaceAll('\\"', '"');
  }
}

function namedText(source) {
  const match = source.match(/name:\{key:"[^"]+",text:"((?:\\.|[^"\\])*)"/);
  return match ? decodePageText(match[1]) : "";
}

function arrayAfter(source, marker, offset = 0) {
  const markerIndex = source.indexOf(marker, offset);
  if (markerIndex < 0) throw new Error(`Missing ${marker}`);
  const open = markerIndex + marker.indexOf(":") + 1;
  const close = endOfArray(source, open);
  return source.slice(open + 1, close);
}

function parseLevel12(skillData) {
  const dataText = arrayAfter(skillData, "skill_data:[");
  const values = new Map();
  for (const row of objectChunks(dataText)) {
    const id = row.match(/\bid:(\d+)/)?.[1];
    const base = Number(row.match(/damage_multiplier_base:(-?\d+)/)?.[1] ?? 0);
    const step = Number(row.match(/damage_multiplier_step:(-?\d+)/)?.[1] ?? 0);
    if (id) values.set(id, (base + step * 11) / 100);
  }
  return values;
}

function parseMoveList(html) {
  const marker = "moves:[{id:";
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return [];
  return objectChunks(arrayAfter(html, "moves:[", markerIndex))
    .map(namedText)
    .filter(Boolean);
}

function parseSkillGroups(html) {
  const marker = "skills:[{agent_skill_type_id:";
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) throw new Error("Skill data not found");
  const groups = objectChunks(arrayAfter(html, marker, markerIndex));
  const multipliers = parseLevel12(html);
  const listedMoves = parseMoveList(html);
  const moves = [];
  const unresolvedNames = new Map();
  for (const group of groups) {
    let currentMove = null;
    const saveCurrentMove = () => {
      if (!currentMove) return;
      moves.push({
        name: currentMove.name,
        multiplier: Number(currentMove.multiplier.toFixed(2)),
        maimMultiplier: Number(currentMove.maimMultiplier.toFixed(2)),
      });
    };
    for (const row of objectChunks(arrayAfter(group, "stats:["))) {
      const rowName = namedText(row);
      if (/is_title:true/.test(row)) {
        saveCurrentMove();
        let name = rowName;
        if (name.includes(": ") && name.endsWith(String.fromCharCode(92))) {
          const prefix = name.slice(0, name.indexOf(":"));
          const occurrence = (unresolvedNames.get(prefix) ?? 0) + 1;
          unresolvedNames.set(prefix, occurrence);
          const candidates = listedMoves.filter((listed) => listed.startsWith(`${prefix}:`));
          name = candidates[occurrence - 1] ?? `${candidates[0] ?? prefix}: Variant ${occurrence}`;
          if (occurrence > candidates.length && candidates.length > 0) name = `${candidates[0]} (Variant ${occurrence})`;
        }
        currentMove = { name, multiplier: 0, maimMultiplier: 0 };
        continue;
      }
      if (!currentMove || !/DMG/i.test(rowName) || /Daze/i.test(rowName)) continue;
      for (const [, skillId, prop] of row.matchAll(/\{Skill:(\d+), Prop:(\d+)\}/g)) {
        if (prop !== "1001") continue;
        if (/Maim/i.test(rowName)) currentMove.maimMultiplier += multipliers.get(skillId) ?? 0;
        else currentMove.multiplier += multipliers.get(skillId) ?? 0;
      }
    }
    saveCurrentMove();
  }
  return moves;
}

const output = {};
const missing = [];
for (const agent of roster) {
  const source = sourceIds.get(agent.name);
  if (!source) {
    missing.push(`${agent.name}:no-source-id`);
    continue;
  }
  const htmlPath = path.join(pageDir, `${source.id}.html`);
  if (!fs.existsSync(htmlPath)) {
    missing.push(`${agent.name}:no-page`);
    continue;
  }
  try {
    output[agent.id] = {
      name: agent.name,
      source: ["1491", "1561"].includes(source.id) ? source.url : `https://zzz.gachabase.net/agents/${source.id}/${source.slug}/release?lang=en`,
      skillLevel: 12,
      moves: parseSkillGroups(fs.readFileSync(htmlPath, "utf8")),
    };
  } catch (error) {
    missing.push(`${agent.name}:${error.message}`);
  }
}

fs.writeFileSync("data/agentMoves.json", `${JSON.stringify(output, null, 2)}\n`);
console.log(`agents=${Object.keys(output).length} moves=${Object.values(output).reduce((sum, agent) => sum + agent.moves.length, 0)}`);
console.log(`missing=${missing.join("; ")}`);
