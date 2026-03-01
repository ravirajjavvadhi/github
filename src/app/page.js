'use client';

import { useEffect, useState } from 'react';

export default function Home() {
  const [showIntro, setShowIntro] = useState(true);
  const [username, setUsername] = useState('');
  const [repos, setRepos] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowIntro(false);
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js');
      } catch {
        // Ignore service worker registration issues in unsupported contexts.
      }
    };

    register();
  }, []);

  const fetchStats = async () => {
    const normalizedUsername = username.trim();
    if (!normalizedUsername) return;

    setLoading(true);
    setError(null);
    setRepos([]);
    setMeta(null);

    try {
      const res = await fetch(`/api/stats?username=${encodeURIComponent(normalizedUsername)}`);
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to fetch data');

      setRepos(data.repos);
      setMeta({
        username: data.username,
        repoScope: data.repoScope,
        commitScope: data.commitScope,
        githubPublicRepos: data.githubPublicRepos,
        privateReposIncluded: data.privateReposIncluded,
        totalRepos: data.totalRepos,
        totalCommits: data.totalCommits,
        accurateRepos: data.accurateRepos,
        scannedAt: data.scannedAt,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const topCommitCount = repos.length > 0 ? repos[0].commits : 0;
  const topRepo = repos.length > 0 ? repos[0].name : '-';
  const avgCommits = meta?.totalRepos ? Math.round(meta.totalCommits / meta.totalRepos) : 0;

  if (showIntro) {
    return (
      <main className="intro-screen">
        <div className="intro-noise" />
        <div className="intro-core">
          <p className="intro-kicker">JR TECH</p>
          <h1 className="intro-title">
            Precision.
            <br />
            Power.
            <br />
            Presence.
          </h1>
          <p className="intro-line">
            JR TECH PRESENTS a high-intensity GitHub intelligence engine crafted for elite commit visibility and
            repository dominance.
          </p>
          <div className="intro-loader-wrap">
            <span className="intro-loader" />
            <span className="intro-loader-text">Booting Beast Mode Interface...</span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="brand-strip">
          <span className="brand-kicker">JR TECH PRESENTS</span>
          <span className="brand-dot" />
          <span className="brand-sub">COMMIT DOMINANCE SYSTEM</span>
        </div>
        <p className="eyebrow">Command Center</p>
        <h1>
          Every Repo.
          <br />
          Raw Power.
          <br />
          No Mercy Rankings.
        </h1>
        <p className="subtitle">
          Elite-grade GitHub repository scanner with high-impact rankings, visibility tracking, and commit pressure
          analytics.
        </p>

        <div className="search-row">
          <input
            type="text"
            placeholder="GitHub username (example: torvalds)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchStats()}
          />
          <button onClick={fetchStats} disabled={loading}>
            {loading ? 'Running...' : 'Launch Scan'}
          </button>
        </div>

        {error && <div className="error-msg">{error}</div>}
        <div className="hero-chips">
          <span>LIVE RANK ENGINE</span>
          <span>FULL REPO SWEEP</span>
          <span>BEAST MODE UI</span>
        </div>
      </section>

      {loading && (
        <div className="loading-block">
          <span className="loader"></span>
          <p>Scanning repositories and building commit ranks...</p>
        </div>
      )}

      {meta && !loading && (
        <>
          <section className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Repos Scanned</div>
              <div className="kpi-value">{meta.totalRepos}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Commits</div>
              <div className="kpi-value">{meta.totalCommits}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Top Repo</div>
              <div className="kpi-value kpi-repo">{topRepo}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Avg / Repo</div>
              <div className="kpi-value">{avgCommits}</div>
            </div>
          </section>

          <section className="results-panel">
            <div className="results-header">
              <h2>{meta.username} Repository Leaderboard</h2>
              <p>
                Scope: {meta.repoScope}, commits: {meta.commitScope}. Accuracy: {meta.accurateRepos}/{meta.totalRepos}{' '}
                repos verified, scanned at{' '}
                {new Date(meta.scannedAt).toLocaleString()}
              </p>
              {typeof meta.githubPublicRepos === 'number' && (
                <p>GitHub public repos: {meta.githubPublicRepos} | Listed here: {meta.totalRepos}</p>
              )}
              <p>
                {meta.privateReposIncluded
                  ? 'Authenticated self-scan enabled: private repositories are included.'
                  : 'Public scan mode: only publicly visible repositories can be listed.'}
              </p>
            </div>

            <div className="repo-list">
              {repos.map((repo, index) => {
                const width = topCommitCount > 0 ? Math.max(3, (repo.commits / topCommitCount) * 100) : 3;
                return (
                  <a
                    key={repo.id}
                    href={repo.url}
                    className="repo-row"
                    target="_blank"
                    rel="noreferrer"
                    style={{ animationDelay: `${index * 0.03}s` }}
                  >
                    <div className="repo-rank">#{index + 1}</div>
                    <div className="repo-main">
                      <div className="repo-title-line">
                        <span className="repo-name">{repo.fullName}</span>
                        <span className="repo-visibility">{repo.visibility}</span>
                      </div>
                      <div className="repo-bar-track">
                        <div className="repo-bar-fill" style={{ width: `${width}%` }} />
                      </div>
                    </div>
                    <div className="repo-commit-box">
                      <div className="repo-commit-value">{repo.commits}</div>
                      <div className="repo-commit-label">commits</div>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        </>
      )}

      {!loading && repos.length === 0 && !error && username && (
        <p className="empty-state">No public repositories found or there are no commits by this user.</p>
      )}
    </main>
  );
}
