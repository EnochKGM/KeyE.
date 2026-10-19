export default function App() {
  return (
    <main className="page-shell">
      <header className="topbar">
        <span className="topbar-note">A personal keyboard style library</span>
        <a className="wordmark" href="/" aria-label="KeyE home">
          KeyE<span>.</span>
        </a>
      </header>

      <section className="welcome" aria-labelledby="welcome-title">
        <p className="eyebrow">YOUR SONGS. YOUR SOUND. YOUR LIBRARY.</p>
        <h1 id="welcome-title">A home for the music<br />you make your own.</h1>
        <p className="welcome-copy">
          Keep every song, arrangement, and keyboard style close at hand.
        </p>
        <div className="setup-note" role="status">
          <span className="status-dot" aria-hidden="true" />
          <span>Library setup is ready for your Supabase project.</span>
        </div>
      </section>

      <footer className="footer">
        <span>Made for the music between the notes.</span>
        <span className="footer-mark">KEYE&nbsp; / &nbsp;001</span>
      </footer>
    </main>
  )
}
