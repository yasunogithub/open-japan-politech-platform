export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="mb-6 text-2xl font-bold text-[var(--pv-text-primary)]">About PolVoice</h1>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--pv-text-secondary)]">
        <p>
          PolVoice is a political statement timeline database that collects and indexes statements
          from politicians at both national and local government levels.
        </p>
        <h2 className="pt-4 text-lg font-semibold text-[var(--pv-text-primary)]">Data Sources</h2>
        <ul className="list-inside list-disc space-y-1">
          <li>
            <strong className="text-[var(--pv-text-primary)]">National Diet</strong> — Speeches and
            questions from the Kokkai API (kokkai.ndl.go.jp)
          </li>
          <li>
            <strong className="text-[var(--pv-text-primary)]">Hayama Town Council</strong> — Meeting
            minutes from hayama-gikai.gijiroku.com
          </li>
        </ul>
        <h2 className="pt-4 text-lg font-semibold text-[var(--pv-text-primary)]">Technology</h2>
        <p>
          Built on the Open Japan PoliTech Platform. Vector search enables semantic discovery of
          related statements across all data sources.
        </p>
        <h2 className="pt-4 text-lg font-semibold text-[var(--pv-text-primary)]">License</h2>
        <p>AGPL-3.0-or-later</p>
      </div>
    </div>
  );
}
