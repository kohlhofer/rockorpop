// Runs after `vite build`. Writes a static page per preset tape at
// dist/tapes/<slug>/index.html, fills the homepage's tape list, and writes
// dist/sitemap.xml.
//
// Every page is the built dist/index.html with its own head and article, so
// it loads the same app. Crawlers and link previews, which don't run the app,
// get the tape's own title, description and og:image from the HTML itself;
// the app picks the tape from the /tapes/<slug>/ path.

import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';

const SITE = 'https://rockorpop.com';
const DIST = 'dist';

const presets = JSON.parse(await readFile('src/lib/presets.json', 'utf8'));
const template = await readFile(join(DIST, 'index.html'), 'utf8');

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const pagePath = (preset) => `/tapes/${preset.slug}/`;
const ogImagePath = (preset) => `/og-image/tapes/${preset.slug}.png`;

// Replace one thing in the template, and fail the build if it isn't there:
// a silent miss would ship a tape page with the homepage's metadata.
const replaceOnce = (html, pattern, replacement, what) => {
  const matches = html.match(new RegExp(pattern, 'g'));
  if (!matches || matches.length !== 1) {
    throw new Error(`build-tape-pages: expected one ${what} in dist/index.html, found ${matches ? matches.length : 0}`);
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

const setPage = (html, article) =>
  replaceOnce(html, /<!-- page -->[\s\S]*<!-- \/page -->/, `<!-- page -->\n${article}\n    <!-- /page -->`, 'page marker pair');

const tapeList = (current) => {
  const items = presets
    .filter((p) => p.slug !== current?.slug)
    .map((p) => `          <li><a class="underline hover:text-white" href="${pagePath(p)}">${escapeHtml(heading(p))}</a></li>`)
    .join('\n');
  return `<ul class="mt-3 space-y-1.5">\n${items}\n        </ul>`;
};

const tapeArticle = (preset) => `    <article class="bg-black text-white/80 px-4 pt-16 pb-12">
      <div class="max-w-xl mx-auto text-[15px] leading-relaxed">
        <p class="text-xs uppercase tracking-wider text-white/50">${escapeHtml(preset.section)}</p>
        <h1 class="mt-2 text-white text-3xl font-bold leading-tight">${escapeHtml(heading(preset))}</h1>
        <p class="mt-4">${escapeHtml(preset.blurb)}</p>
        <p class="mt-4">Press play above to listen. To make it yours, open <strong class="text-white font-semibold">Make a tape</strong>, change the label, the cover or the playlist, and share the new link.</p>

        <h2 class="mt-12 text-white text-lg font-bold">More Tapes</h2>
        ${tapeList(preset)}

        <p class="mt-12"><a class="underline hover:text-white" href="/">How Rock or Pop works</a></p>
      </div>
    </article>`;

// The heading a tape page shows; a preset whose label is an abbreviation
// spells itself out with "title"
const heading = (preset) => preset.title ?? preset.label;

const tapePage = (preset) => {
  const title = `${heading(preset)}, a cassette mixtape | Rock or Pop`;
  const url = SITE + pagePath(preset);
  const image = SITE + ogImagePath(preset);
  let html = template;

  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`, '<title>');
  html = setMeta(html, 'name', 'description', preset.blurb);
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, (_, open, close) => open + url + close, 'canonical link');
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', preset.blurb);
  html = setMeta(html, 'property', 'og:image', image);
  html = setMeta(html, 'property', 'og:image:alt', `The ${heading(preset)} cassette on Rock or Pop`);
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', preset.blurb);
  html = setMeta(html, 'name', 'twitter:image', image);

  return setPage(html, tapeArticle(preset));
};

// Every tape page needs its preview image; a missing one would preview as a
// broken image, so stop here and say how to make it.
for (const preset of presets) {
  try {
    await access(join(DIST, ogImagePath(preset)));
  } catch {
    throw new Error(`build-tape-pages: missing public${ogImagePath(preset)}. Run npm run generate-tape-og.`);
  }
}

for (const preset of presets) {
  const dir = join(DIST, 'tapes', preset.slug);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), tapePage(preset));
}

await writeFile(
  join(DIST, 'index.html'),
  replaceOnce(template, /<!-- tapes -->/, tapeList(null), 'tapes marker'),
);

// The homepage and the tape pages are the only stable URLs. Shared tapes
// live in query strings: user-made, unbounded, and not ours to advertise.
const urls = ['/', ...presets.map(pagePath)];
await writeFile(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`,
);

console.log(`build-tape-pages: ${presets.length} tape pages and a sitemap of ${urls.length} URLs`);
