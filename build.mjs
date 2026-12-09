// Générateur du site : lit config.json et content/*.md, écrit le site dans dist/.
// Écrire un article : ajouter content/<slug>.md (en-tête entre --- puis le texte en Markdown).
// Lien Amazon dans un article : [texte](amazon:mots clés de recherche) — le tag affilié vient de config.json.
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

const cfg = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const OUT = 'dist';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
if (fs.existsSync('public')) fs.cpSync('public', OUT, { recursive: true });

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const amazon = (q) => `https://www.amazon.fr/s?k=${encodeURIComponent(q)}${cfg.amazonTag ? `&tag=${encodeURIComponent(cfg.amazonTag)}` : ''}`;
const fmtDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

// ── lecture des articles
function parse(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`En-tête manquant : ${file}`);
  const meta = {};
  let key = null;
  for (const line of m[1].split('\n')) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && key) { (meta[key] ||= []).push(item[1].trim()); continue; }
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) { key = kv[1]; meta[key] = kv[2] === '' ? [] : kv[2].trim().replace(/^"(.*)"$/, '$1'); }
  }
  // les espaces dans amazon:… ne sont pas permis dans un lien Markdown : on les encode
  const body = m[2].replace(/\]\(amazon:([^)]*)\)/g, (_, q) => `](amazon:${encodeURIComponent(q.trim())})`);
  return { slug: path.basename(file, '.md'), ...meta, body };
}
const posts = fs.readdirSync('content').filter((f) => f.endsWith('.md')).map((f) => parse(path.join('content', f)))
  .filter((p) => !p.draft || p.draft === 'false')
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

// liens amazon: → recherche Amazon avec le tag, marqués comme sponsorisés
const renderer = new marked.Renderer();
const baseLink = renderer.link.bind(renderer);
renderer.link = function (token) {
  if (token.href?.startsWith('amazon:')) {
    const text = this.parser.parseInline(token.tokens);
    return `<a class="amz" href="${esc(amazon(decodeURIComponent(token.href.slice(7))))}" target="_blank" rel="sponsored nofollow noopener">${text}</a>`;
  }
  return baseLink(token);
};
marked.use({ renderer });

// ── gabarit
const nav = (cfg.nav || []).map(([l, h]) => `<a href="${h}">${esc(l)}</a>`).join('');
function page({ title, description, canonical, body, type = 'website' }) {
  const t = title ? `${title} — ${cfg.siteName}` : `${cfg.siteName} — ${cfg.tagline}`;
  return `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(description || cfg.description)}">
<link rel="canonical" href="${cfg.url}${canonical}">
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(description || cfg.description)}"><meta property="og:type" content="${type}"><meta property="og:url" content="${cfg.url}${canonical}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=${cfg.displayFont || 'Archivo:wdth,wght@125,800'}&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
<style>:root{--accent:${cfg.accent}}</style>
</head><body>
<header class="top"><div class="wrap"><a class="logo" href="/">${esc(cfg.siteName)}</a><nav>${nav}</nav></div></header>
<main>${body}</main>
<footer class="foot"><div class="wrap">
${cfg.disclosure ? `<p class="disc">${esc(cfg.disclosure)}</p>` : ''}
<p>© ${new Date().getFullYear()} ${esc(cfg.siteName)} · <a href="/a-propos/">À propos</a> · <a href="/mentions-legales/">Mentions légales</a></p>
</div></footer>
</body></html>`;
}
const write = (rel, html) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

const cta = cfg.cta ? `<aside class="cta"><div><b>${esc(cfg.cta.title)}</b><p>${esc(cfg.cta.text)}</p></div>${cfg.cta.url ? `<a href="${cfg.cta.url}">${esc(cfg.cta.button)} →</a>` : `<span class="soon">${esc(cfg.cta.button)}</span>`}</aside>` : '';

// ── articles
for (const p of posts) {
  const products = (p.products || []).map((s) => { const [name, query, note] = s.split('|').map((x) => x.trim()); return { name, query: query || name, note }; });
  const pick = products.length ? `<section class="pick"><h2>${esc(cfg.pickTitle || 'Notre sélection')}</h2><div class="pick-grid">${products.map((x) => `
    <div class="prod"><b>${esc(x.name)}</b>${x.note ? `<p>${esc(x.note)}</p>` : ''}<a href="${esc(amazon(x.query))}" target="_blank" rel="sponsored nofollow noopener">Voir le prix sur Amazon</a></div>`).join('')}</div></section>` : '';
  const body = `<article class="wrap post">
    <a class="back" href="/">← Tous les ${esc(cfg.itemsName || 'articles')}</a>
    ${p.category ? `<span class="cat">${esc(p.category)}</span>` : ''}
    <h1>${esc(p.title)}</h1>
    <p class="lead">${esc(p.description)}</p>
    <p class="meta">${p.date ? `Mis à jour le ${fmtDate(p.date)}` : ''}${p.readtime ? ` · ${esc(p.readtime)} de lecture` : ''}</p>
    ${p.tldr ? `<div class="tldr"><b>En bref</b><p>${esc(p.tldr)}</p></div>` : ''}
    <div class="prose">${marked.parse(p.body)}</div>
    ${pick}
    ${cta}
  </article>`;
  write(`${p.slug}/index.html`, page({ title: p.title, description: p.description, canonical: `/${p.slug}/`, body, type: 'article' }));
}

// ── accueil
const cats = [...new Set(posts.map((p) => p.category).filter(Boolean))];
const card = (p) => `<a class="card" href="/${p.slug}/" data-cat="${esc(p.category || '')}"><span class="cat">${esc(p.category || '')}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span class="more">Lire →</span></a>`;
write('index.html', page({ canonical: '/', body: `
  <section class="hero wrap"><span class="k">${esc(cfg.kicker || '')}</span><h1>${cfg.heroTitle}</h1><p>${esc(cfg.heroText)}</p></section>
  <section class="wrap list">
    ${cats.length > 1 ? `<div class="chips"><button class="on" data-f="">Tout</button>${cats.map((c) => `<button data-f="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    <div class="grid">${posts.map(card).join('') || '<p>Premiers articles très bientôt.</p>'}</div>
  </section>
  ${cta ? `<section class="wrap">${cta}</section>` : ''}
  <script>document.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.chips button').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('.card').forEach(c=>c.hidden=!!b.dataset.f&&c.dataset.cat!==b.dataset.f)})</script>` }));

// ── pages fixes
for (const [slug, title] of [['a-propos', 'À propos'], ['mentions-legales', 'Mentions légales']]) {
  const f = `pages/${slug}.md`;
  if (fs.existsSync(f)) write(`${slug}/index.html`, page({ title, canonical: `/${slug}/`, body: `<article class="wrap post"><h1>${title}</h1><div class="prose">${marked.parse(fs.readFileSync(f, 'utf8'))}</div></article>` }));
}
write('404.html', page({ title: 'Page introuvable', canonical: '/404', body: `<section class="hero wrap"><h1>Page introuvable</h1><p><a href="/">Retour à l’accueil</a></p></section>` }));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${cfg.url}/</loc></url>\n${posts.map((p) => `<url><loc>${cfg.url}/${p.slug}/</loc>${p.date ? `<lastmod>${p.date}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${cfg.url}/sitemap.xml\n`);
console.log(`${posts.length} article(s) → dist/`);
