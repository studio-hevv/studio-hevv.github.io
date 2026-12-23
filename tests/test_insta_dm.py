"""Validate the published Insta DM web app in insta-dm/ (built from apps/insta-dm)."""
import re
import unittest
import xml.etree.ElementTree as ET

from test_seo import ORIGIN, ROOT, Document

APP = ROOT / 'insta-dm'
PAGES = ['/insta-dm/', '/insta-dm/terms/', '/insta-dm/privacy/']


class InstaDmTests(unittest.TestCase):
    def test_pages_are_readable_without_javascript_and_name_their_address(self):
        for path in PAGES:
            with self.subTest(path=path):
                doc = Document(path)
                self.assertEqual(doc.attrs('link', rel='canonical')[0]['href'], ORIGIN + path)
                self.assertIn('Meta', (APP / path.removeprefix('/insta-dm/') / 'index.html').read_text())

    def test_landing_answers_the_search_queries_in_html(self):
        text = (APP / 'index.html').read_text()
        for query in ['인스타 DM 분석', '인스타 디엠 분석', '디엠 분석', '인스타 대화 분석']:
            self.assertIn(query, text)
        doc = Document('/insta-dm/')
        self.assertTrue(doc.attrs('meta', name='description')[0]['content'])
        image = doc.attrs('meta', property='og:image')[0]['content']
        self.assertTrue((ROOT / image.removeprefix(ORIGIN + '/')).is_file())
        locs = [e.text for e in ET.parse(ROOT / 'sitemap.xml').getroot().iter() if e.tag.endswith('loc')]
        self.assertIn(ORIGIN + '/insta-dm/', locs)

    def test_no_third_party_scripts_and_local_assets_resolve(self):
        for path in PAGES:
            with self.subTest(path=path):
                doc = Document(path)
                policy = doc.attrs('meta', **{'http-equiv': 'Content-Security-Policy'})[0]['content']
                self.assertIn("default-src 'self'", policy)
                for attrs, _ in doc.scripts:
                    if 'src' in attrs:
                        self.assertTrue(attrs['src'].startswith('/insta-dm/assets/'), attrs['src'])
                for tag, attrs in doc.tags:
                    url = attrs.get('src') or (attrs.get('href') if tag == 'link' else None)
                    if url and url.startswith('/'):
                        self.assertTrue((ROOT / url.lstrip('/')).is_file(), url)

    def test_only_the_measurement_frame_may_reach_google(self):
        config = (ROOT / 'apps/insta-dm/src/config.ts').read_text()
        measurement_id = re.search(r"GA_MEASUREMENT_ID: string = '([^']*)'", config).group(1)
        # 앱 페이지만 동의 후 AI 해석을 부르는 주소 하나를 연다. 약관·처리방침은 아무 데도 못 보낸다.
        server = re.search(r"AI_SERVER_URL = '([^']+)'", config).group(1)
        for path in PAGES:
            with self.subTest(path=path):
                policy = Document(path).attrs('meta', **{'http-equiv': 'Content-Security-Policy'})[0]['content']
                connect = [rule.strip() for rule in policy.split(';') if rule.strip().startswith('connect-src')]
                self.assertEqual(connect, [f'connect-src {server}' if path == '/insta-dm/' else "connect-src 'none'"])
                self.assertNotIn('google', policy)
        frame = Document('/insta-dm/ga/')
        policy = frame.attrs('meta', **{'http-equiv': 'Content-Security-Policy'})[0]['content']
        self.assertIn("default-src 'none'", policy)
        self.assertEqual('googletagmanager' in policy, bool(measurement_id))
        self.assertEqual(frame.attrs('meta', name='robots')[0]['content'], 'noindex')
        for attrs, _ in frame.scripts:
            self.assertTrue((ROOT / attrs['src'].lstrip('/')).is_file())
        privacy = (APP / 'privacy/index.html').read_text()
        self.assertEqual('Google Analytics' in privacy, bool(measurement_id), 'rebuild after changing the ID')

    def test_github_pages_publishes_every_built_file(self):
        # Jekyll drops files whose names start with "_" or ".".
        self.assertFalse([p for p in APP.rglob('*') if p.name.startswith(('_', '.'))])
        self.assertIn('- apps', (ROOT / '_config.yml').read_text())

    def test_app_source_never_parses_strings_as_html_or_logs_them(self):
        for source in (ROOT / 'apps/insta-dm/src').rglob('*.ts'):
            if source.name.endswith('.test.ts'):  # not shipped; flow.test.ts loads index.html into jsdom
                continue
            with self.subTest(source=source.name):
                self.assertIsNone(re.search(r'innerHTML|outerHTML|insertAdjacentHTML|setHTML|createContextualFragment|DOMParser|srcdoc|document\.write|\beval\(|new Function|console\.', source.read_text()))

    def test_old_terms_address_still_redirects(self):
        self.assertIn('/insta-dm/terms/', (ROOT / 'terms/insta-dm.html').read_text())


if __name__ == '__main__':
    unittest.main()
