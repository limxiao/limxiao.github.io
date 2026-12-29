"""Static pages, feed and public artifacts for the Notes collection."""
from html import escape
import json
from pathlib import Path
import shutil
from urllib.parse import quote
from xml.etree import ElementTree as ET

import notes_share
from notes_content import Article, LANGUAGES, load_notes, read_note

SITE = 'https://limxiao.github.io/'
SUMMARY = '数学・言語学・計算機科学・人工知能・物理学のノート。'
AI_ONLY = 'AI-only'
ATOM = 'http://www.w3.org/2005/Atom'
SITEMAP = 'http://www.sitemaps.org/schemas/sitemap/0.9'
HEADING_PREVIEW = 'notes/heading-designs/'
HEADING_PREVIEW_CSS = 'scripts/notes/heading-previews.css'
HEADING_DESIGNS = (
    ('古典的な段落見出し', '種別・番号・題名を本文の冒頭に続ける。'),
    ('英文と和文の二段', '小さな英語の種別を上に、和文の見出しを下に置く。'),
    ('中央見出し', '種別と題名を中央に揃え、余白で区切る。'),
    ('欄外の見出し', '主欄内の左端に種別と番号を寄せ、題名と本文の左端を揃える。'),
    ('上端の細罫', '見出しの上に細い横罫を引く。'),
    ('四隅のかぎ罫', '本文の幅を使って見出しの四隅だけを囲む。'),
    ('役割を示す色罫', '定義・命題・定理・補題を、名前と左罫の色で見分ける。'),
    ('反転する見出し帯', 'サイトの黒いナビゲーションに合わせ、白字の見出し帯を置く。'),
    ('頭文字のタブ', '英語の種別の頭文字を小さな正方形に置く。'),
    ('淡い色面', '細罫のない淡い色面で、題名と本文の境界を示す。'),
    ('丸いラベル', 'サイトのナビゲーションと同様に、種別と番号を丸いラベルで囲む。'),
    ('左右の色分け', '種別と題名を、同系色の濃淡で一続きに示す。'),
    ('見出し内の二列', '種別と題名を見出しの左右に分け、長い題名は右列で折り返す。'),
    ('A203の左揃え', '第2次試作のA203と同じく、種別・番号・題名を左に置く。'),
    ('定理と証明の連結', '共通の左罫に加え、定理の見出しだけを淡い色面で示す。'),
    ('一本の縦軸', '主欄の左端で縦軸と点を使い、見出しの位置を示す。'),
)


def anchor(link, label):
    return f'<a href="{escape(link)}">{escape(label)}</a>'


def date_markup(value):
    return f'<time datetime="{value}">{value}</time>'


def tag_link(tag, prefix):
    return f'<a class="note-tag" href="{prefix}?tag={quote(tag, safe="")}">{escape(tag)}</a>'


def authorship(note, prefix):
    if AI_ONLY not in note.meta['tags']:
        return ''
    detail = note.localize(('全文をAIが生成。人による加筆・修正なし。',
                            'Generated entirely by AI without human writing or editing.'))
    return f'<p class="note-authorship">{tag_link(AI_ONLY, prefix)}<span>{detail}</span></p>'


def taxonomy(note, prefix):
    meta = note.meta
    fields = ' · '.join(escape(value) for value in meta['fields'] + [LANGUAGES[meta['language']]])
    tags = ' '.join(tag_link(tag, prefix) for tag in meta['tags'] if tag != AI_ONLY)
    return f'<p class="note-taxonomy"><span>{fields}</span>{tags}</p>'


def dates(note):
    rows = [('published', ('公開', 'Published')), ('updated', ('更新', 'Updated')),
            ('scheduled', ('公開予定', 'Planned'))]
    return ''.join(f'<span>{note.localize(labels)} {date_markup(note.meta[key])}</span>'
                   for key, labels in rows if key in note.meta and (key != 'scheduled' or not note.public))


def social_meta(title, description, path, lang, article=None, latest=None):
    canonical = SITE + path
    metas = {
        'og:type': 'article' if article else 'website',
        'og:site_name': 'Kazuhiro Kawate',
        'og:title': title,
        'og:description': description,
        'og:url': canonical,
        'og:locale': 'en_US' if lang == 'en' else 'ja_JP',
    }
    updated = article.meta['updated'] if article else latest
    if article and 'og_image' in article.meta:
        metas['og:image'] = SITE + article.root_url + 'media/' + article.meta['og_image']
        metas['og:image:alt'] = article.meta['title']
    elif updated:
        metas['og:image'] = SITE + notes_share.image_path(updated)
        metas['og:image:type'] = 'image/png'
        metas['og:image:width'] = str(notes_share.WIDTH)
        metas['og:image:height'] = str(notes_share.HEIGHT)
        metas['og:image:alt'] = ('Last updated ' if lang == 'en' else '最終更新日 ') + updated
    if article:
        for key, prop in [('published', 'published_time'), ('updated', 'modified_time')]:
            metas[f'article:{prop}'] = article.meta[key] + 'T00:00:00+09:00'
    tags = f'<link rel="canonical" href="{canonical}">' + ''.join(
        f'<meta property="{name}" content="{escape(value)}">' for name, value in metas.items())
    if 'og:image' in metas:
        tags += ('<meta name="twitter:card" content="summary_large_image">'
                 f'<meta name="twitter:image" content="{escape(metas["og:image"])}">'
                 f'<meta name="twitter:image:alt" content="{escape(metas["og:image:alt"])}">')
    return tags


def page_head(title, description, prefix, path, *, lang='ja', preview=False, latest=None,
              article=None, katex=False, extra_style='', extra_script='', version):
    if preview:
        seo = '<meta name="robots" content="noindex, nofollow, noarchive">'
    else:
        seo = social_meta(title, description, path, lang, article, latest)
    styles = ''.join(f'<link rel="stylesheet" href="{prefix}{file}?v={version(file)}">'
                     for file in ('assets/style.css', 'assets/notes.css'))
    if katex:
        styles += f'<link rel="stylesheet" href="{prefix}notes/katex/katex.min.css">'
    if extra_style:
        styles += f'<link rel="stylesheet" href="{escape(extra_style)}">'
    script = f'<script src="{escape(extra_script)}" defer></script>' if extra_script else ''
    feed = f'<link rel="alternate" type="application/atom+xml" title="ノート" href="{prefix}notes/feed.xml">'
    return (f'<!doctype html>\n<html lang="{lang}"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="color-scheme" content="light">'
            f'<title>{escape(title)} — Kazuhiro Kawate</title>'
            f'<meta name="description" content="{escape(description)}">{seo}'
            f'<link rel="icon" href="{prefix}assets/favicon.svg" type="image/svg+xml">'
            f'{styles}{feed}<script src="{prefix}assets/notes.js?v={version("assets/notes.js")}" defer></script>'
            f'{script}</head>\n')


def recent_notes(public):
    """Show the three most recently published or revised notes in the home dialog."""
    if not public:
        return '<p>公開済みのノートはありません。</p>'
    latest = sorted(public, key=lambda n: (n.meta['updated'], n.meta['published']), reverse=True)[:3]
    rows = []
    for note in latest:
        meta = note.meta
        label = '公開' if meta['updated'] == meta['published'] else '更新'
        rows.append(f'<li><a href="{escape(note.url)}">'
                    f'<span class="recent-date">{date_markup(meta["updated"])} {label}</span>'
                    f'<span class="recent-title" lang="{meta["language"]}">{escape(meta["title"])}</span>'
                    '<span aria-hidden="true">↗</span></a></li>')
    return '<ol class="recent-notes">' + ''.join(rows) + '</ol>'


def index_filter(notes):
    def select(key, label, values):
        options = ''.join(f'<option value="{escape(value)}">{escape(value)}</option>' for value in values)
        return (f'<label>{label}<select name="{key}"><option value="">すべて</option>'
                f'{options}</select></label>') if values else ''

    if not notes:
        return ''
    fields = sorted({field for note in notes for field in note.meta['fields']})
    tags = sorted({tag for note in notes for tag in note.meta['tags']})
    years = sorted({note.meta.get('published', note.meta.get('scheduled', ''))[:4] for note in notes} - {''},
                   reverse=True)
    return ('<form class="notes-filters" data-filters hidden role="search" aria-label="ノートを絞り込む">'
            '<label>キーワード<input type="search" name="q" autocomplete="off"></label>'
            + select('field', '分野', fields) + select('tag', 'タグ', tags) + select('year', '年', years)
            + '<button type="reset">クリア</button><p class="filter-result" role="status"></p></form>')


def index_row(note):
    meta = note.meta
    data = {'field': meta['fields'], 'tag': meta['tags'],
            'year': meta.get('published', meta.get('scheduled', ''))[:4]}
    attributes = ' '.join(f'data-{key}="{escape(json.dumps(value, ensure_ascii=False))}"' for key, value in data.items())
    subtitle = f'<p class="index-subtitle">{escape(meta["subtitle"])}</p>' if meta.get('subtitle') else ''
    date = dates(note)
    date_html = f'<p class="notes-dates">{date}</p>' if date else ''
    return (f'<li class="note-list-item" lang="{meta["language"]}" {attributes}>'
            f'<div class="note-context"><p class="note-kicker">{escape(note.kind)}<span>{escape(note.status)}</span></p>'
            f'{authorship(note, "")}</div>'
            f'<h3>{anchor("../" + note.url, meta["title"])}</h3>{subtitle}'
            f'<p class="note-list-summary">{escape(meta["summary"])}</p>'
            f'{date_html}{taxonomy(note, "")}</li>')


def index_page(notes, header, footer, version, preview, section_number, section_title, latest):
    public = [note for note in notes if note.public]
    drafts = sorted((note for note in notes if not note.public),
                    key=lambda note: note.meta['status'] != 'sample')

    def listing(items, title):
        rows = ''.join(map(index_row, items))
        empty = '<p class="empty-notes">公開済みの記事は準備中です。</p>'
        return f'<section class="notes-index-section"><h2>{title}</h2>' + (
            f'<ol class="notes-list">{rows}</ol>' if rows else empty) + '</section>'

    compare = '<div class="notes-index-links">' + anchor(
        'heading-designs/', '数学環境の見出し16案を比較') + '</div>' if preview else ''
    return (page_head('Notes｜ノート一覧', SUMMARY, '../', 'notes/', preview=preview,
                      latest=latest, version=version)
            + '<body class="article-page notes-page"><a class="skip-link" href="#content">本文へスキップ</a>'
            + header('../', 'notes')
            + '<main id="content" class="article-layout notes-index" tabindex="-1">'
            '<aside class="article-aside"><a class="notes-back" href="../">← 図式へ戻る</a>'
            f'<span class="article-number" aria-hidden="true">{section_number:02}</span>'
            f'<span class="eyebrow">{escape(section_title)}</span></aside>'
            '<div class="notes-index-content"><header class="notes-index-head prose">'
            f'<h1 lang="en">Notes</h1><p>{SUMMARY}</p>'
            '<div class="notes-index-links"><a href="feed.xml">Atom フィード</a></div>'
            + compare + '</header>'
            + index_filter(notes) + (listing(drafts, 'ローカルプレビュー') if drafts else '')
            + listing(public, '公開記事')
            + '</div></main>' + footer('../') + '</body></html>\n')


def toc_html(toc, has_footnotes, has_sources, note):
    items = [(level, f'<span>{number}</span> ' + anchor('#' + id, title))
             for level, id, number, title in toc]
    for exists, id, labels in [(has_footnotes, 'footnotes', ('脚注', 'Footnotes')),
                               (has_sources, 'references', ('参考文献', 'References'))]:
        if exists:
            items.append((2, anchor('#' + id, note.localize(labels))))
    if not items:
        return ''
    parts = ['<ol>']
    previous = 2
    for i, (level, link) in enumerate(items):
        if i and level == previous:
            parts.append('</li>')
        elif level > previous:
            parts.append('<ol>')
        elif level < previous:
            parts.append('</li>' + '</ol></li>' * (previous - level))
        parts.append(f'<li>{link}')
        previous = level
    parts.append('</li>' + '</ol></li>' * (previous - 2) + '</ol>')
    label = note.localize(('目次', 'Contents'))
    return (f'<details class="note-toc" open><summary>{label}</summary>'
            f'<nav aria-label="{label}">{"".join(parts)}</nav></details>')


def optional_sections(note, notes):
    parts = []
    revisions = note.meta['revisions']
    related = note.meta['related']
    if revisions:
        title = note.localize(('改訂履歴', 'Revision history'))
        entries = ''.join(f'<li>{date_markup(item["date"])} <span>{escape(item["note"])}</span></li>'
                          for item in reversed(revisions))
        parts.append(f'<section class="note-end"><h2>{title}</h2><ul>{entries}</ul></section>')
    if related:
        title = note.localize(('関連記事', 'Related notes'))
        entries = ''.join(f'<li>{anchor("../" + notes[slug].url_slug + "/", notes[slug].meta["title"])}</li>' for slug in related)
        parts.append(f'<section class="note-end"><h2>{title}</h2><ul>{entries}</ul></section>')
    return ''.join(parts)


def chapter_links(note):
    chapters = note.meta.get('chapters')
    if not chapters:
        return ''
    label = note.localize(('講義一覧', 'Contents'))
    if not note.chapter:
        rows = ''.join(f'<li><a id="ref-sec:{slug}" href="{slug}/">{escape(title)}</a></li>'
                       for slug, title in chapters.items())
        return f'<nav class="chapter-index" aria-label="{label}"><ol>{rows}</ol></nav>'

    slugs = list(chapters)
    i = slugs.index(note.chapter)
    links = [anchor('../', label)]
    if i:
        prev = slugs[i - 1]
        links.insert(0, anchor(f'../{prev}/', '← ' + chapters[prev]))
    if i + 1 < len(slugs):
        nxt = slugs[i + 1]
        links.append(anchor(f'../{nxt}/', chapters[nxt] + ' →'))
    return f'<nav class="chapter-links" aria-label="{label}">' + ''.join(links) + '</nav>'


def article_page(article, body, all_notes, header, footer, version, preview, *, design=None):
    note = article.note
    meta = note.meta
    prefix = '../../../../' if note.chapter else '../../../'
    subtitle = f'<p class="note-subtitle">{escape(meta["subtitle"])}</p>' if meta.get('subtitle') else ''
    references = article.sources_html()
    nav = toc_html(article.toc, 'class="footnotes"' in body, bool(references), note)
    title, summary, path = meta['title'], meta['summary'], note.url
    back = '../../'
    menu = design_attr = style = ''
    if design:
        name, summary = HEADING_DESIGNS[design - 1]
        title = f'{design:02d} {name}'
        path = f'{HEADING_PREVIEW}{design:02d}/'
        back = '../'
        design_attr = f' data-heading-design="{design:02d}"'
        style = '../' + heading_preview_style(version)
        links = [anchor(f'../{number:02d}/', label) for number, label in (
            (design - 1, '← 前の案'), (design + 1, '次の案 →')) if 1 <= number <= len(HEADING_DESIGNS)]
        menu = '<nav class="heading-preview-nav" aria-label="見出し案の移動">' + ''.join(links) + '</nav>'
    # Load only reviewed, bundled assets. Markdown cannot supply executable code.
    reader_script = pdf_link = ''
    if not design and note.slug == 'relint-mrna':
        directory = 'assets/notes/relint-mrna'
        style = f'{prefix}{directory}/reader.css?v={version(directory + "/reader.css")}'
        reader_script = f'{prefix}{directory}/reader.js?v={version(directory + "/reader.js")}'
        pdf_link = (f'<a class="notes-back" href="{prefix}{directory}/relint-mrna.pdf" '
                    'type="application/pdf">PDF版を開く（44ページ）</a>')
    head = page_head(title, summary, prefix, path, lang=meta['language'],
                     preview=preview, article=note, katex=bool(article.formulas),
                     extra_style=style, extra_script=reader_script, version=version)
    if note.public and not preview and not design:
        # Keep the repository path distinct from the public URL (e.g. arXiv aliases).
        source = f'{note.slug}/{note.path.name}'
        raw = note.path.read_text(encoding='utf-8')
        offset = raw.count('\n', 0, raw.rfind(note.source))
        lines = [offset + t.map[0] for t in article.tokens if t.type == 'heading_open']
        editor = (f'<link rel="stylesheet" href="{prefix}assets/notes-editor.css?v={version("assets/notes-editor.css")}">'
                  f'<script src="{prefix}assets/notes-editor.js?v={version("assets/notes-editor.js")}" '
                  f'data-worker="{prefix}assets/notes-preview.js?v={version("assets/notes-preview.js")}" '
                  f'data-source="{source}" data-lines="{json.dumps(lines)}" defer></script>')
        head = head.replace('</head>', editor + '</head>')
    private = (f'<p class="preview-notice" role="note">{note.localize(("ローカルプレビュー", "Local preview"))}'
               f' · {note.status}</p>') if not note.public else ''
    index_link = '← 16案の一覧' if design else note.localize(('← ノート一覧', '← Notes'))
    if note.chapter:
        back = '../'
        index_link = note.localize(('← 講義一覧へ戻る', '← Contents'))
    skip = note.localize(('本文へスキップ', 'Skip to article'))
    byline = '<p class="notes-dates">' + dates(note) + '</p>' if dates(note) else ''
    notes_path = prefix + 'notes/'
    locator = SITE + note.url if note.public and not preview else ''
    actions = f'<div class="note-share" data-share="{locator}"></div>'
    if pdf_link:
        actions = f'<div class="rn-actions">{pdf_link}{actions}</div>'
    note_meta = (f'<div class="note-meta"><div>{byline}{taxonomy(note, notes_path)}</div>'
                 f'{actions}</div>') if not design else menu
    ratio = ''
    if article.column_ratio:
        main_share, side_share = article.column_ratio
        ratio = f' style="--note-main-share: {main_share}fr; --note-side-share: {side_share}fr"'
    series = bool(meta.get('chapters'))
    share = ''
    if series and not note.chapter:
        subtitle = note_meta = ''
        share = actions
    summary_html = '' if series else f'<p class="note-summary">{escape(summary)}</p>'
    layout = 'note-layout series-index' if series and not note.chapter else 'note-layout'
    body = body or f'<p>{note.localize(("本文は準備中です。", "The article is in preparation."))}</p>'
    return (head + f'<body class="article-page notes-page"{design_attr}>'
            f'<a class="skip-link" href="#article-body">{skip}</a>' + header(prefix, 'notes')
            + f'<main class="article-layout {layout}"><div class="note-breadcrumb">'
            f'<a class="notes-back" href="{back}">{index_link}</a>{share}</div>'
            f'<header class="note-title"><div class="note-context"><p class="note-kicker">{note.kind}'
            + (f'<span>{note.status}</span>' if note.public else '') + f'</p>{authorship(note, notes_path)}{private}</div>'
            f'<h1>{escape(title)}</h1>{subtitle}'
            f'{summary_html}{note_meta}</header>'
            f'{nav}<article class="note-body" id="article-body" tabindex="-1"{ratio}>{body}{references}'
            + chapter_links(note) + optional_sections(note, all_notes)
            + '</article></main>' + footer(prefix) + '</body></html>\n')


def xml_tree(namespace, root, write):
    ET.register_namespace('', namespace)
    def element(name, parent=None, value=None, **attrs):
        tag = f'{{{namespace}}}{name}'
        node = ET.Element(tag, attrs) if parent is None else ET.SubElement(parent, tag, attrs)
        if value is not None:
            node.text = value
        return node
    node = element(root)
    write(node, element)
    return ET.tostring(node, encoding='unicode', xml_declaration=True) + '\n'


def feed(notes):
    def write(root, child):
        link = SITE + 'notes/'
        child('id', root, link)
        child('title', root, 'ノート — Kazuhiro Kawate')
        child('subtitle', root, SUMMARY)
        child('name', child('author', root), 'Kazuhiro Kawate')
        child('link', root, href=link)
        child('link', root, href=link + 'feed.xml', rel='self')
        child('updated', root, max((note.meta['updated'] for note in notes),
                                   default='2026-12-03') + 'T00:00:00+09:00')
        for note in notes:
            entry = child('entry', root)
            url = SITE + note.url
            # Keep the original Atom identifier when the article moves.
            child('id', entry, SITE + note.original_url)
            child('title', entry, note.meta['title'])
            child('summary', entry, note.meta['summary'])
            child('link', entry, href=url)
            for key in ('published', 'updated'):
                child(key, entry, note.meta[key] + 'T00:00:00+09:00')
            for term in note.meta['fields'] + note.meta['tags']:
                child('category', entry, term=term)
    return xml_tree(ATOM, 'feed', write)


def sitemap(notes, sections):
    def write(root, child):
        paths = [(path, '') for path in ('', *(slug + '/' for slug, *_ in sections))]
        paths.extend((note.url, note.meta['updated']) for note in notes)
        for path, modified in paths:
            url = child('url', root)
            child('loc', url, SITE + path)
            if modified:
                child('lastmod', url, modified)
    return xml_tree(SITEMAP, 'urlset', write)


def heading_preview_style(version):
    return 'styles.css?v=' + version(HEADING_PREVIEW_CSS)


def heading_preview_pages(root, header, footer, version):
    article = Article(read_note(root / 'scripts/notes/heading-preview.md', False))
    body = article.render()
    routes = {i: f'{i:02d}/' for i in range(1, len(HEADING_DESIGNS) + 1)}
    pages = {HEADING_PREVIEW + route + 'index.html':
             article_page(article, body, {}, header, footer, version, True, design=i)
             for i, route in routes.items()}
    cards = ''.join(f'<li>{anchor(routes[i], f"{i:02d} {name}")}<p>{escape(summary)}</p></li>'
                    for i, (name, summary) in enumerate(HEADING_DESIGNS, 1))
    title = '数学環境の見出し16案'
    intro = ('同じ定義・命題・定理・証明を、16通りの見出しで比較します。'
             '本文と右補助欄の構成は共通です。')
    pages[HEADING_PREVIEW + 'index.html'] = (
        page_head(title, intro, '../../', HEADING_PREVIEW, preview=True,
                  extra_style=heading_preview_style(version), version=version)
        + '<body class="article-page notes-page"><a class="skip-link" href="#content">本文へスキップ</a>'
        + header('../../', 'notes')
        + '<main id="content" class="article-layout notes-index"><aside class="article-aside">'
        + anchor('../', '← ノート一覧') + '</aside><div class="notes-index-content">'
        + f'<header class="heading-preview-index-head"><h1>{title}</h1><p>{intro}</p></header>'
        + f'<ol class="heading-preview-list">{cards}</ol></div></main>'
        + footer('../../') + '</body></html>\n')
    return pages


def moved_page(note, preview):
    """Keep shared links, including query strings and former section anchors."""
    target = ('../../' if note.chapter else '../') + note.url_slug + '/'
    if note.chapter:
        target += note.chapter + '/'
    # Link unfurlers may never execute location.replace on the original URL.
    seo = '' if preview else social_meta(note.meta['title'], note.meta['summary'], note.url,
                                         note.meta['language'], note)
    return (f'<!doctype html>\n<html lang="{note.meta["language"]}"><head><meta charset="utf-8">'
            f'<title>{escape(note.meta["title"])}</title><meta name="robots" content="noindex">'
            f'{seo}'
            f'<script>location.replace("{target}" + location.search + location.hash)</script>'
            f'<noscript><meta http-equiv="refresh" content="0;url={target}"></noscript>'
            '</head><body>' + anchor(target, note.meta['title']) + '</body></html>\n')


def build_notes(root, preview, header, footer, version, sections):
    notes = load_notes(root, preview)
    public = [note for note in notes if note.public]
    pages = [page for note in notes for page in (note, *note.children())]
    latest = max((note.meta['updated'] for note in public), default=None)
    section_number, section_title = next(
        (number, title) for number, (slug, _, title, *_) in enumerate(sections, 1) if slug == 'notes')
    html = {'notes/index.html': index_page(notes, header, footer, version, preview,
                                           section_number, section_title, latest),
            'notes/feed.xml': feed(public), 'sitemap.xml': sitemap([p for p in pages if p.public], sections)}
    assets = {}
    if not preview:
        assets['notes/auth/index.html'] = root / 'scripts/notes/auth.html'
    if not preview and latest:
        dates = {p.meta['updated'] for p in pages if p.public and 'og_image' not in p.meta}
        assets.update(notes_share.date_images(root, dates | {latest}))
    has_math = False
    notes_by_slug = {note.slug: note for note in notes}
    for note in pages:
        try:
            article = Article(note)
            body = article.render()
            html[note.url + 'index.html'] = article_page(article, body, notes_by_slug, header, footer, version, preview)
            assets.update({note.root_url + 'media/' + name: file for name, file in article.assets.items()})
            if note.original_url != note.url:
                html[note.original_url + 'index.html'] = moved_page(note, preview)
                # Old pages in browser caches may still reference the original figures.
                assets.update({f'notes/articles/{note.slug}/media/{name}': file
                               for name, file in article.assets.items()})
            has_math |= bool(article.formulas)
        except (TypeError, ValueError) as error:
            raise ValueError(f'{note.path.relative_to(root)}: {error}') from error
    if preview:
        html.update(heading_preview_pages(root, header, footer, version))
        assets[HEADING_PREVIEW + 'styles.css'] = root / HEADING_PREVIEW_CSS
        has_math = True
    if has_math:
        package = root / 'scripts/notes/node_modules/katex'
        files = ['dist/katex.min.css', 'LICENSE'] + [
            'dist/fonts/' + p.name for p in sorted((package / 'dist/fonts').iterdir()) if p.is_file()]
        assets.update({'notes/katex/' + file.removeprefix('dist/'): package / file for file in files})
    return html, assets, recent_notes(public)


def write_notes(output, html, assets):
    """Remove obsolete files listed by the previous build, in owned subtrees only."""
    owned = ('notes/articles/', 'notes/katex/', 'notes/share/', HEADING_PREVIEW)
    manifest = output / 'notes/.generated.json'
    paths = set(html) | set(assets)
    managed = {path for path in paths if path.startswith(owned)}
    previous = set(json.loads(manifest.read_text(encoding='utf-8'))) if manifest.is_file() else set()
    if any(not path.startswith(owned) or '..' in Path(path).parts for path in previous):
        raise ValueError(f'Unexpected build path in {manifest}')
    for path in sorted(paths):
        target = output / path
        target.parent.mkdir(parents=True, exist_ok=True)
        if path in html:
            target.write_text(html[path], encoding='utf-8')
        elif isinstance(assets[path], bytes):
            target.write_bytes(assets[path])
        else:
            shutil.copyfile(assets[path], target)
    for path in sorted(previous - managed):
        target = output / path
        target.unlink(missing_ok=True)
        for parent in target.parents:
            if parent == output / 'notes':
                break
            try:
                parent.rmdir()
            except OSError:
                break
    if managed:
        manifest.write_text(json.dumps(sorted(managed), indent=2) + '\n', encoding='utf-8')
    else:
        manifest.unlink(missing_ok=True)
