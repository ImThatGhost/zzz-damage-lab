import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | ZZZ Damage Calcs",
  description: "How ZZZ Damage Calcs stores and uses build data and Google Drive app data.",
};

export default function PrivacyPage() {
  return (
    <main className="privacy-page">
      <a className="privacy-back-link" href="/">← Back to ZZZ Damage Calcs</a>
      <div className="section-kicker">ZZZ DAMAGE CALCS</div>
      <h1>Privacy Policy</h1>
      <p className="privacy-updated">Last updated: December 9, 2026</p>
      <p>ZZZ Damage Calcs is a community theorycrafting tool for Zenless Zone Zero. This policy explains what information the site uses and how Google Drive save sync works.</p>

      <h2>Data stored in your browser</h2>
      <p>Your builds, custom agents and equipment, teams, rotations, favorites, and personalization settings (including custom colors, backgrounds, font sizes, and uploaded fonts) are stored in this browser&apos;s local storage. The site does not keep these saves in a ZZZ Damage Calcs account or server-side save database. Browser storage can be cleared through your browser settings.</p>

      <h2>Google Drive save sync</h2>
      <p>Google Drive access is optional. If you choose <strong>Connect Google Drive</strong>, Google asks you to authorize the <code>drive.appdata</code> scope. This grants the site access to its private app-data folder in your Drive, where it can create, update, or read the ZZZ Damage Calcs save file.</p>
      <ul>
        <li>Upload sends the ZZZ Damage Calcs local-storage entries to Google Drive as one save file and replaces the previous copy from this app.</li>
        <li>Restore reads that save file and, after you confirm, replaces this browser&apos;s ZZZ Damage Calcs local-storage entries.</li>
        <li>Google sign-in credentials are handled by Google and are never sent to ZZZ Damage Calcs.</li>
        <li>The Drive access token is kept in page memory for the current browser session and is not sent to a ZZZ Damage Calcs server.</li>
        <li>We do not sell Google user data, use it for advertising, or use it to train machine-learning models.</li>
      </ul>
      <p>You can revoke the site&apos;s access in your Google Account&apos;s third-party connections settings. A save already in Drive remains there until the app data is removed from your Google Drive app-data settings or you request help through the project support link below.</p>

      <h2>Enka Network imports</h2>
      <p>If you import a public agent showcase by UID, that UID is sent through this site&apos;s import route to Enka Network to retrieve the public showcase. Imported builds are saved locally in your browser. ZZZ Damage Calcs does not intentionally store the UID or imported profile on its server.</p>

      <h2>Third-party services</h2>
      <p>Google provides sign-in and Drive storage when you enable sync. Enka Network provides public showcase data when you use the import feature. Each service handles information under its own privacy policy. The site also loads fonts from Google Fonts.</p>

      <h2>Changes and contact</h2>
      <p>This policy may be updated when the site&apos;s data practices change. For privacy questions or a request to remove the app&apos;s saved Drive data, contact the project through <a href="https://github.com/ImThatGhost/zzz-damage-lab/issues">ZZZ Damage Calcs support</a>.</p>
    </main>
  );
}
