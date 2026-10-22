// Runs after `vite build`. From the built dist/index.html it writes:
//
// - a page per preset tape at dist/tapes/<slug>/, which loads the same app;
//   the app picks the tape from the /tapes/<slug>/ path
// - a page per guide in content/guides/<slug>.html at dist/guides/<slug>/,
//   plain HTML without the app
// - the homepage's tape and guide lists, and dist/sitemap.xml
//
// Crawlers and link previews don't run the app, so each page carries its own
// title, description, canonical and og:image in the HTML itself.

import { readFile, readdir, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';

const SITE = 'https://rockorpop.com';
const DIST = 'dist';
const GUIDES_DIR = join('content', 'guides');

const presets = JSON.parse(await readFile('src/lib/presets.json', 'utf8'));
const template = await readFile(join(DIST, 'index.html'), 'utf8');

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const tapePath = (preset) => `/tapes/${preset.slug}/`;
const guidePath = (guide) => `/guides/${guide.slug}/`;
const ogImagePath = (preset) => `/og-image/tapes/${preset.slug}.png`;

// Replace one thing in the template, and fail the build if it isn't there:
// a silent miss would ship a page with the homepage's metadata.
const replaceOnce = (html, pattern, replacement, what) => {
  const matches = html.match(new RegExp(pattern, 'g'));
  if (!matches || matches.length !== 1) {
    throw new Error(`build-pages: expected one ${what} in dist/index.html, found ${matches ? matches.length : 0}`);
  }
  // A function, so a "$" in a label or blurb is never read as a backreference
  return html.replace(pattern, typeof replacement === 'function' ? replacement : () => replacement);
};

const setMeta = (html, attr, key, value) =>
  replaceOnce(
    html,
    new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`),
    (_, open, close) => open + escapeHtml(value) + close,
    `<meta ${attr}="${key}">`,
  );

// Everything in <head> that says which page this is
const setHead = (html, { title, description, path, image, imageAlt }) => {
  const url = SITE + path;
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`, '<title>');
  html = setMeta(html, 'name', 'description', description);
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, (_, open, close) => open + url + close, 'canonical link');
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  if (image) {
    html = setMeta(html, 'property', 'og:image', SITE + image);
    html = setMeta(html, 'property', 'og:image:alt', imageAlt);
    html = setMeta(html, 'name', 'twitter:image', SITE + image);
  }
  return html;
};

const setPage = (html, article) =>
  replaceOnce(html, /<!-- page -->[\s\S]*<!-- \/page -->/, `<!-- page -->\n${article}\n    <!-- /page -->`, 'page marker pair');

const linkList = (items) => {
  const lis = items
    .map(({ href, text }) => `          <li><a class="underline hover:text-white" href="${href}">${escapeHtml(text)}</a></li>`)
    .join('\n');
  return `<ul class="mt-3 space-y-1.5">\n${lis}\n        </ul>`;
};

// The heading a tape page shows; a preset whose label is an abbreviation
// spells itself out with "title"
const heading = (preset) => preset.title ?? preset.label;

const tapeLinks = (except) =>
  linkList(presets.filter((p) => p.slug !== except?.slug).map((p) => ({ href: tapePath(p), text: heading(p) })));

// --- Guides ------------------------------------------------------------------

// A guide file opens with a comment holding "title:" and "description:" lines,
// followed by the article body as HTML
const readGuide = async (file) => {
  const source = await readFile(join(GUIDES_DIR, file), 'utf8');
  const header = source.match(/^<!--([\s\S]*?)-->/);
  const field = (name) => header?.[1].match(new RegExp(`^\\s*${name}:\\s*(.+)$`, 'm'))?.[1].trim();
  const title = field('title');
  const description = field('description');
  if (!title || !description) {
    throw new Error(`build-pages: ${file} needs title: and description: in its opening comment`);
  }
  return { slug: file.replace(/\.html$/, ''), title, description, body: source.slice(header[0].length).trim() };
};

const guides = await Promise.all(
  (await readdir(GUIDES_DIR)).filter((f) => f.endsWith('.html')).sort().map(readGuide),
);

const guideLinks = (except) =>
  linkList(guides.filter((g) => g.slug !== except?.slug).map((g) => ({ href: guidePath(g), text: g.title })));

const guideArticle = (guide) => `    <header class="bg-black px-4 pt-6">
      <div class="max-w-xl mx-auto flex items-center justify-between text-sm">
        <a class="font-bold text-white" href="/">Rock or Pop</a>
        <a class="underline text-white/80 hover:text-white" href="/">Make a tape</a>
      </div>
    </header>
    <article class="bg-black text-white/80 px-4 pt-12 pb-12">
      <div class="guide max-w-xl mx-auto text-[15px] leading-relaxed">
        <h1 class="text-white text-3xl font-bold leading-tight">${escapeHtml(guide.title)}</h1>
${guide.body}

        <h2>More from Rock or Pop</h2>
        ${guideLinks(guide)}
        <p><a href="/">Make a tape from a YouTube playlist</a></p>
      </div>
    </article>`;

// A guide is a document, not a player: drop the app's root and its script
const withoutApp = (html) => {
  html = replaceOnce(html, /\s*<div id="root"><\/div>/, '', '#root');
  return replaceOnce(html, /\s*<script type="module"[^>]*><\/script>/, '', 'app script');
};

const guidePage = (guide) =>
  setPage(
    withoutApp(setHead(template, {
      title: `${guide.title} | Rock or Pop`,
      description: guide.description,
      path: guidePath(guide),
    })),
    guideArticle(guide),
  );

// --- Tapes -------------------------------------------------------------------

const tapeArticle = (preset) => `    <article class="bg-black text-white/80 px-4 pt-16 pb-12">
      <div class="max-w-xl mx-auto text-[15px] leading-relaxed">
        <p class="text-xs uppercase tracking-wider text-white/50">${escapeHtml(preset.section)}</p>
        <h1 class="mt-2 text-white text-3xl font-bold leading-tight">${escapeHtml(heading(preset))}</h1>
        <p class="mt-4">${escapeHtml(preset.blurb)}</p>
        <p class="mt-4">Press play above to listen. To make it yours, open <strong class="text-white font-semibold">Make a tape</strong>, change the label, the cover or the playlist, and share the new link.</p>

        <h2 class="mt-12 text-white text-lg font-bold">More Tapes</h2>
        ${tapeLinks(preset)}

        <p class="mt-12"><a class="underline hover:text-white" href="/">How Rock or Pop works</a></p>
      </div>
    </article>`;

const tapePage = (preset) =>
  setPage(
    setHead(template, {
      title: `${heading(preset)}, a cassette mixtape | Rock or Pop`,
      description: preset.blurb,
      path: tapePath(preset),
      image: ogImagePath(preset),
      imageAlt: `The ${heading(preset)} cassette on Rock or Pop`,
    }),
    tapeArticle(preset),
  );

// --- Write -------------------------------------------------------------------

// Every tape page needs its preview image; a missing one would preview as a
// broken image, so stop here and say how to make it.
for (const preset of presets) {
  try {
    await access(join(DIST, ogImagePath(preset)));
  } catch {
    throw new Error(`build-pages: missing public${ogImagePath(preset)}. Run npm run generate-tape-og.`);
  }
}

const writePage = async (path, html) => {
  const dir = join(DIST, path);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), html);
};

for (const preset of presets) await writePage(tapePath(preset), tapePage(preset));
for (const guide of guides) await writePage(guidePath(guide), guidePage(guide));

let home = replaceOnce(template, /<!-- tapes -->/, tapeLinks(null), 'tapes marker');
home = replaceOnce(home, /<!-- guides -->/, guideLinks(null), 'guides marker');
await writeFile(join(DIST, 'index.html'), home);

// The homepage, tape pages and guides are the only stable URLs. Shared tapes
// live in query strings: user-made, unbounded, and not ours to advertise.
const urls = ['/', ...presets.map(tapePath), ...guides.map(guidePath)];
await writeFile(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`,
);

console.log(`build-pages: ${presets.length} tape pages, ${guides.length} guides, a sitemap of ${urls.length} URLs`);
