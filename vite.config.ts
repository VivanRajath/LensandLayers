import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { team, profileUrl, type TeamMember } from "./src/team";
import { businessJsonLd, homeSnapshot, memberJsonLd, memberSnapshot, sitemap } from "./src/seo";
import { loadPages, staticPages } from "./src/static/pages";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const fillMember = (html: string, m: TeamMember) =>
  html
    .replaceAll("__MEMBER_NAME__", escapeHtml(m.name))
    .replaceAll("__MEMBER_ROLE__", escapeHtml(m.role))
    .replaceAll("__MEMBER_SUMMARY__", escapeHtml(m.summary))
    .replaceAll("__MEMBER_URL__", profileUrl(m.slug))
    .replaceAll("__MEMBER_SLUG__", m.slug)
    .replace("<!--seo:jsonld-->", memberJsonLd(m))
    .replace("<!--seo:snapshot-->", memberSnapshot(m));

/**
 * One page per team member at /<slug> (e.g. lensandlayers.in/vivan, which the QR codes open).
 * member.html is the shared template: the build writes it out as dist/<slug>.html for each
 * member (Cloudflare Pages serves those at /<slug>, like /privacy), and the dev server
 * answers /<slug> with it.
 */
function memberPages(): Plugin {
  const bySlug = new Map(team.map((m) => [m.slug, m]));
  const slugOf = (url = "") => url.split(/[?#]/)[0].replace(/^\/|\/$/g, "");
  return {
    name: "member-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (bySlug.has(slugOf(req.url))) req.url = "/member.html";
        next();
      });
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const m = ctx.server && bySlug.get(slugOf(ctx.originalUrl));
        return m ? fillMember(html, m) : html;
      },
    },
    writeBundle(options) {
      const dir = options.dir!;
      const template = join(dir, "member.html");
      const html = readFileSync(template, "utf8");
      for (const m of team) writeFileSync(join(dir, `${m.slug}.html`), fillMember(html, m));
      rmSync(template);
    },
  };
}

/**
 * Search-engine markup for the home page (business details and a plain-HTML copy of the text,
 * see src/seo.ts) and the sitemap, generated so it always lists every page.
 */
function seo(): Plugin {
  return {
    name: "seo",
    transformIndexHtml(html, ctx) {
      if (!ctx.filename.endsWith("index.html")) return html;
      return html.replace("<!--seo:jsonld-->", businessJsonLd()).replace("<!--seo:snapshot-->", homeSnapshot());
    },
    writeBundle(options) {
      writeFileSync(join(options.dir!, "sitemap.xml"), sitemap(loadPages().map((p) => p.path)));
    },
  };
}

/**
 * The team-kit page (admin.html) has no login, so it is kept private by its address alone.
 * The repo is public, so that address lives in the ADMIN_PATH setting (Cloudflare Pages →
 * Settings → Variables, or .env.local for local builds), never in the code. The build
 * publishes the page as dist/<ADMIN_PATH>.html, or not at all when the setting is missing.
 */
function adminPage(adminPath: string | undefined): Plugin {
  return {
    name: "admin-page",
    apply: "build",
    writeBundle(options) {
      const built = join(options.dir!, "admin.html");
      if (adminPath && /^[A-Za-z0-9-]{20,}$/.test(adminPath)) {
        renameSync(built, join(options.dir!, `${adminPath}.html`));
      } else {
        rmSync(built);
        this.warn("ADMIN_PATH is missing or shorter than 20 letters/digits/dashes: the team-kit page was not published.");
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), seo(), staticPages(), memberPages(), adminPage(loadEnv(mode, process.cwd(), "").ADMIN_PATH)],
  build: {
    rollupOptions: {
      // Main site plus the static legal pages (served as /privacy and /terms on Cloudflare Pages),
      // the team-member page template (written out per member by memberPages), the
      // template for the blog, service, about and careers pages (see src/static/pages.ts), the private
      // team-kit page (see adminPage) and 404.html (Cloudflare Pages serves it for unknown URLs).
      input: {
        main: "index.html",
        privacy: "privacy.html",
        terms: "terms.html",
        member: "member.html",
        static: "src/static/page.html",
        admin: "admin.html",
        notFound: "404.html",
      },
    },
  },
}));
