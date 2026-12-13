"""Validate the public HTML contracts crawlers and app visitors consume."""
import json
import subprocess
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote, parse_qs

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://studio-hevv.com'
HOME = {'ko': '/', 'en': '/en/', 'es': '/es/', 'pt-BR': '/pt-br/'}
SELAH_ORIGIN = 'https://selah.studio-hevv.com'
# Selah moved to its own site. Left: old landing URL here, right: its path on selah.studio-hevv.com.
SELAH = {'/selah/': '/', '/selah/en/': '/en/', '/selah/es/': '/es/', '/selah/pt-br/': '/pt-br/'}
SELAH_DOCS = ['privacy', 'terms', 'support', 'delete-account']
# 2027 Word Card web page (SEL-1340), written by tools/build_word_card.py.
WORD_CARD = {'ko': '/selah/word-card/', 'en': '/selah/word-card/en/', 'es': '/selah/word-card/es/',
             'pt-BR': '/selah/word-card/pt-br/'}
CAMERA = {'en': '/receipt-cam/', 'ko': '/receipt-cam/ko/', 'ja': '/receipt-cam/ja/',
          'zh-Hans': '/receipt-cam/zh-hans/', 'zh-Hant': '/receipt-cam/zh-hant/',
          'pt-PT': '/receipt-cam/pt-pt/', 'es': '/receipt-cam/es/'}


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.tags = []
        self.scripts = []
        self._script = None
        file = ROOT / path.lstrip('/') / 'index.html'
        if not file.is_file():
            raise AssertionError(f'Missing public landing URL: {path}')
        self.feed(file.read_text())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == 'script':
            self._script = [attrs, '']

    def handle_data(self, data):
        if self._script is not None:
            self._script[1] += data

    def handle_endtag(self, tag):
        if tag == 'script' and self._script is not None:
            self.scripts.append(self._script)
            self._script = None

    def attrs(self, tag, **where):
        return [a for t, a in self.tags if t == tag and all(a.get(k) == v for k, v in where.items())]

    def apps(self):
        return [json.loads(body) for attrs, body in self.scripts
                if attrs.get('type') == 'application/ld+json'
                and json.loads(body).get('@type') == 'MobileApplication']


class SEOContractTests(unittest.TestCase):
    def check_locales(self, routes, default):
        for lang, path in routes.items():
            with self.subTest(path=path):
                doc = Document(path)
                self.assertEqual(doc.attrs('html')[0]['lang'], lang)
                self.assertEqual(doc.attrs('link', rel='canonical')[0]['href'], ORIGIN + path)
                alternates = {a['hreflang']: a['href'] for a in doc.attrs('link', rel='alternate') if 'hreflang' in a}
                self.assertEqual(alternates, {**{k: ORIGIN + v for k, v in routes.items()}, 'x-default': ORIGIN + default})
                anchors = {a.get('href') for a in doc.attrs('a')}
                for alternate in routes.values():
                    if alternate == path:
                        continue
                    self.assertTrue(alternate in anchors or ORIGIN + alternate in anchors,
                                    f'{path} needs a crawlable language link to {alternate}')
                self.assertTrue(doc.attrs('meta', name='description')[0].get('content'))

    def test_home_language_urls_are_independently_discoverable(self):
        self.check_locales(HOME, '/')

    def test_camera_language_urls_are_independently_discoverable(self):
        self.check_locales(CAMERA, '/receipt-cam/')

    def test_old_selah_landings_send_visitors_to_the_selah_site(self):
        for old, new in SELAH.items():
            with self.subTest(path=old):
                doc = Document(old)
                target = SELAH_ORIGIN + new
                self.assertEqual(doc.attrs('link', rel='canonical')[0]['href'], target)
                self.assertEqual(doc.attrs('meta', **{'http-equiv': 'refresh'})[0]['content'], f'0; url={target}')
                self.assertIn(target, {a.get('href') for a in doc.attrs('a')})

    def test_old_selah_documents_stay_readable_and_name_the_new_address(self):
        """The app and the store listings link to these URLs, so the text stays here; search engines get the new address."""
        for old, new in SELAH.items():
            for name in SELAH_DOCS:
                with self.subTest(path=old + name):
                    doc = Document(f'{old}{name}/')
                    self.assertEqual(doc.attrs('link', rel='canonical')[0]['href'], f'{SELAH_ORIGIN}{new}{name}/')
                    self.assertFalse(doc.attrs('meta', **{'http-equiv': 'refresh'}))
                    text = (ROOT / old.strip('/') / name / 'index.html').read_text()
                    self.assertGreater(len(text), 3000, 'the document body must still be published here')

    def test_home_is_the_generated_page(self):
        # The four home pages are written by tools/build_home.py; a hand edit would be lost on the next run.
        import importlib.util
        spec = importlib.util.spec_from_file_location('build_home', ROOT / 'tools' / 'build_home.py')
        build_home = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(build_home)
        for lang, (_, path, *_rest) in build_home.LOCALES.items():
            with self.subTest(path=path):
                self.assertEqual((ROOT / path.strip('/') / 'index.html').read_text(), build_home.page(lang))

    def test_home_leaves_selah_out_and_makes_no_reward_claims(self):
        # Selah has its own site (selah.studio-hevv.com) and is not shown on the studio home.
        # Mini app one-liners must not promise prizes, points or money.
        banned = ['selah', '셀라', '상금', '포인트', '돈 벌', '현금', 'prize', 'reward', 'cash', 'points',
                  'premio', 'prêmio', 'puntos', 'pontos', 'dinero', 'dinheiro']
        for path in HOME.values():
            with self.subTest(path=path):
                text = (ROOT / path.lstrip('/') / 'index.html').read_text().lower()
                for word in banned:
                    self.assertNotIn(word, text)

    def test_home_social_image_and_icons_exist(self):
        for path in [*HOME.values(), '/brand/']:
            with self.subTest(path=path):
                doc = Document(path)
                image = doc.attrs('meta', property='og:image')[0]['content']
                self.assertTrue(image.startswith(ORIGIN + '/'))
                self.assertTrue((ROOT / image[len(ORIGIN) + 1:]).is_file(), f'{path}: missing og:image {image}')

    def test_camera_download_buttons_open_the_current_app(self):
        for path in ['/', *CAMERA.values()]:
            with self.subTest(path=path):
                links = [a['href'] for a in Document(path).attrs('a') if 'apps.apple.com' in a.get('href', '')]
                self.assertTrue(any('id6793950109' in u for u in links))
                self.assertFalse(any('id6742352829' in u for u in links))

    def test_app_schema_identifies_both_install_destinations(self):
        for path in [*CAMERA.values(), '/biblical-dict/']:
            with self.subTest(path=path):
                app = Document(path).apps()[0]
                for key in ['installUrl', 'downloadUrl']:
                    self.assertIn(key, app)
                    urls = app[key]
                    if isinstance(urls, str):
                        urls = [urls]
                    self.assertTrue(any('apps.apple.com' in u for u in urls))
                    self.assertTrue(any('play.google.com' in u for u in urls))
                self.assertIn(app['applicationCategory'], ['LifestyleApplication', 'MultimediaApplication', 'ReferenceApplication'])
                if path.startswith('/receipt-cam/'):
                    self.assertEqual(app['name'], 'Receipt Roll')

    def test_dictionary_schema_does_not_claim_paid_app_is_free(self):
        doc = Document('/biblical-dict/')
        faq = [json.loads(body) for attrs, body in doc.scripts
               if attrs.get('type') == 'application/ld+json' and json.loads(body).get('@type') == 'FAQPage']
        for schema in faq:
            for item in schema['mainEntity']:
                if item['name'] == '무료인가요?':
                    answer = item['acceptedAnswer']['text']
                    self.assertNotIn('모든 기능을 무료', answer)
                    self.assertIn('유료', answer)

    def test_sitemap_includes_every_landing_language(self):
        tree = ET.parse(ROOT / 'sitemap.xml')
        ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        urls = {v.text for v in tree.findall('s:url/s:loc', ns)}
        for path in [*HOME.values(), *CAMERA.values(), '/biblical-dict/']:
            self.assertIn(ORIGIN + path, urls)
        self.assertFalse([u for u in urls if '/selah/' in u], 'Selah pages are listed in the Selah site\'s own sitemap')

    def test_camera_document_links_preserve_the_selected_language(self):
        for lang, path in CAMERA.items():
            with self.subTest(path=path):
                for anchor in Document(path).attrs('a'):
                    url = urlsplit(anchor.get('href', ''))
                    if url.path in ['/receipt-cam/terms/', '/receipt-cam/privacy/', '/receipt-cam/support/']:
                        self.assertEqual(parse_qs(url.query).get('lang'), [lang])

    def test_camera_document_language_query_overrides_browser_language(self):
        runner = """
const vm = require('node:vm');
const fs = require('node:fs');
const input = JSON.parse(fs.readFileSync(0,'utf8'));
let results = [];
for (const item of input) {
 const select = {value:'',addEventListener:()=>{}};
 const heading = {textContent:''};
 const document = {documentElement:{lang:'en'},title:'',
   getElementById:id=>id==='lang-select'?select:heading,querySelectorAll:()=>[]};
 const location = {search:'?lang='+item.lang};
 const context = {document,URLSearchParams,location,window:{location},navigator:{language:'en-US'}};
 for (const script of item.scripts) vm.runInNewContext(script,context);
 results.push({path:item.path,want:item.want,got:document.documentElement.lang,selected:select.value});
}
process.stdout.write(JSON.stringify(results));
"""
        cases = []
        for path in ['/receipt-cam/privacy/', '/receipt-cam/terms/', '/receipt-cam/support/']:
            scripts = [body for attrs, body in Document(path).scripts if not attrs.get('type') and not attrs.get('src')]
            for lang in CAMERA:
                cases.append({'path': path, 'lang': lang, 'want': lang, 'scripts': scripts})
            cases.extend({'path': path, 'lang': lang, 'want': want, 'scripts': scripts}
                         for lang, want in [('pt', 'pt-PT'), ('invalid', 'en'), ('__proto__', 'en')])
        result = subprocess.run(['node', '-e', runner], input=json.dumps(cases), text=True, capture_output=True, check=True)
        for item in json.loads(result.stdout):
            with self.subTest(path=item['path'], want=item['want']):
                self.assertEqual(item['got'], item['want'])
                self.assertEqual(item['selected'], item['want'])

    def test_selah_share_download_page_stays_out_of_search_and_tags_both_stores(self):
        doc = Document('/selah/app/')
        self.assertEqual(doc.attrs('meta', name='robots')[0]['content'], 'noindex')
        self.assertEqual(doc.attrs('meta', property='og:title')[0]['content'], '셀라: 나만의 예배 노트')
        self.assertTrue(doc.attrs('meta', property='og:description')[0]['content'])
        self.assertEqual(doc.attrs('meta', property='og:image')[0]['content'], ORIGIN + '/assets/og/selah.png')
        ios = doc.attrs('a', id='ios')[0]['href']
        android = doc.attrs('a', id='android')[0]['href']
        self.assertIn('id6779875313', ios)
        self.assertEqual(parse_qs(urlsplit(ios).query)['ct'], ['share-note-image'])
        referrer = parse_qs(urlsplit(android).query)['referrer'][0]
        self.assertIn('utm_source=share', referrer)
        self.assertIn('com.studio_hevv.selah', android)
        locs = ET.parse(ROOT / 'sitemap.xml').getroot().itertext()
        self.assertFalse(any('/selah/app' in loc for loc in locs))

    def test_landing_links_and_assets_resolve_in_published_tree(self):
        paths = set([*HOME.values(), *SELAH, *CAMERA.values(), *WORD_CARD.values(), '/biblical-dict/', '/selah/app/', '/brand/'])
        for path in paths:
            with self.subTest(path=path):
                for tag, attrs in Document(path).tags:
                    keys = ['src', 'href', 'srcset', 'data-src'] if tag in ['a', 'link', 'script', 'img', 'source'] else []
                    for key in keys:
                        url = attrs.get(key, '').split(' ')[0]
                        parsed = urlsplit(url)
                        if not url or parsed.scheme or parsed.netloc or not parsed.path:
                            continue
                        target = ROOT / unquote(parsed.path).lstrip('/') if parsed.path.startswith('/') else ROOT / path.lstrip('/') / unquote(parsed.path)
                        if target.is_dir():
                            target = target / 'index.html'
                        self.assertTrue(target.is_file(), f'{path}: broken {tag} {key}: {url}')

    def test_word_card_language_urls_are_independently_discoverable(self):
        self.check_locales(WORD_CARD, '/selah/word-card/')

    def test_word_card_pages_have_their_own_preview_and_tag_both_stores(self):
        titles = set()
        for lang, path in WORD_CARD.items():
            with self.subTest(path=path):
                doc = Document(path)
                title = doc.attrs('meta', property='og:title')[0]['content']
                titles.add(title)
                self.assertTrue(doc.attrs('meta', property='og:description')[0]['content'])
                self.assertEqual(doc.attrs('meta', property='og:url')[0]['content'], ORIGIN + path)
                image = doc.attrs('meta', property='og:image')[0]['content']
                self.assertTrue((ROOT / urlsplit(image).path.lstrip('/')).is_file())
                ios = doc.attrs('a', id='storeIos')[0]['href']
                android = doc.attrs('a', id='storeAndroid')[0]['href']
                self.assertIn('id6779875313', ios)
                self.assertEqual(parse_qs(urlsplit(ios).query)['ct'], ['wordcard-2027'])
                self.assertIn('utm_campaign=wordcard-2027', parse_qs(urlsplit(android).query)['referrer'][0])
        self.assertEqual(len(titles), len(WORD_CARD), 'each language needs its own link preview title')
        locs = ET.parse(ROOT / 'sitemap.xml').getroot().itertext()
        self.assertFalse(any('/selah/word-card' in loc for loc in locs))

    def test_word_card_verse_data_matches_in_every_language(self):
        rows = {}
        for name in ['ko', 'en', 'es', 'pt-br']:
            data = json.loads((ROOT / 'selah' / 'word-card' / 'data' / f'{name}.json').read_text())
            self.assertEqual(len(data['books']), 66)
            rows[name] = [tuple(r[:5]) for r in data['verses']]
            self.assertTrue(all(r[5].strip() and not r[5].startswith('¶') for r in data['verses']))
        self.assertEqual(len(rows['ko']), 541)
        self.assertTrue(all(rows[name] == rows['ko'] for name in rows))


if __name__ == '__main__':
    unittest.main()
