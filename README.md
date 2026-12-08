# ZZZ Damage Lab

A dark-purple, sidebar-based starter website for a public + personal Zenless Zone Zero damage calculator.

## What is included in this first prototype

- Responsive dark-purple dashboard layout
- Sidebar navigation
- Agent selector with starter sample entries
- Mindscape Cinema and W-Engine selectors
- Editable combat-stat inputs
- Teamwide damage bonus and enemy resistance inputs
- Live demo damage preview
- Save-build button using browser localStorage

**Important:** The damage number is a simplified UI demo calculation. It is not an official or verified Zenless Zone Zero damage formula. We will replace it with researched game mechanics as we build the calculation engine.

## Requirements

- Node.js 20.9 or newer
- Visual Studio Code (recommended)

## Run locally

1. Extract this ZIP file.
2. Open the extracted `zzz-damage-lab` folder in Visual Studio Code.
3. Open Terminal > New Terminal.
4. Run:

   ```bash
   npm install
   ```

5. When installation finishes, run:

   ```bash
   npm run dev
   ```

6. Open the local address shown in the terminal, usually:

   `http://localhost:3000`

Keep the terminal running while you use the website. Press `Ctrl + C` in the terminal to stop it.

## Next development milestones

1. Confirm the visual layout and responsive behavior.
2. Create a structured Agent data file with base stats and specialties.
3. Add Drive Disc slots and W-Engine data.
4. Design the buff/debuff system.
5. Implement and test the actual damage formulas by damage category.
6. Add Supabase authentication and cloud-saved builds for public users.
7. Deploy to Vercel.

## Notes

- The current build saves a single draft locally in the browser. It does not yet have user accounts or cloud sync.
- The Agents, Saved Builds, Team Builder, and Compare navigation items are placeholders for later milestones.
- This is an unofficial fan project and is not affiliated with HoYoverse.
