#!/usr/bin/env python3
"""Write the four home pages (ko, en, es, pt-BR) from one set of content.

Run from the repository root:  python3 tools/build_home.py

The pages are plain static HTML; this script only keeps the four languages in
step. Edit the content below, run it, and commit the generated index.html files.
After changing any wording, also run tools/build_font.py so the font file holds
every character the pages use.
"""
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://studio-hevv.com'
ASSET_VERSION = '20261211'
EMAIL = 'contact@studio-hevv.com'
CURRENT = ' aria-current="page"'
HREFLANG_KO = ' hreflang="ko"'

# lang code -> (html lang, URL path, og:locale, short label, own name)
LOCALES = {
    'ko': ('ko', '/', 'ko_KR', 'KO', '한국어'),
    'en': ('en', '/en/', 'en_US', 'EN', 'English'),
    'es': ('es', '/es/', 'es_ES', 'ES', 'Español'),
    'pt': ('pt-BR', '/pt-br/', 'pt_BR', 'PT', 'Português'),
}

CATEGORIES = {
    'social': {'ko': '소셜', 'en': 'Social', 'es': 'Social', 'pt': 'Social'},
    'hobby': {'ko': '취미', 'en': 'Hobby', 'es': 'Ocio', 'pt': 'Hobby'},
    'daily': {'ko': '일상', 'en': 'Everyday', 'es': 'Día a día', 'pt': 'Dia a dia'},
    'health': {'ko': '건강', 'en': 'Health', 'es': 'Salud', 'pt': 'Saúde'},
    'fun': {'ko': '콘텐츠', 'en': 'Fun', 'es': 'Diversión', 'pt': 'Diversão'},
    'family': {'ko': '가족', 'en': 'Family', 'es': 'Familia', 'pt': 'Família'},
    'learning': {'ko': '교육', 'en': 'Learning', 'es': 'Aprendizaje', 'pt': 'Aprendizado'},
    'food': {'ko': '음식', 'en': 'Food', 'es': 'Comida', 'pt': 'Comida'},
}

# Mini apps that are live in the Toss app, newest first.
# Source: Apps in Toss console (status LIVE, title, English title, first release date), 2026-12-10.
# `link` is the share link the app itself hands out; leave it None when there is no confirmed link.
# One-line descriptions must not promise prizes, points or money.
APPS = [
    {'slug': 'diary-letter', 'ko': '한 줄 일기 편지', 'en': 'One Line Diary', 'category': 'daily',
     'released': '2026-12', 'link': None, 'screen': True,
     'desc': {'ko': '매일 한 줄 쓰면 AI가 편지를 써요',
              'en': 'Write one line a day and AI writes you a letter.',
              'es': 'Escribe una línea al día y la IA te escribe una carta.',
              'pt': 'Escreva uma linha por dia e a IA escreve uma carta para você.'}},
    {'slug': 'manito', 'ko': '마니또', 'en': 'Manito', 'category': 'social',
     'released': '2026-12', 'link': None, 'screen': True,
     'desc': {'ko': '비밀 친구에게 마음을 전해요',
              'en': 'Send kind words to your secret friend.',
              'es': 'Envía mensajes de cariño a tu amigo secreto.',
              'pt': 'Mande mensagens de carinho ao seu amigo secreto.'}},
    {'slug': 'samhaengsi', 'ko': '삼행시 백일장', 'en': 'Samhaengsi', 'category': 'hobby',
     'released': '2026-12', 'link': None, 'screen': True,
     'desc': {'ko': '매일 열리는 삼행시 글짓기 대회',
              'en': 'A daily contest of three-line acrostic poems.',
              'es': 'Un concurso diario de acrósticos de tres versos.',
              'pt': 'Um concurso diário de acrósticos de três versos.'}},
    {'slug': 'ddabongdochi', 'ko': '따봉도치', 'en': 'Ddabongdochi', 'category': 'fun',
     'released': '2026-08', 'link': None, 'screen': False,
     'desc': {'ko': '오늘의 행운을 알려주는 따봉도치',
              'en': 'A thumbs-up hedgehog with your luck for today.',
              'es': 'Un erizo con el pulgar arriba que te cuenta tu suerte de hoy.',
              'pt': 'Um ouriço de joinha que conta a sua sorte de hoje.'}},
    {'slug': 'gender-reveal', 'ko': '온라인 젠더리빌', 'en': 'Gender Reveal', 'category': 'family',
     'released': '2026-07', 'link': 'https://minion.toss.im/L0puUEuy', 'screen': True,
     'desc': {'ko': '우리 아기 젠더리빌 초대장 만들기',
              'en': 'Make a gender reveal invitation for your baby.',
              'es': 'Crea una invitación para revelar el sexo de tu bebé.',
              'pt': 'Crie um convite de revelação do sexo do bebê.'}},
    {'slug': 'pn-mania', 'ko': '평냉마니아', 'en': 'Naengmyeon Mania', 'category': 'food',
     'released': '2026-07', 'link': None, 'screen': True,
     'desc': {'ko': '나의 평양냉면 덕력은 상위 몇 프로?',
              'en': 'How big a Pyongyang naengmyeon fan are you?',
              'es': '¿Qué tan fan eres del naengmyeon de Pionyang?',
              'pt': 'O quanto você é fã do naengmyeon de Pyongyang?'}},
    {'slug': 'phone-kkabwa', 'ko': '내폰까봐', 'en': 'Phone Xposed', 'category': 'social',
     'released': '2026-06', 'link': 'https://minion.toss.im/l6wcL8Ie', 'screen': True,
     'desc': {'ko': '폰 홈화면이 알려주는 내 진짜 모습',
              'en': 'What your home screen says about the real you.',
              'es': 'Lo que tu pantalla de inicio dice de ti.',
              'pt': 'O que a sua tela inicial diz sobre você.'}},
    {'slug': 'onestroke', 'ko': '한붓 그리기', 'en': 'One Stroke', 'category': 'learning',
     'released': '2026-06', 'link': 'https://minion.toss.im/fSffmFlz', 'screen': False,
     'desc': {'ko': '모든 선을 한 번에 잇는 한붓 그리기 퍼즐',
              'en': 'Puzzles where you draw every line in one stroke.',
              'es': 'Puzles en los que dibujas todas las líneas de un solo trazo.',
              'pt': 'Quebra-cabeças de desenhar todas as linhas em um só traço.'}},
    {'slug': 'space-goldrush', 'ko': '우주 황금 모으기', 'en': 'Space Goldrush', 'category': 'daily',
     'released': '2026-05', 'link': 'https://minion.toss.im/VopskHmr', 'screen': False,
     'desc': {'ko': '우주선을 띄워 우주 황금을 모으는 방치형 앱',
              'en': 'An idle app where your rocket gathers space gold.',
              'es': 'Una app idle en la que tu cohete recoge oro espacial.',
              'pt': 'Um app idle em que seu foguete coleta ouro espacial.'}},
    {'slug': 'my-type', 'ko': '이상형 확률 계산기', 'en': 'My Type', 'category': 'social',
     'released': '2026-05', 'link': None, 'screen': False,
     'desc': {'ko': '내 이상형이 실존할 확률은?',
              'en': 'What are the odds your ideal type really exists?',
              'es': '¿Qué probabilidad hay de que tu tipo ideal exista?',
              'pt': 'Qual a chance de o seu tipo ideal existir de verdade?'}},
    {'slug': 'wish-paper-crane', 'ko': '소원 종이학 접기', 'en': 'Wish Paper Crane', 'category': 'hobby',
     'released': '2026-05', 'link': None, 'screen': False,
     'desc': {'ko': '종이학 100마리 접고 소원 빌어요',
              'en': 'Fold 100 paper cranes and make a wish.',
              'es': 'Dobla 100 grullas de papel y pide un deseo.',
              'pt': 'Dobre 100 tsurus de papel e faça um pedido.'}},
    {'slug': 'quick-shower', 'ko': '오늘의 샤워', 'en': 'Quick Shower', 'category': 'health',
     'released': '2026-04', 'link': None, 'screen': False,
     'desc': {'ko': '목표 시간을 정해 씻는 샤워 타이머',
              'en': 'A shower timer with a goal time.',
              'es': 'Un temporizador de ducha con tiempo objetivo.',
              'pt': 'Um timer de banho com tempo-alvo.'}},
]

# Apps sold in the stores rather than inside the Toss app.
PRODUCTS = [
    {'icon': '/assets/icons/receipt-cam.png',
     'name': {'ko': 'Receipt Roll', 'en': 'Receipt Roll', 'es': 'Receipt Roll', 'pt': 'Receipt Roll'},
     'page': {'ko': '/receipt-cam/ko/', 'en': '/receipt-cam/', 'es': '/receipt-cam/es/', 'pt': '/receipt-cam/pt-pt/'},
     'desc': {'ko': '찍은 순간을 감열지 영수증 이미지로 남기는 레트로 감성 카메라 앱.',
              'en': 'A retro camera app that turns your photos into thermal receipt images on screen, ready to save to your photo album.',
              'es': 'Una app de cámara retro que convierte tus fotos en imágenes de recibos térmicos en pantalla, para que puedas guardarlas en tu álbum de fotos.',
              'pt': 'Um app de câmera retrô que transforma suas fotos em imagens de recibos térmicos na tela, para salvar no álbum de fotos.'},
     'app_store': 'https://apps.apple.com/app/id6793950109',
     'google_play': 'https://play.google.com/store/apps/details?id=com.studio_hevv.receipt_cam',
     'terms': {'ko': '/receipt-cam/terms/?lang=ko', 'en': '/receipt-cam/terms/?lang=en',
               'es': '/receipt-cam/terms/?lang=es', 'pt': '/receipt-cam/terms/?lang=pt-PT'},
     'privacy': {'ko': '/receipt-cam/privacy/?lang=ko', 'en': '/receipt-cam/privacy/?lang=en',
                 'es': '/receipt-cam/privacy/?lang=es', 'pt': '/receipt-cam/privacy/?lang=pt-PT'},
     'docs_korean_only': False},
    {'icon': '/assets/icons/biblical-dict.png',
     'name': {'ko': '성경 원어 사전', 'en': 'Biblical Dictionary',
              'es': 'Diccionario bíblico de idiomas originales', 'pt': 'Dicionário bíblico de línguas originais'},
     'page': {'ko': '/biblical-dict/', 'en': '/biblical-dict/', 'es': '/biblical-dict/', 'pt': '/biblical-dict/'},
     'desc': {'ko': '히브리어·헬라어 스트롱 원어 사전 및 형태소 본문 검색.',
              'en': 'A Hebrew and Greek Strong’s dictionary with morphological text search.',
              'es': 'Un diccionario Strong de hebreo y griego con búsqueda morfológica en el texto.',
              'pt': 'Um dicionário Strong de hebraico e grego com busca morfológica no texto.'},
     'app_store': 'https://apps.apple.com/app/apple-store/id6785055025',
     'google_play': 'https://play.google.com/store/apps/details?id=com.studio_hevv.biblical_dict',
     'terms': None,
     'privacy': {'ko': '/biblical-dict/privacy/', 'en': '/biblical-dict/privacy/',
                 'es': '/biblical-dict/privacy/', 'pt': '/biblical-dict/privacy/'},
     'docs_korean_only': True},
]

TEXT = {
    'ko': {
        'title': 'Studio HEVV — 토스 안에서 돌아가는 작고 세심한 미니앱',
        'description': 'Studio HEVV(스튜디오 헤브)는 토스 앱 안에서 바로 열리는 작고 세심한 미니앱을 만드는 스튜디오입니다. 한 줄 일기 편지, 마니또, 삼행시 백일장 등 미니앱 {count}개와 Receipt Roll, 성경 원어 사전을 만듭니다.',
        'skip': '본문으로 건너뛰기',
        'home_label': 'Studio HEVV 홈',
        'nav_label': '주 메뉴', 'lang_label': '언어',
        'nav_apps': '미니앱', 'nav_how': '만드는 방식', 'nav_contact': '문의',
        'eyebrow': '미니앱 스튜디오',
        'h1': ['토스 안에서 돌아가는', '작고 세심한 미니앱을 만듭니다.'],
        'lead': 'Studio HEVV는 토스 앱 안에서 바로 열리는 작은 앱을 만드는 스튜디오예요. 작게 만들고, 두 번 확인합니다.',
        'cta': '미니앱 {count}개 보기',
        'stage_label': '미니앱 화면 미리보기',
        'screen_alt': '{name} 화면',
        'prev': '이전 화면', 'next': '다음 화면', 'pause': '자동 넘김 멈추기', 'play': '자동 넘김 켜기',
        'apps_label': '미니앱', 'apps_title': '지금 토스 앱 안에서 열리는 미니앱',
        'apps_note': '따로 설치하지 않고 토스 앱 안에서 바로 열려요. 링크가 없는 앱은 토스 앱에서 이름으로 검색해 보세요.',
        'apps_order': '최근 출시순',
        'col_no': 'No.', 'col_app': '미니앱', 'col_desc': '한 줄 소개', 'col_category': '분류', 'col_released': '출시',
        'open': '토스에서 열기', 'open_label': '{name} 토스에서 열기',
        'how_label': '만드는 방식', 'how_title': '작게 만들고, 두 번 확인합니다.',
        'how': [('작게', '한 앱은 한 가지 일만 해요. 설명 없이도 바로 쓸 수 있는 크기로 만듭니다.'),
                ('세심하게', '버튼 하나, 문장 하나를 두 번씩 확인해요. 화면이 작을수록 작은 차이가 크게 보이니까요.'),
                ('꾸준히', '내놓은 뒤에도 계속 고치고 다듬어요. 쓰는 분들의 의견이 다음 수정이 됩니다.')],
        'more_label': '토스 밖에서', 'more_title': '스토어에서 받는 앱도 만들어요.',
        'terms': '이용약관', 'privacy': '개인정보 처리방침', 'korean_only': '',
        'store_label': '{name} {store}', 'terms_label': '{name} 이용약관', 'privacy_label': '{name} 개인정보 처리방침',
        'contact_label': '문의', 'contact_title': '메일로 이야기해요.',
        'contact_note': '제안, 제휴, 앱에 대한 의견 모두 반가워요.',
        'copy': '주소 복사', 'copied': '복사했어요', 'copy_failed': '복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.',
        'policies': '약관 및 정책', 'brand': '브랜드', 'footer_label': '바닥글',
    },
    'en': {
        'title': 'Studio HEVV — Small, careful mini apps inside the Toss app',
        'description': 'Studio HEVV is a studio that makes small, careful mini apps that open right inside the Toss app in Korea: {count} mini apps including One Line Diary, Manito and Samhaengsi, plus Receipt Roll and Biblical Dictionary.',
        'skip': 'Skip to content',
        'home_label': 'Studio HEVV home',
        'nav_label': 'Main menu', 'lang_label': 'Language',
        'nav_apps': 'Mini apps', 'nav_how': 'How we work', 'nav_contact': 'Contact',
        'eyebrow': 'Mini app studio',
        'h1': ['Small, careful mini apps', 'that live inside the Toss app.'],
        'lead': 'Studio HEVV makes small apps that open right inside Toss, the Korean finance app. We keep them small and check them twice.',
        'cta': 'See all {count} mini apps',
        'stage_label': 'Mini app screen preview',
        'screen_alt': '{name} screen',
        'prev': 'Previous screen', 'next': 'Next screen', 'pause': 'Pause auto-advance', 'play': 'Start auto-advance',
        'apps_label': 'Mini apps', 'apps_title': 'Mini apps open inside the Toss app right now',
        'apps_note': 'They open inside the Toss app with nothing extra to install, and are in Korean. Where there is no link, search for the app by its Korean name in the Toss app.',
        'apps_order': 'Newest first',
        'col_no': 'No.', 'col_app': 'Mini app', 'col_desc': 'In one line', 'col_category': 'Category', 'col_released': 'Released',
        'open': 'Open in Toss', 'open_label': 'Open {name} in Toss',
        'how_label': 'How we work', 'how_title': 'Keep it small. Check it twice.',
        'how': [('Small', 'One app does one thing. We size it so you can use it right away, with no explanation.'),
                ('Careful', 'We check every button and every sentence twice. The smaller the screen, the more a small difference shows.'),
                ('Steady', 'We keep fixing and polishing after launch. What people tell us becomes the next change.')],
        'more_label': 'Outside Toss', 'more_title': 'We also make apps you get from the stores.',
        'terms': 'Terms of service', 'privacy': 'Privacy policy', 'korean_only': ' (Korean)',
        'store_label': '{name} on {store}', 'terms_label': '{name} terms of service', 'privacy_label': '{name} privacy policy',
        'contact_label': 'Contact', 'contact_title': 'Talk to us by email.',
        'contact_note': 'Proposals, partnerships and thoughts on our apps are all welcome.',
        'copy': 'Copy address', 'copied': 'Copied', 'copy_failed': 'Could not copy. Press and hold the address to copy it.',
        'policies': 'Terms & policies', 'brand': 'Brand', 'footer_label': 'Footer',
    },
    'es': {
        'title': 'Studio HEVV — Miniapps pequeñas y cuidadas dentro de la app Toss',
        'description': 'Studio HEVV es un estudio que crea miniapps pequeñas y cuidadas que se abren dentro de la app Toss en Corea: {count} miniapps, entre ellas One Line Diary, Manito y Samhaengsi, además de Receipt Roll y el Diccionario bíblico.',
        'skip': 'Saltar al contenido',
        'home_label': 'Inicio de Studio HEVV',
        'nav_label': 'Menú principal', 'lang_label': 'Idioma',
        'nav_apps': 'Miniapps', 'nav_how': 'Cómo trabajamos', 'nav_contact': 'Contacto',
        'eyebrow': 'Estudio de miniapps',
        'h1': ['Miniapps pequeñas y cuidadas', 'que viven dentro de la app Toss.'],
        'lead': 'Studio HEVV crea apps pequeñas que se abren dentro de Toss, la app financiera coreana. Las hacemos pequeñas y las revisamos dos veces.',
        'cta': 'Ver las {count} miniapps',
        'stage_label': 'Vista previa de pantallas de miniapps',
        'screen_alt': 'Pantalla de {name}',
        'prev': 'Pantalla anterior', 'next': 'Pantalla siguiente', 'pause': 'Pausar el avance automático', 'play': 'Activar el avance automático',
        'apps_label': 'Miniapps', 'apps_title': 'Miniapps abiertas ahora dentro de la app Toss',
        'apps_note': 'Se abren dentro de la app Toss sin instalar nada más y están en coreano. Si una app no tiene enlace, búscala por su nombre coreano en la app Toss.',
        'apps_order': 'Las más recientes primero',
        'col_no': 'N.º', 'col_app': 'Miniapp', 'col_desc': 'En una línea', 'col_category': 'Categoría', 'col_released': 'Lanzamiento',
        'open': 'Abrir en Toss', 'open_label': 'Abrir {name} en Toss',
        'how_label': 'Cómo trabajamos', 'how_title': 'Hazlo pequeño. Revísalo dos veces.',
        'how': [('Pequeño', 'Cada app hace una sola cosa. La dejamos en un tamaño que se usa al instante, sin explicaciones.'),
                ('Cuidado', 'Revisamos dos veces cada botón y cada frase. Cuanto más pequeña es la pantalla, más se nota una pequeña diferencia.'),
                ('Constante', 'Seguimos corrigiendo y puliendo después del lanzamiento. Lo que nos cuentan se convierte en el siguiente cambio.')],
        'more_label': 'Fuera de Toss', 'more_title': 'También hacemos apps que se descargan de las tiendas.',
        'terms': 'Términos del servicio', 'privacy': 'Política de privacidad', 'korean_only': ' (coreano)',
        'store_label': '{name} en {store}', 'terms_label': 'Términos del servicio de {name}', 'privacy_label': 'Política de privacidad de {name}',
        'contact_label': 'Contacto', 'contact_title': 'Hablemos por correo.',
        'contact_note': 'Propuestas, colaboraciones y opiniones sobre nuestras apps: todo es bienvenido.',
        'copy': 'Copiar dirección', 'copied': 'Copiada', 'copy_failed': 'No se pudo copiar. Mantén pulsada la dirección para copiarla.',
        'policies': 'Términos y políticas', 'brand': 'Marca', 'footer_label': 'Pie de página',
    },
    'pt': {
        'title': 'Studio HEVV — Miniapps pequenos e caprichados dentro do app Toss',
        'description': 'O Studio HEVV é um estúdio que cria miniapps pequenos e caprichados que abrem dentro do app Toss na Coreia: {count} miniapps, entre eles One Line Diary, Manito e Samhaengsi, além do Receipt Roll e do Dicionário bíblico.',
        'skip': 'Pular para o conteúdo',
        'home_label': 'Início do Studio HEVV',
        'nav_label': 'Menu principal', 'lang_label': 'Idioma',
        'nav_apps': 'Miniapps', 'nav_how': 'Como trabalhamos', 'nav_contact': 'Contato',
        'eyebrow': 'Estúdio de miniapps',
        'h1': ['Miniapps pequenos e caprichados', 'que vivem dentro do app Toss.'],
        'lead': 'O Studio HEVV cria apps pequenos que abrem dentro do Toss, o app financeiro coreano. Fazemos pequeno e conferimos duas vezes.',
        'cta': 'Ver os {count} miniapps',
        'stage_label': 'Prévia das telas dos miniapps',
        'screen_alt': 'Tela do {name}',
        'prev': 'Tela anterior', 'next': 'Próxima tela', 'pause': 'Pausar o avanço automático', 'play': 'Ativar o avanço automático',
        'apps_label': 'Miniapps', 'apps_title': 'Miniapps abertos agora dentro do app Toss',
        'apps_note': 'Eles abrem dentro do app Toss sem instalar mais nada e estão em coreano. Se um app não tiver link, procure pelo nome em coreano no app Toss.',
        'apps_order': 'Mais recentes primeiro',
        'col_no': 'N.º', 'col_app': 'Miniapp', 'col_desc': 'Em uma linha', 'col_category': 'Categoria', 'col_released': 'Lançamento',
        'open': 'Abrir no Toss', 'open_label': 'Abrir {name} no Toss',
        'how_label': 'Como trabalhamos', 'how_title': 'Faça pequeno. Confira duas vezes.',
        'how': [('Pequeno', 'Cada app faz uma coisa só. Deixamos em um tamanho que dá para usar na hora, sem explicação.'),
                ('Caprichado', 'Conferimos duas vezes cada botão e cada frase. Quanto menor a tela, mais uma pequena diferença aparece.'),
                ('Constante', 'Continuamos corrigindo e polindo depois do lançamento. O que as pessoas nos contam vira a próxima mudança.')],
        'more_label': 'Fora do Toss', 'more_title': 'Também fazemos apps para baixar nas lojas.',
        'terms': 'Termos de serviço', 'privacy': 'Política de privacidade', 'korean_only': ' (coreano)',
        'store_label': '{name} na {store}', 'terms_label': 'Termos de serviço do {name}', 'privacy_label': 'Política de privacidade do {name}',
        'contact_label': 'Contato', 'contact_title': 'Fale com a gente por e-mail.',
        'contact_note': 'Propostas, parcerias e opiniões sobre nossos apps são bem-vindas.',
        'copy': 'Copiar endereço', 'copied': 'Copiado', 'copy_failed': 'Não foi possível copiar. Toque e segure o endereço para copiar.',
        'policies': 'Termos e políticas', 'brand': 'Marca', 'footer_label': 'Rodapé',
    },
}


def e(value):
    return escape(str(value), quote=True)


def app_name(app, lang):
    """Visible name. Outside Korean the English title leads and the Korean name follows."""
    if lang == 'ko':
        return e(app['ko'])
    return f'{e(app["en"])} <span class="row__native" lang="ko">{e(app["ko"])}</span>'


def plain_name(app, lang):
    return app['ko'] if lang == 'ko' else app['en']


def logo(name, width, height, alt, cls=''):
    """A logo from brand/logo/, swapping to its dark file in dark mode."""
    attr = f' class="{cls}"' if cls else ''
    return (f'<picture{attr}><source srcset="/brand/logo/{name}-dark.svg" media="(prefers-color-scheme: dark)">'
            f'<img src="/brand/logo/{name}.svg" width="{width}" height="{height}" alt="{e(alt)}"></picture>')


def head(lang, t, count):
    html_lang, path, og_locale, _, _ = LOCALES[lang]
    description = t['description'].format(count=count)
    alternates = ''.join(
        f'  <link rel="alternate" hreflang="{LOCALES[code][0]}" href="{ORIGIN}{LOCALES[code][1]}">\n' for code in LOCALES)
    schema = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        'name': 'Studio HEVV',
        'alternateName': '스튜디오 헤브',
        'url': f'{ORIGIN}/',
        'logo': f'{ORIGIN}/brand/social/profile-1080.png',
        'email': EMAIL,
        'description': description,
        'makesOffer': [
            {'@type': 'Offer', 'itemOffered': {'@type': 'MobileApplication', 'name': product['name'][lang],
                                              'url': ORIGIN + product['page'][lang]}}
            for product in PRODUCTS
        ],
    }
    first_screen = next(app for app in APPS if app['screen'])
    return f'''<!doctype html>
<html lang="{html_lang}" data-page-language="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{e(t['title'])}</title>
  <meta name="description" content="{e(description)}">
  <meta name="theme-color" content="#F7F7F5" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#141414" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="/brand/social/apple-touch-icon.png">
  <link rel="canonical" href="{ORIGIN}{path}">
{alternates}  <link rel="alternate" hreflang="x-default" href="{ORIGIN}/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Studio HEVV">
  <meta property="og:locale" content="{og_locale}">
  <meta property="og:title" content="{e(t['title'])}">
  <meta property="og:description" content="{e(description)}">
  <meta property="og:url" content="{ORIGIN}{path}">
  <meta property="og:image" content="{ORIGIN}/brand/social/og-1200x630.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Studio HEVV">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preload" href="/brand/fonts/hevv-text.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/miniapps/{first_screen['slug']}/screen-1.webp" as="image" type="image/webp" fetchpriority="high">
  <link rel="stylesheet" href="/brand/tokens.css?v={ASSET_VERSION}">
  <link rel="stylesheet" href="/home.css?v={ASSET_VERSION}">
  <script>document.documentElement.className = 'js';</script>
  <script src="/locale.js?v=seo-20261030" defer></script>
  <script src="/home.js?v={ASSET_VERSION}" defer></script>
  <script type="application/ld+json">
{json.dumps(schema, ensure_ascii=False, indent=2)}
  </script>
</head>
'''


def header(lang, t):
    path = LOCALES[lang][1]
    languages = ''.join(
        f'<a href="{route}" lang="{html_lang}" hreflang="{html_lang}"'
        f'{CURRENT if code == lang else ""}>{label}<span class="visually-hidden"> {e(name)}</span></a>'
        for code, (html_lang, route, _, label, name) in LOCALES.items())
    return f'''  <a class="skip" href="#main">{e(t['skip'])}</a>
  <header class="site-header wrap">
    <a class="site-header__logo" href="{path}" aria-label="{e(t['home_label'])}">{logo('hevv-lockup', 117, 16, '')}</a>
    <nav class="site-nav" aria-label="{e(t['nav_label'])}"><a href="#apps">{e(t['nav_apps'])}</a><a href="#how">{e(t['nav_how'])}</a><a href="#contact">{e(t['nav_contact'])}</a></nav>
    <nav class="lang" aria-label="{e(t['lang_label'])}">{languages}</nav>
  </header>
'''


def hero(lang, t, count):
    screens = [app for app in APPS if app['screen']]
    slides = []
    for index, app in enumerate(screens):
        name = plain_name(app, lang)
        src = f'/assets/miniapps/{app["slug"]}/screen-1.webp'
        alt = e(t['screen_alt'].format(name=name))
        if index == 0:
            slides.append(f'<img class="is-active" src="{src}" alt="{alt}" width="560" height="923" '
                          f'fetchpriority="high" decoding="async" data-name="{e(name)}">')
        else:   # later screens load just before they are shown (home.js)
            slides.append(f'<img data-src="{src}" alt="{alt}" width="560" height="923" decoding="async" '
                          f'data-name="{e(name)}" aria-hidden="true">')
    total = len(screens)
    first = e(plain_name(screens[0], lang))
    lines = ''.join(f'<span class="hero__line">{e(line)}</span> ' for line in t['h1']).strip()
    return f'''    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="hero__text">
        <p class="eyebrow">{e(t['eyebrow'])}</p>
        <h1 id="hero-title">{lines}</h1>
        <p class="hero__lead">{e(t['lead'])}</p>
        <p class="hero__cta"><a class="arrow-link" href="#apps">{e(t['cta'].format(count=count))} <span aria-hidden="true">↓</span></a></p>
      </div>
      <figure class="stage" data-stage data-label-pause="{e(t['pause'])}" data-label-play="{e(t['play'])}" aria-label="{e(t['stage_label'])}">
        <div class="device"><div class="device__screen">
          {(chr(10) + '          ').join(slides)}
        </div></div>
        <p class="stage__meter" aria-hidden="true"><span class="stage__progress"><span></span></span><span class="stage__count"><span data-stage-index>01</span> / {total:02d}</span></p>
        <figcaption class="stage__bar">
          <span class="stage__name" data-stage-name>{first}</span>
          <span class="stage__controls">
            <button type="button" data-stage-prev aria-label="{e(t['prev'])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>
            <button type="button" data-stage-toggle aria-label="{e(t['pause'])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="icon-pause" d="M9.5 7v10M14.5 7v10"/><path class="icon-play" d="M9.5 7v10l8-5z"/></svg></button>
            <button type="button" data-stage-next aria-label="{e(t['next'])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg></button>
          </span>
        </figcaption>
      </figure>
    </section>
'''


def apps_section(lang, t, count):
    rows = []
    for number, app in enumerate(APPS, start=1):
        name = plain_name(app, lang)
        year, month = app['released'].split('-')
        link = ''
        if app['link']:
            link = (f'<a class="row__open" href="{app["link"]}" rel="noopener" '
                    f'aria-label="{e(t["open_label"].format(name=name))}">'
                    f'<span class="row__open-text">{e(t["open"])}</span> <span aria-hidden="true">↗</span></a>')
        rows.append(f'''          <li class="row{' row--link' if app['link'] else ''}" data-reveal>
            <span class="row__no" aria-hidden="true">{number:02d}</span>
            <img class="row__icon" src="/assets/miniapps/{app['slug']}/icon.webp" alt="" width="40" height="40" loading="lazy" decoding="async">
            <h3 class="row__name">{app_name(app, lang)}</h3>
            <p class="row__desc">{e(app['desc'][lang])}</p>
            <p class="row__meta"><span class="row__category">{e(CATEGORIES[app['category']][lang])}</span><time class="row__date" datetime="{app['released']}">{year}.{month}</time></p>
            {link}
          </li>''')
    return f'''    <section class="section wrap" id="apps" aria-labelledby="apps-title">
      <p class="label" data-reveal><span>{e(t['apps_label'])}</span><span>{count:02d}</span></p>
      <div class="section__head" data-reveal>
        <h2 id="apps-title">{e(t['apps_title'])}</h2>
        <p>{e(t['apps_note'])}</p>
      </div>
      <div class="index">
        <p class="index__head" aria-hidden="true"><span>{e(t['col_no'])}</span><span>{e(t['col_app'])}</span><span>{e(t['col_desc'])}</span><span>{e(t['col_category'])}</span><span>{e(t['col_released'])}</span><span>{e(t['apps_order'])}</span></p>
        <ol class="index__list">
{chr(10).join(rows)}
        </ol>
      </div>
    </section>
'''


def how_section(t):
    items = ''.join(
        f'''
        <li data-reveal><span class="how__no" aria-hidden="true">{number:02d}</span><h3>{e(title)}</h3><p>{e(body)}</p></li>'''
        for number, (title, body) in enumerate(t['how'], start=1))
    return f'''    <section class="section wrap" id="how" aria-labelledby="how-title">
      <p class="label" data-reveal><span>{e(t['how_label'])}</span></p>
      <div class="statement" data-reveal>
        <h2 id="how-title">{e(t['how_title'])}</h2>
        <span class="statement__mark" aria-hidden="true"></span>
      </div>
      <ol class="how">{items}
      </ol>
    </section>
'''


def more_section(lang, t):
    rows = []
    for product in PRODUCTS:
        name = product['name'][lang]
        suffix = t['korean_only'] if product['docs_korean_only'] else ''
        docs = []
        if product['terms']:
            docs.append(f'<a href="{e(product["terms"][lang])}" aria-label="{e(t["terms_label"].format(name=name))}">{e(t["terms"])}</a>')
        docs.append(f'<a href="{e(product["privacy"][lang])}" aria-label="{e(t["privacy_label"].format(name=name) + suffix)}"'
                    f'{HREFLANG_KO if suffix else ""}>{e(t["privacy"] + suffix)}</a>')
        rows.append(f'''          <li class="row row--product" data-reveal>
            <img class="row__icon" src="{product['icon']}" alt="" width="40" height="40" loading="lazy" decoding="async">
            <h3 class="row__name"><a href="{product['page'][lang]}">{e(name)}</a></h3>
            <p class="row__desc">{e(product['desc'][lang])}</p>
            <p class="row__stores"><a href="{e(product['app_store'])}" rel="noopener" aria-label="{e(t['store_label'].format(name=name, store='App Store'))}">App Store <span aria-hidden="true">↗</span></a><a href="{e(product['google_play'])}" rel="noopener" aria-label="{e(t['store_label'].format(name=name, store='Google Play'))}">Google Play <span aria-hidden="true">↗</span></a></p>
            <p class="row__docs">{''.join(docs)}</p>
          </li>''')
    return f'''    <section class="section wrap" id="more" aria-labelledby="more-title">
      <p class="label" data-reveal><span>{e(t['more_label'])}</span><span>{len(PRODUCTS):02d}</span></p>
      <div class="section__head" data-reveal>
        <h2 id="more-title">{e(t['more_title'])}</h2>
      </div>
      <ul class="index__list index__list--products">
{chr(10).join(rows)}
      </ul>
    </section>
'''


def contact_section(t):
    return f'''    <section class="section wrap" id="contact" aria-labelledby="contact-title">
      <p class="label" data-reveal><span>{e(t['contact_label'])}</span><span class="mark" aria-hidden="true"></span></p>
      <div class="contact" data-reveal>
        <h2 id="contact-title">{e(t['contact_title'])}</h2>
        <p class="contact__note">{e(t['contact_note'])}</p>
        <p class="contact__mail"><a href="mailto:{EMAIL}">{EMAIL}</a></p>
        <p class="contact__copy"><button type="button" class="text-button" data-copy="{EMAIL}" data-copied="{e(t['copied'])}" data-copy-failed="{e(t['copy_failed'])}">{e(t['copy'])}</button><span class="contact__status" role="status" data-copy-status></span></p>
      </div>
    </section>
'''


def footer(lang, t):
    languages = ''.join(
        f'<a href="{route}" lang="{html_lang}" hreflang="{html_lang}"{CURRENT if code == lang else ""}>{e(name)}</a>'
        for code, (html_lang, route, _, _, name) in LOCALES.items())
    return f'''  <footer class="site-footer wrap">
    <div class="site-footer__row">
      {logo('hevv-mark', 26, 21, '', 'site-footer__mark')}
      <nav class="site-footer__links" aria-label="{e(t['footer_label'])}"><a href="/policies.html">{e(t['policies'])}</a><a href="/brand/">{e(t['brand'])}</a><a href="mailto:{EMAIL}">{EMAIL}</a></nav>
    </div>
    <div class="site-footer__row site-footer__row--meta">
      <span>© 2026 Studio HEVV</span>
      <nav class="site-footer__lang" aria-label="{e(t['lang_label'])}">{languages}</nav>
    </div>
  </footer>
'''


def page(lang):
    t = TEXT[lang]
    count = len(APPS)
    return (head(lang, t, count) + '<body>\n' + header(lang, t) + '  <main id="main">\n'
            + hero(lang, t, count) + apps_section(lang, t, count) + how_section(t)
            + more_section(lang, t) + contact_section(t) + '  </main>\n' + footer(lang, t) + '</body>\n</html>\n')


def main():
    for lang, (_, path, *_rest) in LOCALES.items():
        target = ROOT / path.strip('/') / 'index.html'
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(page(lang))
        print('wrote', target.relative_to(ROOT))


if __name__ == '__main__':
    main()
