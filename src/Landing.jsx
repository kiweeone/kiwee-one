import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const groups = [
  {
    label: "Work",
    bands: [
      { title: "FinTech", role: "Platform Architect", bg: "#1a1a1a", color: "#fff", link: "/fintech" },
      { title: "Creative", role: "Experiential & Interactive", bg: "#FF8000", color: "#1a1a1a", link: "/creative" },
      { title: "EdTech", role: "Interactive Learning Platform", bg: "#3671C6", color: "#fff", link: "/edtech" },
      { title: "About", role: "Career · Competencies · CV", bg: "#f5c518", color: "#1a1a1a", link: "/about" },
    ],
  },
  {
    label: "Experiments and Projects",
    bands: [
      { title: "Bluebird Day", role: "WebGL game · Snowboarding in Borovets", bg: "#49A2DE", color: "#fff", href: "/bluebird-day", live: true },
      { title: "Law Trail", role: "Data pipeline · Network mapping", bg: "#9a80f2", color: "#101216", href: "https://www.lawtrail.eu", live: true },
      { title: "Dapper Butler", role: "Product design · Recommendation engine", bg: "#3447e8", color: "#e9fbb8", href: "https://dapperbutler.com", live: true },
      { title: "Democracy", role: "Data research · Visualisation", bg: "#1b7d52", color: "#fff", href: "/democracy", live: true },
      { title: "Ten Percent", role: "Spending rules · Live Apple Pay data", bg: "#0E3B43", color: "#C8F169", href: "/ten-percent", live: true },
      { title: "House of Cards", role: "Research · Interactive storytelling", bg: "#10231C", color: "#E8C66A", href: "/house-of-cards", live: true },
      { title: "Samardala", role: "WebGL · Generative 3D · Sound", bg: "#1C2431", color: "#fff", href: "https://samardala.com", live: true },
      { title: "Kircheva Clinic", role: "Site rebuild · Bilingual CMS · SEO", bg: "#49A2DE", color: "#0B1F2E", href: "https://niakircheva.bg", live: true },
      { title: "Body Compass", role: "Service design · UX research · Patient intake", bg: "#1D5A49", color: "#DCEBE4", href: "https://compass.kiwee.one", live: true },
      { title: "F1 Predictor", role: "Predictive model · Optimisation", bg: "#e10600", color: "#fff", link: "/f1predictor", live: true },
    ],
  },

];

const skills = [
  "0→1 Product Development", "Platform Strategy", "Full Product Lifecycle Management",
  "Multi-Brand Portfolio Leadership", "Product Roadmapping", "Technical Product Management",
  "Go-to-Market Strategy",
];

export default function Landing() {
  const [hov, setHov] = useState(null);
  const font = "'Inter', -apple-system, 'SF Pro Display', 'Helvetica Neue', sans-serif";

  return (
    <div style={{ minHeight: "100vh", background: "#fafafa", fontFamily: font }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        ::selection{background:#1a1a1a;color:#fafafa}
        a{text-decoration:none;color:inherit}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        .fu{animation:fadeUp .6s ease-out both}

        /* ─── RESPONSIVE VARS ─── */
        :root { --pad: 48px; --title-size: clamp(64px, 10vw, 130px); --band-size: clamp(48px, 7vw, 100px); }

        @media (max-width: 768px) {
          :root { --pad: 32px; --title-size: clamp(48px, 14vw, 80px); --band-size: clamp(36px, 10vw, 64px); }
        }

        .band{transition:all .35s cubic-bezier(.16,1,.3,1);display:flex;justify-content:space-between;align-items:center}
        @media (max-width: 768px) {
          .band{flex-direction:column!important;align-items:flex-start!important;gap:6px!important}
        }
        @media (min-width: 769px) {
          .band:hover{padding-top:56px;padding-bottom:56px}
        }
      `}</style>

      {/* ─── HERO ─── */}
      <section className="fu" style={{ padding: "var(--pad)", paddingTop: "calc(var(--pad) + 40px)", paddingBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h1 style={{
            fontSize: "var(--title-size)", fontWeight: 900, letterSpacing: "-0.04em",
            lineHeight: 0.95, color: "#1a1a1a",
          }}>
            Zhelyo Ivanov
          </h1>
          <span className="hero-title" style={{ fontSize: 16, fontWeight: 600, color: "#666", flexShrink: 0 }}>
            Digital Master Builder
          </span>
        </div>
      </section>

      {/* ─── BANDS ─── */}
      <section className="fu">
        {groups.map((g) => (
          <div key={g.label || "end"}>
            {g.label && (
              <div style={{ padding: "40px var(--pad) 14px", fontSize: 15, fontWeight: 700, color: "#666", textTransform: "uppercase", letterSpacing: 3 }}>
                {g.label}
              </div>
            )}
            {g.bands.map((p) => {
              const isLink = !!(p.link || p.href);
              const Wrapper = p.href ? "a" : p.link ? Link : "div";
              const wrapperProps = p.href
                ? { href: p.href, target: "_blank", rel: "noopener" }
                : p.link ? { to: p.link } : {};

              return (
                <Wrapper
                  key={p.title}
                  {...wrapperProps}
                  className="band"
                  onMouseEnter={() => setHov(p.title)}
                  onMouseLeave={() => setHov(null)}
                  style={{
                    padding: "36px var(--pad)", background: p.bg, color: p.color,
                    cursor: isLink ? "pointer" : "default",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                    <span style={{
                      fontSize: "var(--band-size)", fontWeight: 900,
                      letterSpacing: "-0.03em", lineHeight: 1.05,
                    }}>
                      {p.title}
                    </span>
                    {p.live && (
                      <span style={{
                        fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2,
                        background: p.color === "#fff" ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.12)", padding: "4px 12px", borderRadius: 4,
                      }}>
                        ● Live
                      </span>
                    )}
                  </div>
                  {/* Role text — right-aligned, vertically centered, no arrow */}
                  <span style={{ fontSize: 16, fontWeight: 600 }}>{p.role}</span>
                </Wrapper>
              );
            })}
          </div>
        ))}
      </section>

      {/* ─── SKILLS ─── */}
      <section style={{ background: "#f0f0f0", padding: "60px var(--pad)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#666", textTransform: "uppercase", letterSpacing: 3, marginBottom: 24 }}>
            Core Competencies
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {skills.map(s => (
              <span key={s} style={{
                fontSize: 14, fontWeight: 600, padding: "8px 18px",
                background: "#fff", borderRadius: 10, color: "#444", border: "1px solid #e5e5e5",
              }}>{s}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CONTACT ─── */}
      <section style={{ background: "#1a1a1a", color: "#fafafa", padding: "80px var(--pad)" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <h2 style={{
            fontSize: "clamp(28px, 5vw, 64px)", fontWeight: 900,
            letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 32,
          }}>
            Let's build something<br />together.
          </h2>
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", fontSize: 15, fontWeight: 500 }}>
            {[
              { label: "azikiwee@gmail.com", href: "mailto:azikiwee@gmail.com" },
              { label: "LinkedIn", href: "https://www.linkedin.com/in/zhelyoivanov/" },
              { label: "GitHub", href: "https://github.com/kiweeone" },
            ].map(l => (
              <a key={l.label} href={l.href} target={l.href.startsWith("mailto") ? undefined : "_blank"} rel="noopener"
                style={{ color: "#999", borderBottom: "1px solid #444", paddingBottom: 4, transition: "color 0.2s" }}
                onMouseEnter={e => e.target.style.color = "#fff"}
                onMouseLeave={e => e.target.style.color = "#999"}
              >{l.label}</a>
            ))}
          </div>
        </div>
      </section>

      <footer style={{
        background: "#1a1a1a", borderTop: "1px solid #333", padding: "20px var(--pad)",
        display: "flex", justifyContent: "space-between", fontSize: 13, color: "#555",
      }}>
        <span>© 2026 Zhelyo Ivanov · <span lang="bg">Жельо Иванов</span></span>
        <span>kiwee.one</span>
      </footer>
    </div>
  );
}
