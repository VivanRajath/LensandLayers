/**
 * The header, footer and WhatsApp button around every page built from text files (blog, services, about, careers). Same look as the main site
 * (classes from src/styles.css) and same links and contact details (src/data.ts), but plain
 * HTML: these pages load no JavaScript.
 */
import { allServices, contact, nav, phoneUrl, studioAddress, whatsappUrl } from "../data";
import { WHATSAPP_PATH } from "../lib/glyphs";

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Sections of the home page need a "/" in front when linked from here. */
const link = (href: string) => (href.startsWith("#") ? `/${href}` : href);

export const button = (text: string, href: string, extra = "") =>
  `<a class="btn btn-brand ${extra}" href="${href}"><span class="btn-label" data-text="${esc(text)}">${esc(text)}</span></a>`;

const header = () => `<header class="header">
      <div class="header-bar">
        <a href="/" class="header-logo" aria-label="Lens &amp; Layers home"><img class="logo" src="/brand/logo-light.webp" alt="Lens &amp; Layers Digital Solutions" width="1032" height="151" /></a>
        <nav class="header-nav" aria-label="Primary">
          ${nav.map((n) => `<a class="header-link" href="${link(n.href)}"><span data-text="${esc(n.label)}">${esc(n.label)}</span></a>`).join("")}
        </nav>
        <div class="header-act">
          <details class="pg-menu">
            <summary class="menu-btn"><span class="menu-btn-dots"><i></i><i></i><i></i><i></i></span>Menu</summary>
            <nav class="pg-menu-panel" aria-label="Menu">
              ${nav.map((n, i) => `<a class="menu-link" href="${link(n.href)}"><span><em>0${i + 1}</em>${esc(n.label)}</span></a>`).join("")}
            </nav>
          </details>
          ${button("Work with us", "/#contact", "pg-head-cta")}
        </div>
      </div>
    </header>`;

const footer = () => `<footer class="footer">
      <div class="footer-top">
        <div class="footer-brand">
          <img class="logo" src="/brand/logo-dark.webp" alt="Lens &amp; Layers Digital Solutions" width="1032" height="151" />
          <p>One studio.<br />Every layer of your brand.</p>
        </div>
        <div class="footer-cols">
          <div class="footer-col"><span class="mono-label">Explore</span>${nav.map((n) => `<a href="${link(n.href)}">${esc(n.label)}</a>`).join("")}</div>
          <div class="footer-col"><span class="mono-label">Services</span><div class="footer-links">${allServices.map((s) => `<a href="/services/${s.id}">${esc(s.name)}</a>`).join("")}</div></div>
          <div class="footer-col"><span class="mono-label">Contact</span>
            <a href="mailto:${contact.email}">${contact.email}</a>
            ${phoneUrl && `<a href="${phoneUrl}">${contact.phone}</a>`}
            <p>${contact.hours}</p>
            <a class="footer-address" href="${studioAddress.maps}" target="_blank" rel="noopener noreferrer">${studioAddress.lines.map((l) => `<span>${esc(l)}</span>`).join("")}</a>
          </div>
        </div>
      </div>
      <div class="footer-bot">
        <span>© ${new Date().getFullYear()} Lens &amp; Layers. All rights reserved.</span>
        <div><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a></div>
      </div>
    </footer>`;

const whatsapp = () =>
  whatsappUrl &&
  `<a class="wa-float is-in" href="${esc(whatsappUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Chat with Lens &amp; Layers on WhatsApp">
      <span class="wa-label">Chat on WhatsApp</span>
      <span class="wa-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${WHATSAPP_PATH}" /></svg></span>
    </a>`;

export const layout = (main: string) => `${header()}
    <main>
    ${main}
    </main>
    ${footer()}
    ${whatsapp()}`;
