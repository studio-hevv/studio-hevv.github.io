#!/usr/bin/env python3
"""Build the studio home in four languages: /, /en/, /es/, /pt-br/.

    python3 tools/build_home.py

Copy lives in tools/home_locales.json. Selah has its own site, so its entry links to
selah.studio-hevv.com instead of a page here.
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://studio-hevv.com'
SELAH = 'https://selah.studio-hevv.com'
PATHS = {'ko': '/', 'en': '/en/', 'es': '/es/', 'pt-BR': '/pt-br/'}
NAMES = {'ko': '한국어', 'en': 'English', 'es': 'Español', 'pt-BR': 'Português'}
OG_LOCALE = {'ko': 'ko_KR', 'en': 'en_US', 'es': 'es_ES', 'pt-BR': 'pt_BR'}
FONT = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css'
EXTRA = {
    'ko': {'apps': '앱', 'selah_kicker': '예배 말씀 노트', 'selah_cta': '셀라 사이트 보기', 'contact': '문의'},
    'en': {'apps': 'Apps', 'selah_kicker': 'Sermon & church notes', 'selah_cta': 'Visit the Selah site', 'contact': 'Contact'},
    'es': {'apps': 'Apps', 'selah_kicker': 'Notas de culto', 'selah_cta': 'Ver el sitio de Selah', 'contact': 'Contacto'},
    'pt-BR': {'apps': 'Apps', 'selah_kicker': 'Notas de culto', 'selah_cta': 'Ver o site do Selah', 'contact': 'Contato'},
}
VISUALS = [
    None,
    ('/assets/icons/receipt-cam.png', 1024, 1024),
    ('/assets/icons/biblical-dict.png', 512, 512),
    ('/assets/thumbnails/space-goldrush.png', 144, 72),
    ('/assets/og/insta-dm.png', 144, 72),
    ('/assets/og/gender-reveal.png', 144, 72),
]
MARK = ('<svg class="mark" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="7.8" aria-hidden="true">'
        '<path d="M0 50H100M25 6.7 75 93.3M75 6.7 25 93.3"/></svg>')
e = html.escape


def links(product):
    out = ''
    for href, text, korean_only in product['links']:
        external = href.startswith('http')
        label = f'{product["name"]} {text}'
        out += (f'<a href="{e(href)}" aria-label="{e(label)}"' + (' hreflang="ko"' if korean_only else '')
                + (' rel="noopener"' if external else '') + f'>{e(text)}</a>')
    return f'<div class="links">{out}</div>'


def page(locale, t):
    x = EXTRA[locale]
    path = PATHS[locale]
    selah_home = SELAH + path
    selah, apps, toss = t['products'][0], t['products'][1:3], t['products'][3:]
    selah = dict(selah, links=selah['links'][:2] + [
        (selah_home + 'terms/', selah['links'][2][1], False), (selah_home + 'privacy/', selah['links'][3][1], False)])
    alternates = ''.join(f'  <link rel="alternate" hreflang="{l}" href="{ORIGIN}{p}">\n' for l, p in PATHS.items())
    org = {
        '@context': 'https://schema.org', '@type': 'Organization', 'name': 'Studio HEVV', 'alternateName': '스튜디오 헤브',
        'url': ORIGIN + '/', 'email': 'contact@studio-hevv.com', 'description': t['description'],
        'makesOffer': [{'@type': 'Offer', 'itemOffered': {
            '@type': 'MobileApplication' if i < 3 else 'WebApplication', 'name': p['name'],
            'url': selah_home if i == 0 else (p['href'] if p['href'].startswith('http') else ORIGIN + p['href'])}}
            for i, p in enumerate(t['products'])],
    }
    lang_links = ''.join(
        f'<a href="{PATHS[l]}" lang="{l}" hreflang="{l}"' + (' aria-current="page"' if l == locale else '') + f'>{NAMES[l]}</a>'
        for l in PATHS)

    def card(product, visual, alt, cls):
        src, w, h = visual
        return (f'<li class="card {cls}"><a class="card-visual" href="{e(product["href"])}" tabindex="-1" aria-hidden="true">'
                f'<img src="{src}" alt="" loading="lazy" width="{w}" height="{h}"></a>'
                f'<div class="card-body"><h3><a href="{e(product["href"])}">{e(product["name"])}</a></h3>'
                f'<p>{e(product["desc"])}</p>{links(product)}</div></li>')

    app_cards = ''.join(card(p, VISUALS[i + 1], t['alts'][i], 'app') for i, p in enumerate(apps))
    toss_cards = ''.join(card(p, VISUALS[i + 3], t['alts'][i + 2], 'mini') for i, p in enumerate(toss))

    return f'''<!doctype html>
<html lang="{locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">
  <title>{e(t["title"])}</title>
  <meta name="description" content="{e(t["description"])}">
  <link rel="canonical" href="{ORIGIN}{path}">
{alternates}  <link rel="alternate" hreflang="x-default" href="{ORIGIN}/">
  <meta name="theme-color" content="#F8F8F6" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121211" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Studio HEVV">
  <meta property="og:locale" content="{OG_LOCALE[locale]}">
  <meta property="og:title" content="{e(t["title"])}">
  <meta property="og:description" content="{e(t["description"])}">
  <meta property="og:url" content="{ORIGIN}{path}">
  <meta property="og:image" content="{ORIGIN}/assets/og/selah.png">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>
  <link rel="stylesheet" href="/home.css?v=1">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="{FONT}" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="{FONT}"></noscript>
</head>
<body>
  <a class="skip" href="#main">{e(t["skip"])}</a>
  <header class="header wrap">
    <a class="wordmark" href="{path}" aria-label="{e(t["home_label"])}">Studio HEVV</a>
    <nav aria-label="{e(t["nav_label"])}"><a href="#products">{e(t["nav_products"])}</a><a href="/policies.html">{e(t["nav_policies"])}</a><a href="mailto:contact@studio-hevv.com">{x["contact"]}</a></nav>
  </header>
  <main id="main">
    <section class="intro wrap" aria-labelledby="intro-title">
      <h1 id="intro-title">{e(t["h1"])}</h1>
      <p>{e(t["intro"])}</p>
    </section>

    <section class="wrap" id="products" aria-labelledby="products-title">
      <div class="section-head"><h2 id="products-title" lang="en">What we build</h2><p>{e(t["products_intro"])}</p></div>

      <article class="feature">
        <a class="feature-visual" href="{selah_home}" tabindex="-1" aria-hidden="true">{MARK}<span>Selah</span></a>
        <div class="feature-body">
          <p class="kicker">{x["selah_kicker"]} · iPhone · iPad · Android</p>
          <h3><a href="{selah_home}">{e(selah["name"])}</a></h3>
          <p>{e(selah["desc"])}</p>
          <a class="button" href="{selah_home}">{x["selah_cta"]} <span aria-hidden="true">↗</span></a>
          {links(selah)}
        </div>
      </article>

      <h2 class="label">{x["apps"]}</h2>
      <ul class="cards apps">{app_cards}</ul>

      <h2 class="label" id="toss-title">{e(t["toss_title"])}</h2>
      <ul class="cards minis">{toss_cards}</ul>
    </section>

    <section class="wrap documents" aria-labelledby="documents-title">
      <h2 id="documents-title">{e(t["docs_title"])}</h2>
      <a href="/policies.html">{e(t["docs_link"])} <span aria-hidden="true">↗</span></a>
    </section>
  </main>
  <footer class="footer wrap">
    <a class="mail" href="mailto:contact@studio-hevv.com">contact@studio-hevv.com</a>
    <div class="footer-meta"><span>© 2026 Studio HEVV</span><nav aria-label="{e(t["languages_label"])}">{lang_links}</nav></div>
  </footer>
</body>
</html>
'''


def main():
    locales = json.loads((ROOT / 'tools' / 'home_locales.json').read_text())
    for locale, path in PATHS.items():
        target = ROOT / path.strip('/') / 'index.html'
        target.write_text(page(locale, locales[locale]))
    print('built', len(PATHS), 'home pages')


if __name__ == '__main__':
    main()
