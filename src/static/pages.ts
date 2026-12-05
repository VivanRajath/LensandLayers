/**
 * Turns the text files in /blog and /pages into plain HTML pages. Used by vite.config.ts.
 *   blog/posts/<name>.md      → /blogs/<name>, listed on /blogs
 *   blog/blog-images/*         → /blog-images/*  (<name>.webp is that post's photo)
 *   pages/services/<id>.md    → /services/<id>, listed on /services (ids come from src/data.ts)
 *   pages/about.md, careers.md → /about, /careers
 * How to edit them: blog/README.md and pages/README.md.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { marked } from "marked";
import type { Plugin } from "vite";
import { allServices, contact, type Service } from "../data";
import { SITE, team } from "../team";
import { button, esc, layout } from "./layout";

type Page = {
  path: string;
  title: string;
  /** Big heading, when it differs from the title */
  heading?: string;
  description: string;
  /** Pages between Home and this one, for the breadcrumbs */
  parents?: { title: string; path: string }[];
  image?: string;
  type?: "website" | "article";
  /** schema.org details for search engines */
  data: object;
  body: string;
  /** Leaves out the closing "Ready to be seen?" */
  noCta?: boolean;
};

const business = {
  "@type": "ProfessionalService",
  "@id": `${SITE}/#business`,
  name: "Lens & Layers Digital Solutions",
  url: `${SITE}/`,
  telephone: contact.phone,
  address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressRegion: "Karnataka", postalCode: "560073", addressCountry: "IN" },
};
const absolute = (path: string) => new URL(path, SITE).href;

/* ---------- Text files ---------- */

function readText(file: string) {
  const fail = (why: string): never => {
    throw new Error(`${file}: ${why} See ${file.split("/")[0]}/README.md.`);
  };
  const text = readFileSync(join(process.cwd(), file), "utf8").replace(/^\uFEFF/, "");
  const [, head, body] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/) ?? fail("the details at the top must sit between two --- lines.");
  const details: Record<string, string> = {};
  for (const line of head.split(/\r?\n/)) {
    const at = line.indexOf(":");
    if (at > 0) details[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  const { title, description } = details;
  if (!title || !description) fail("title and description are both needed.");
  return { title, description, details, html: marked.parse(body, { async: false }), fail };
}

/** Page text in two columns: each "##" heading on the left, what it says on the right. `side` sits beside the opening lines. */
function textRows(side: string, html: string) {
  const [intro, ...sections] = html.split("<h2>");
  return [
    `<div class="pg-cols"><div class="pg-side">${side}</div><div class="pg-text">${intro}</div></div>`,
    ...sections.map((part) => {
      const [heading, text] = part.split("</h2>");
      return `<section class="pg-cols is-row"><h2>${heading}</h2><div class="pg-text">${text}</div></section>`;
    }),
  ].join("");
}

/* ---------- Blog ---------- */

const DOTS = '<i class="dot tl"></i><i class="dot tr"></i><i class="dot bl"></i><i class="dot br"></i>';
const frame = (src = "", alt = "") => `<div class="pg-frame">${src && `<img src="${esc(src)}" alt="${esc(alt)}" />`}${DOTS}</div>`;
const showDate = (date: string) =>
  `<time class="mono-label" datetime="${date}">${new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time>`;

const IMAGES = join(process.cwd(), "blog", "blog-images");

function blog(): Page[] {
  const posts = readdirSync(join(process.cwd(), "blog", "posts"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { title, description, details, html, fail } = readText(`blog/posts/${f}`);
      const { date = "", keywords, imageAlt = title } = details;
      const slug = f.replace(/\.md$/, "");
      // blog/blog-images/<slug>.webp wins; otherwise the "image:" line, if any
      const image = existsSync(join(IMAGES, `${slug}.webp`)) ? `/blog-images/${slug}.webp` : details.image;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail("use only small letters, numbers and single dashes in the file name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) fail("date must look like 2026-12-04.");
      return { path: `/blogs/${slug}`, title, description, date, keywords, image, imageAlt, html };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const list: Page = {
    path: "/blogs",
    title: "Blogs",
    description: "Practical guides on digital marketing, advertising, SEO, content and websites from Lens & Layers, Bangalore.",
    data: {
      "@type": "Blog",
      name: "Lens & Layers Blogs",
      url: `${SITE}/blogs`,
      blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: absolute(p.path), datePublished: p.date })),
    },
    body: `<ul class="pg-list">
      ${posts
        .map(
          (p) => `<li><a href="${p.path}">
        ${frame(p.image, p.imageAlt)}
        <div>${showDate(p.date)}<h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><span class="dot-link">Read more</span></div>
      </a></li>`,
        )
        .join("\n      ")}
    </ul>`,
  };

  return [
    list,
    ...posts.map(
      (p): Page => ({
        path: p.path,
        title: p.title,
        description: p.description,
        parents: [list],
        image: p.image,
        type: "article",
        data: {
          "@type": "BlogPosting",
          headline: p.title,
          description: p.description,
          image: absolute(p.image || "/og-image.png"),
          url: absolute(p.path),
          mainEntityOfPage: absolute(p.path),
          datePublished: p.date,
          keywords: p.keywords,
          author: business,
          publisher: business,
        },
        body: `${p.image ? frame(p.image, p.imageAlt) : ""}
      ${textRows(`<span class="mono-label">Published</span>
          ${showDate(p.date)}
          <a class="dot-link" href="/blogs">All blogs</a>`, p.html)}`,
      }),
    ),
  ];
}

/* ---------- Services ---------- */

const serviceRows = (items: Service[]) =>
  `<ul class="pg-rows">${items.map((s) => `<li><a href="/services/${s.id}"><h3>${esc(s.name)}</h3><p>${esc(s.tagline)}</p></a></li>`).join("")}</ul>`;

function services(): Page[] {
  const hub: Page = {
    path: "/services",
    title: "Digital Marketing Services in Bangalore",
    description: "Digital marketing, SEO, ads, social media, product photography, video editing, design, CGI and websites in Bangalore, from one team.",
    data: {
      "@type": "ItemList",
      itemListElement: allServices.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: `${SITE}/services/${s.id}` })),
    },
    body: `<ul class="pg-team is-services">
      ${allServices
        .map(
          (s, i) => `<li><a href="/services/${s.id}"><img src="${s.img.compact}" alt="${esc(s.alt)}"${i > 3 ? ' loading="lazy"' : ""} /><h2>${esc(s.name)}</h2><p>${esc(s.tagline)}</p></a></li>`,
        )
        .join("")}
    </ul>`,
  };

  return [
    hub,
    ...allServices.map((s): Page => {
      const { title, description, html } = readText(`pages/services/${s.id}.md`);
      const path = `/services/${s.id}`;
      return {
        path,
        title,
        description,
        parents: [{ title: "Services", path: hub.path }],
        data: {
          "@type": "Service",
          name: title,
          serviceType: s.name,
          description,
          url: absolute(path),
          image: absolute(s.img.src),
          provider: business,
          areaServed: [{ "@type": "City", name: "Bengaluru", alternateName: "Bangalore" }, { "@type": "Country", name: "India" }],
        },
        body: `<div class="pg-cols is-service">
        <div class="pg-side">
          <div class="pg-poster"><picture>
            <source media="(max-width: 991px)" srcset="${s.img.compact}" />
            <img src="${s.img.src}" srcset="${s.img.srcSet}" sizes="(max-width: 991px) 24rem, 40vw" alt="${esc(s.alt)}" />
          </picture>${DOTS}</div>
        </div>
        <div class="pg-text">
${html}
          <p>${button(s.cta, "/#contact")}</p>
        </div>
      </div>
      <section class="pg-section"><h2 class="display">Other services</h2>${serviceRows(allServices.filter((o) => o.id !== s.id))}</section>`,
      };
    }),
  ];
}

/* ---------- About and careers ---------- */

function about(): Page {
  const { title, description, html } = readText("pages/about.md");
  return {
    path: "/about",
    title,
    description,
    data: {
      "@type": "AboutPage",
      name: title,
      url: `${SITE}/about`,
      mainEntity: { ...business, employee: team.map((m) => ({ "@type": "Person", name: m.name, jobTitle: m.role, url: `${SITE}/${m.slug}` })) },
    },
    body: `${textRows(`<span class="mono-label">About us</span><a class="dot-link" href="#team">Meet the team</a>`, html)}
      <section class="pg-section" id="team"><h2 class="display">Our team</h2>
        <ul class="pg-team">
          ${team
            .map(
              (m) => `<li><a href="/${m.slug}"><img src="/team/${m.slug}.webp" alt="${esc(`${m.name}, ${m.role} at Lens & Layers`)}" width="720" height="1000" loading="lazy" /><h3>${esc(m.name)}</h3><p>${esc(m.role)}</p></a></li>`,
            )
            .join("\n          ")}
        </ul>
      </section>`,
  };
}

function careers(): Page {
  const { title, description, details, html } = readText("pages/careers.md");
  const mail = `mailto:${contact.careersEmail}?subject=${encodeURIComponent("Job application: your name and role")}`;
  return {
    path: "/careers",
    title,
    heading: details.heading,
    description,
    data: { "@type": "WebPage", name: title, description, url: `${SITE}/careers`, publisher: business },
    body: `<div class="pg-text">${button("Email us", mail)}${html}</div>`,
    noCta: true,
  };
}

/** Every page built from text files. */
export const loadPages = () => [...services(), about(), careers(), ...blog()];

/* ---------- HTML ---------- */

function render(template: string, p: Page) {
  const url = absolute(p.path);
  const crumbs = [{ title: "Home", path: "/" }, ...(p.parents ?? []), p];
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      p.data,
      { "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, item: absolute(c.path) })) },
    ],
  };
  const head = `<title>${esc(p.title)} | Lens &amp; Layers</title>
    <meta name="description" content="${esc(p.description)}" />
    <link rel="canonical" href="${url}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta property="og:type" content="${p.type ?? "website"}" />
    <meta property="og:site_name" content="Lens &amp; Layers" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(p.title)}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:image" content="${esc(absolute(p.image || "/og-image.png"))}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
  const body = `<article${p.type === "article" ? ' class="pg-post"' : ""}>
      <header class="pg-hero">
        <nav class="pg-crumbs mono-label" aria-label="Breadcrumb"><ol>${crumbs
          .map((c) => (c === p ? `<li aria-current="page">${esc(c.title)}</li>` : `<li><a href="${c.path}">${esc(c.title)}</a></li>`))
          .join("")}</ol></nav>
        <h1 class="display">${esc(p.heading || p.title)}</h1>
        <p>${esc(p.description)}</p>
      </header>
      ${p.body}
    </article>
    ${p.noCta ? "" : `<aside class="pg-cta"><p class="display">Ready to be seen?</p>${button("Work with us", "/#contact")}</aside>`}`;
  // Functions, so that "$" in a text (prices) is never read as a replacement pattern
  return template.replace("<!--page:head-->", () => head).replace("<!--page:body-->", () => layout(body));
}

/** Writes each page as dist/<path>.html from page.html; the dev server answers the same addresses. */
export function staticPages(): Plugin {
  const TEMPLATE = "src/static/page.html";
  const find = (url = "") => {
    const path = url.split(/[?#]/)[0].replace(/(.)\/$/, "$1");
    return /^\/(blogs|services|about|careers)(\/[^/.]+)?$/.test(path) ? loadPages().find((p) => p.path === path) : undefined;
  };
  return {
    name: "static-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith("/blog-images/")) req.url = `/blog${req.url}`;
        else if (find(req.url)) req.url = `/${TEMPLATE}`;
        next();
      });
    },
    // Refresh the browser when a text file is saved
    handleHotUpdate({ file, server }) {
      if (file.endsWith(".md")) server.ws.send({ type: "full-reload" });
    },
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const page = ctx.server && find(ctx.originalUrl);
        return page ? render(html, page) : html;
      },
    },
    writeBundle(options) {
      const dir = options.dir!;
      const template = readFileSync(join(dir, TEMPLATE), "utf8");
      for (const p of loadPages()) {
        const file = join(dir, `${p.path}.html`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, render(template, p));
      }
      rmSync(join(dir, "src"), { recursive: true });
      cpSync(IMAGES, join(dir, "blog-images"), { recursive: true, filter: (f) => !f.endsWith(".md") });
    },
  };
}
