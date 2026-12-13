#!/usr/bin/env python3
"""Write the Selah 2027 Word Card web pages (SEL-1340) for ko, en, es and pt-BR.

Run from the repository root:

    python3 tools/build_word_card.py --bible-dir <selah repo>/common/bible

Outputs (commit them):
  selah/word-card/index.html, en/, es/, pt-br/   one static shell per language (own OG tags)
  selah/word-card/data/<lang>.json               the 541 verses of word-card-verses.csv in that
                                                  language's default translation (same mapping as
                                                  the app's BibleTranslation.defaultForLanguage)

The verse list is the app's list (selah repo common/bible/word-card-verses.csv); never edit the
JSON by hand. The QR codes on the PC screen need `uvx segno` (run with --qr; skipped otherwise and
the existing SVGs are kept).
"""
import argparse
import csv
import json
import sqlite3
import subprocess
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'selah' / 'word-card'
ORIGIN = 'https://studio-hevv.com'
BASE = '/selah/word-card/'
ASSET_VERSION = '20261214a'
YEAR = '2027'

# lang -> (html lang, path suffix, og:locale, translation db, books.csv name column)
LOCALES = {
    'ko': ('ko', '', 'ko_KR', 'krv', 'ko_name'),
    'en': ('en', 'en/', 'en_US', 'web', 'en_name'),
    'es': ('es', 'es/', 'es_ES', 'rvr1909', 'es_name'),
    'pt-br': ('pt-BR', 'pt-br/', 'pt_BR', 'blivre', 'pt_BR_name'),
}
OWN_NAME = {'ko': '한국어', 'en': 'English', 'es': 'Español', 'pt-br': 'Português'}

# Attribution the translation's licence requires (selah repo common/bible/LICENSES.md).
# Only translations whose licence requires a credit get one (F-word-card-save-share); WEB and
# RVR1909 are public domain with no required credit, so en and es have none.
ATTRIBUTION = {
    'ko': {
        'page': '성경전서 개역한글판 © 대한성서공회(1961)',
        'image': '성경전서 개역한글판 © 대한성서공회(1961)',
    },
    'pt-br': {
        # BibleTranslation.BLIVRE.license, word for word.
        'page': 'CC BY 4.0 — Todas as Escrituras em português citadas são da Bíblia Livre (BLIVRE), '
                'Copyright © Diego Santos, Mario Sérgio, e Marco Teles, '
                'http://sites.google.com/site/biblialivre/ - fevereiro de 2018. '
                'https://creativecommons.org/licenses/by/4.0/br/',
        # LICENSES.md allows the short name "BLIVRE" where space is short, always with the version date;
        # CC BY 4.0 §3.a.1.A.iv needs the licence URI, which the image travels without the page.
        'image': 'Bíblia Livre (BLIVRE), Copyright © Diego Santos, Mario Sérgio, e Marco Teles - '
                 'fevereiro de 2018 · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/br/',
    },
}

# Wording: selah repo .artifacts/word-card-copy.md "웹 문구" (draft) with the owner's decisions
# ("Word Card" capitalised, es/pt "para {year}"). Keys marked "agent" are not in the draft and were
# added for this page (listed in the PR).
COPY = {
    'ko': {
        'page_title': f'{YEAR}년 말씀 카드 받기 · 셀라',
        'og_title': f'{YEAR}년 말씀 카드 받기 · 셀라',
        'description': f'이름을 쓰고 {YEAR}년 한 해 동안 붙들 말씀을 받아요.',
        'title_before': '', 'title_after': f'님의 {YEAR}년 말씀 카드',
        'name_placeholder': '이름',
        'intro': f'이름을 쓰고 {YEAR}년 한 해 동안 붙들 말씀을 받아요.',
        'receive': '말씀 받기',
        'card_title_name': f'{{name}}님의 {YEAR} 말씀 카드', 'card_title': f'{YEAR} 말씀 카드',
        'save': '저장', 'share': '공유', 'keep': '이 말씀 1년 동안 간직하기',
        'sheet_app_name': '셀라 Selah', 'sheet_app_subtitle': '예배 말씀 노트',
        'sheet_headline': ['나만의 설교 노트 셀라에서', '이 말씀을 1년 동안 간직해요'],
        'sheet_home_label': '셀라 홈',  # agent (Figma W3 label)
        'sheet_intro': '셀라는 들은 말씀을 기록하는 예배 노트예요.',
        'features': [['말씀 카드', '받은 말씀을 홈에 1년 동안'], ['예배 노트', '매주 설교를 차곡차곡 기록'],
                     ['성경 본문', '노트 옆에서 바로 펼쳐 보기'], ['다짐 위젯', '실천 다짐을 홈 화면에서']],
        # agent: owner's W3 list has "설치 뒤 기록하는 법"; no draft string exists.
        'howto': '설치한 뒤 홈의 말씀 카드에서 ‘받은 말씀 기록하기’로 이 말씀({ref})을 고르면 돼요.',
        'store_ios': 'App Store에서 무료로 받기', 'store_android': 'Google Play에서 무료로 받기',
        'close': '닫기',  # agent
        'pc_title': '말씀 카드는 폰에서 받아요', 'pc_qr': '폰 카메라로 QR을 찍으면 바로 열려요.',
        'share_text': f'셀라에서 받은 {YEAR}년 말씀 카드예요.',
        'copied': '링크를 복사했어요',  # agent
        'save_hint': '이미지를 길게 눌러 사진에 저장하세요.',  # agent
        'download': '이미지 내려받기',  # agent
        'name_hint': '이름은 2~10자로 써 주세요.',  # agent
        'image_alt': f'{YEAR} 말씀 카드 이미지',  # agent
        'stage_label': '셀라 마크',  # agent (aria)
    },
    'en': {
        'page_title': f'Get Your {YEAR} Word Card · Selah',
        'og_title': f'Get Your {YEAR} Word Card · Selah',
        'description': f'Enter your name and get a verse to hold on to through {YEAR}.',
        'title_before': '', 'title_after': f"'s {YEAR} Word Card",
        'name_placeholder': 'Name',
        'intro': f'Enter your name and get a verse to hold on to through {YEAR}.',
        'receive': 'Get a Verse',
        'card_title_name': f"{{name}}'s {YEAR} Word Card", 'card_title': f'{YEAR} Word Card',
        'save': 'Save', 'share': 'Share', 'keep': 'Keep This Verse All Year',
        'sheet_app_name': 'Selah', 'sheet_app_subtitle': 'Sermon & Church Notes',
        'sheet_headline': ['Keep this verse all year', 'in Selah, your own sermon notes'],
        'sheet_home_label': 'Selah Home',
        'sheet_intro': 'Selah is a church notes app for writing down the messages you hear.',
        'features': [['Word Card', 'your verse on your home screen all year'],
                     ['Church notes', 'write down every sermon, week by week'],
                     ['Bible passages', 'open them right beside your notes'],
                     ['Commitment widget', 'your commitment on your home screen']],
        'howto': 'After installing, tap the Word Card on the Selah home screen, choose “Record a Verse You Received” and pick {ref}.',
        'store_ios': 'Get It Free on the App Store', 'store_android': 'Get It Free on Google Play',
        'close': 'Close',
        'pc_title': 'Get Your Word Card on Your Phone',
        'pc_qr': "Scan the QR code with your phone's camera to open it.",
        'share_text': f"Here's my {YEAR} Word Card from Selah.",
        'copied': 'Link copied',
        'save_hint': 'Press and hold the image to save it.',
        'download': 'Download Image',
        'name_hint': 'Use 2 to 10 characters for your name.',
        'image_alt': f'{YEAR} Word Card image',
        'stage_label': 'Selah mark',
    },
    'es': {
        'page_title': f'Recibe tu tarjeta de la Palabra para {YEAR} · Selah',
        'og_title': f'Recibe tu tarjeta de la Palabra para {YEAR} · Selah',
        'description': f'Escribe tu nombre y recibe un versículo al cual aferrarte durante {YEAR}.',
        'title_before': 'Tarjeta de la Palabra de ', 'title_after': f' para {YEAR}',
        'name_placeholder': 'Nombre',
        'intro': f'Escribe tu nombre y recibe un versículo al cual aferrarte durante {YEAR}.',
        'receive': 'Recibir un versículo',
        'card_title_name': f'Tarjeta de la Palabra de {{name}} para {YEAR}',
        'card_title': f'Tarjeta de la Palabra para {YEAR}',
        'save': 'Guardar', 'share': 'Compartir', 'keep': 'Guardar este versículo todo el año',
        'sheet_app_name': 'Selah', 'sheet_app_subtitle': 'Notas de Culto',
        'sheet_headline': ['Guarda este versículo todo el año', 'en Selah, tus notas de culto'],
        'sheet_home_label': 'Inicio de Selah',
        'sheet_intro': 'Selah es una app de notas de culto para escribir los mensajes que escuchas.',
        'features': [['Tarjeta de la Palabra', 'tu versículo en la pantalla de inicio todo el año'],
                     ['Notas de culto', 'escribe cada sermón, semana a semana'],
                     ['Pasajes bíblicos', 'ábrelos junto a tus notas'],
                     ['Widget de compromiso', 'tu compromiso en la pantalla de inicio']],
        'howto': 'Después de instalarla, toca la tarjeta de la Palabra en el inicio de Selah, elige “Registrar un versículo recibido” y selecciona {ref}.',
        'store_ios': 'Descárgala gratis en el App Store', 'store_android': 'Descárgala gratis en Google Play',
        'close': 'Cerrar',
        'pc_title': 'Recibe tu tarjeta de la Palabra en el celular',
        'pc_qr': 'Escanea el código QR con la cámara de tu celular para abrirla.',
        'share_text': f'Esta es mi tarjeta de la Palabra para {YEAR}, recibida en Selah.',
        'copied': 'Enlace copiado',
        'save_hint': 'Mantén presionada la imagen para guardarla.',
        'download': 'Descargar imagen',
        'name_hint': 'Escribe un nombre de 2 a 10 caracteres.',
        'image_alt': f'Imagen de la tarjeta de la Palabra para {YEAR}',
        'stage_label': 'Marca de Selah',
    },
    'pt-br': {
        'page_title': f'Receba seu cartão da Palavra para {YEAR} · Selah',
        'og_title': f'Receba seu cartão da Palavra para {YEAR} · Selah',
        'description': f'Escreva seu nome e receba um versículo para se apegar durante {YEAR}.',
        'title_before': 'Cartão da Palavra de ', 'title_after': f' para {YEAR}',
        'name_placeholder': 'Nome',
        'intro': f'Escreva seu nome e receba um versículo para se apegar durante {YEAR}.',
        'receive': 'Receber um versículo',
        'card_title_name': f'Cartão da Palavra de {{name}} para {YEAR}',
        'card_title': f'Cartão da Palavra para {YEAR}',
        'save': 'Salvar', 'share': 'Compartilhar', 'keep': 'Guardar este versículo o ano todo',
        'sheet_app_name': 'Selah', 'sheet_app_subtitle': 'Notas de Culto',
        'sheet_headline': ['Guarde este versículo o ano todo', 'no Selah, suas notas de culto'],
        'sheet_home_label': 'Início do Selah',
        'sheet_intro': 'O Selah é um app de notas de culto para anotar as mensagens que você ouve.',
        'features': [['Cartão da Palavra', 'seu versículo na tela inicial o ano todo'],
                     ['Notas de culto', 'anote cada pregação, semana após semana'],
                     ['Passagens bíblicas', 'abra ao lado das suas notas'],
                     ['Widget de compromisso', 'seu compromisso na tela inicial']],
        'howto': 'Depois de instalar, toque no cartão da Palavra no início do Selah, escolha “Registrar um versículo recebido” e selecione {ref}.',
        'store_ios': 'Baixe grátis na App Store', 'store_android': 'Baixe grátis no Google Play',
        'close': 'Fechar',
        'pc_title': 'Receba seu cartão da Palavra no celular',
        'pc_qr': 'Aponte a câmera do celular para o código QR para abrir.',
        'share_text': f'Este é o meu cartão da Palavra para {YEAR}, recebido no Selah.',
        'copied': 'Link copiado',
        'save_hint': 'Toque e segure a imagem para salvá-la.',
        'download': 'Baixar imagem',
        'name_hint': 'Use de 2 a 10 caracteres no nome.',
        'image_alt': f'Imagem do cartão da Palavra para {YEAR}',
        'stage_label': 'Marca do Selah',
    },
}


def url(lang):
    return ORIGIN + BASE + LOCALES[lang][1]


def build_data(bible_dir):
    verses = list(csv.DictReader(open(bible_dir / 'word-card-verses.csv', encoding='utf-8')))
    books = list(csv.DictReader(open(bible_dir / 'books.csv', encoding='utf-8')))
    order = {b['osis']: int(b['order']) for b in books}
    # Chapter and verse counts drive the mark's arm lengths (F-word-card-mark). Take them from one
    # translation (krv) so the same verse draws the same mark in every language.
    krv = sqlite3.connect(bible_dir / 'bible_krv.db')
    chapters = {osis: krv.execute('select max(chapter) from verses where book_id=?', (osis,)).fetchone()[0]
                for osis in order}
    for lang, (_, _, _, db, col) in LOCALES.items():
        con = sqlite3.connect(bible_dir / f'bible_{db}.db')
        rows = []
        for v in verses:
            osis, ch, vs = v['osis'], int(v['chapter']), int(v['verse'])
            text = con.execute('select text from verses where book_id=? and chapter=? and verse=?',
                               (osis, ch, vs)).fetchone()
            if not text or not text[0].strip():
                raise SystemExit(f'{db}: missing {osis} {ch}:{vs}')
            text = text[0].strip().lstrip('¶').strip()
            vcount = krv.execute('select max(verse) from verses where book_id=? and chapter=?',
                                 (osis, ch)).fetchone()[0]
            rows.append([order[osis], ch, vs, chapters[osis], vcount, text])
        data = {
            'lang': LOCALES[lang][0],
            'translation': db,
            'books': [b[col] for b in sorted(books, key=lambda b: int(b['order']))],
            'verses': rows,
        }
        path = OUT / 'data' / f'{lang}.json'
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
        print(f'{path.relative_to(ROOT)}: {len(rows)} verses ({db})')


def build_qr():
    for lang in LOCALES:
        out = OUT / 'qr' / f'{lang}.svg'
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['uvx', 'segno', '--error', 'M', '--scale', '4', '--border', '2', '--dark', '#1a1a1a',
                        '--light', '#ffffff', '--output', str(out), url(lang) + '?src=wordcard-pc-qr'], check=True)


SELAH_MARK = ('<svg class="mark" viewBox="-10 -10 20 20" aria-hidden="true"><g stroke="currentColor" '
              'stroke-width="2.2" stroke-linecap="round"><path d="M-8 0H8"/><path d="M-4.6 -8.06L4.6 8.06"/>'
              '<path d="M4.6 -8.06L-4.6 8.06"/></g></svg>')


def page(lang):
    hl, suffix, og_locale, _, _ = LOCALES[lang]
    c = COPY[lang]
    e = lambda s: escape(s, quote=True)
    assets = f'{BASE}'
    alternates = '\n'.join(
        f'  <link rel="alternate" hreflang="{LOCALES[l][0]}" href="{url(l)}" />' for l in LOCALES
    ) + f'\n  <link rel="alternate" hreflang="x-default" href="{url("ko")}" />'
    langs = ' · '.join(
        (f'<a href="{BASE}{LOCALES[l][1]}" data-lang="{l}" hreflang="{LOCALES[l][0]}"'
         + (' aria-current="page"' if l == lang else '') + f'>{OWN_NAME[l]}</a>')
        for l in LOCALES)
    attribution = ATTRIBUTION.get(lang)
    attr_html = f'<p class="attribution" id="attribution">{e(attribution["page"])}</p>' if attribution else ''
    config = {
        'lang': lang, 'year': YEAR, 'base': BASE, 'url': url(lang),
        'data': f'{BASE}data/{lang}.json?v={ASSET_VERSION}',
        'attribution': attribution['image'] if attribution else '',
        'copy': c,
    }
    # The ko page is the shared link. Visitors whose browser prefers en/es/pt go to their page
    # (unless they picked a language on this site). Other languages stay on ko (owner: ko default).
    redirect = '' if suffix else f'''
  <script>
    (function () {{
      var target = null;
      try {{ target = localStorage.getItem('selah.wordCard.lang'); }} catch (e) {{}}
      if (!target) {{
        var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ko'];
        for (var i = 0; i < list.length && !target; i++) {{
          var l = String(list[i]).toLowerCase().split('-')[0];
          if (l === 'ko' || l === 'en' || l === 'es') target = l;
          else if (l === 'pt') target = 'pt-br';
        }}
      }}
      if (target && target !== 'ko' && /^(en|es|pt-br)$/.test(target)) location.replace('{BASE}' + target + '/' + location.search);
    }})();
  </script>'''
    config_json = json.dumps(config, ensure_ascii=False).replace('</', '<\\/')
    features = ''.join(f'<li><b>{e(k)}</b><span>{e(v)}</span></li>' for k, v in c['features'])
    return f'''<!DOCTYPE html>
<html lang="{hl}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#111111" media="(prefers-color-scheme: dark)" />
  <title>{e(c['page_title'])}</title>
  <meta name="description" content="{e(c['description'])}" />
  <link rel="canonical" href="{url(lang)}" />
{alternates}
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/selah-32.png" />
  <link rel="apple-touch-icon" href="/assets/icons/selah-apple-touch.png" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Selah" />
  <meta property="og:locale" content="{og_locale}" />
  <meta property="og:title" content="{e(c['og_title'])}" />
  <meta property="og:description" content="{e(c['description'])}" />
  <meta property="og:url" content="{url(lang)}" />
  <meta property="og:image" content="{ORIGIN}/assets/og/selah-word-card.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{e(c['og_title'])}" />
  <meta name="twitter:description" content="{e(c['description'])}" />
  <meta name="twitter:image" content="{ORIGIN}/assets/og/selah-word-card.png" />{redirect}
  <link rel="stylesheet" href="{assets}word-card.css?v={ASSET_VERSION}" />
</head>
<body>
  <div class="app" id="app" data-view="receive">
    <header class="brand">{SELAH_MARK}<span>Selah</span></header>

    <main class="phone" id="phone">
      <p class="card-title" id="cardTitle" aria-live="polite"></p>
      <div class="stage" id="stage" role="img" aria-label="{e(c['stage_label'])}">
        <canvas id="cv" aria-hidden="true"></canvas>
      </div>

      <section class="intro" id="intro">
        <h1 class="name-title"><span>{e(c['title_before'])}</span><input id="name" type="text" inputmode="text" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="10" placeholder="{e(c['name_placeholder'])}" aria-label="{e(c['name_placeholder'])}" /><span>{e(c['title_after'])}</span></h1>
        <p class="intro-text">{e(c['intro'])}</p>
        <p class="name-hint" id="nameHint" role="alert" hidden>{e(c['name_hint'])}</p>
        <div class="bottom">
          <button class="btn primary" id="receive" type="button">{e(c['receive'])}</button>
        </div>
      </section>

      <section class="result" id="result" hidden>
        <div class="readout" id="readout" aria-hidden="true"><span id="rb"></span><span id="rc"></span><span id="rcol"></span><span id="rv"></span><span class="measure" id="rm"></span></div>
        <h2 class="sr-only" id="refText"></h2>
        <p class="verse" id="verse"></p>
        <div class="bottom" id="actions">
          <div class="pair">
            <button class="btn ghost" id="save" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg><span>{e(c['save'])}</span></button>
            <button class="btn ghost" id="share" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7.5h14V12"/></svg><span>{e(c['share'])}</span></button>
          </div>
          <button class="btn primary" id="keep" type="button">{e(c['keep'])}</button>
          {attr_html}
        </div>
      </section>
    </main>

    <section class="pc" id="pc" hidden>
      <canvas id="pcv" aria-hidden="true"></canvas>
      <h1>{e(c['pc_title'])}</h1>
      <p>{e(c['pc_qr'])}</p>
      <img class="qr" src="{BASE}qr/{lang}.svg" width="148" height="148" alt="QR: {url(lang)}" />
    </section>

    <footer class="langs" aria-label="Language">{langs}</footer>
  </div>

  <div class="scrim" id="scrim" hidden></div>
  <section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" hidden>
    <div class="grab" aria-hidden="true"></div>
    <div class="app-row">
      <img src="/assets/icons/selah-256.png" width="52" height="52" alt="" />
      <div><b>{e(c['sheet_app_name'])}</b><small>{e(c['sheet_app_subtitle'])}</small></div>
      <button class="close" id="sheetClose" type="button" aria-label="{e(c['close'])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <h2 id="sheetTitle">{e(c['sheet_headline'][0])}<br />{e(c['sheet_headline'][1])}</h2>
    <div class="home-preview">
      <small>{e(c['sheet_home_label'])}</small>
      <div class="home-card"><div><small id="homeLabel"></small><p id="homeVerse"></p></div><canvas id="homeMark" aria-hidden="true"></canvas></div>
    </div>
    <p class="sheet-intro">{e(c['sheet_intro'])}</p>
    <ul class="features">{features}</ul>
    <p class="howto" id="howto"></p>
    <div class="stores">
      <a class="btn primary" id="storeIos" href="https://apps.apple.com/app/apple-store/id6779875313?pt=128948450&amp;ct=wordcard-2027&amp;mt=8">{e(c['store_ios'])}</a>
      <a class="btn primary" id="storeAndroid" href="https://play.google.com/store/apps/details?id=com.studio_hevv.selah&amp;referrer=utm_source%3Dweb%26utm_medium%3Dword_card%26utm_campaign%3Dwordcard-2027">{e(c['store_android'])}</a>
    </div>
  </section>

  <div class="overlay" id="overlay" role="dialog" aria-modal="true" hidden>
    <img id="overlayImg" alt="{e(c['image_alt'])}" />
    <p>{e(c['save_hint'])}</p>
    <div class="overlay-actions">
      <a class="btn ghost" id="overlayDownload" download="selah-word-card-{YEAR}.png">{e(c['download'])}</a>
      <button class="btn primary" id="overlayClose" type="button">{e(c['close'])}</button>
    </div>
  </div>
  <div class="toast" id="toast" role="status" hidden></div>

  <script id="config" type="application/json">{config_json}</script>
  <script src="{assets}word-card.js?v={ASSET_VERSION}" defer></script>
</body>
</html>
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--bible-dir', type=Path, help='selah repo common/bible (rebuilds data/*.json)')
    ap.add_argument('--qr', action='store_true', help='regenerate qr/*.svg with uvx segno')
    args = ap.parse_args()
    if args.bible_dir:
        build_data(args.bible_dir)
    if args.qr:
        build_qr()
    for lang, (_, suffix, *_rest) in LOCALES.items():
        path = OUT / suffix / 'index.html'
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(page(lang), encoding='utf-8')
        print(path.relative_to(ROOT))


if __name__ == '__main__':
    main()
