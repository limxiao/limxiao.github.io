"""Load research-note sources and compile Markdown with academic references."""
from collections import Counter
from dataclasses import dataclass
from datetime import date
from functools import partial
from html import escape
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import quote, urlsplit

SLUG = r'[a-z0-9]+(?:-[a-z0-9]+)*'
KEY = r'[A-Za-z0-9][A-Za-z0-9:._-]*'
MEDIA = r'[a-z0-9][a-z0-9._-]*\.(?:svg|png|jpe?g|webp|avif)'
NOTES_PATH = 'notes/articles/'
KINDS = {
    'exposition': ('解説記事', 'Exposition'),
    'study': ('学習ノート', 'Study note'),
    'reading': ('論文講読', 'Paper reading'),
    'research': ('研究ノート', 'Research note'),
    'technical': ('技術ノート', 'Technical note'),
    'tutorial': ('チュートリアル', 'Tutorial'),
}
STATUSES = {'published': ('公開', 'Published'), 'draft': ('下書き', 'Draft'),
            'sample': ('動作確認用サンプル', 'Feature preview')}
LANGUAGES = {'ja': '日本語', 'en': 'English'}
ENVIRONMENTS = {
    'definition': ('定義', 'Definition'), 'axiom': ('公理', 'Axiom'),
    'proposition': ('命題', 'Proposition'), 'lemma': ('補題', 'Lemma'),
    'theorem': ('定理', 'Theorem'), 'corollary': ('系', 'Corollary'),
    'proof': ('証明', 'Proof'), 'example': ('具体例', 'Example'),
    'remark': ('注意', 'Remark'), 'exercise': ('演習', 'Exercise'),
    'notation': ('記法', 'Notation'), 'conjecture': ('予想', 'Conjecture'),
    'note': ('補足', 'Note'), 'intuition': ('直観', 'Intuition'),
}
COLUMNS = ('main-column', 'side-column')
DECORATIONS = ('none', 'corner', 'tint', 'spine')
LABELS = {
    'figure': ('図', 'Figure'), 'section': ('節', 'Section'),
    'scroll': ('左右にスクロールできます', 'Scroll horizontally'),
    'equation': ('数式', 'Equation'), 'table': ('表', 'Table'),
    'back': ('本文の引用へ戻る', 'Back to citation'),
}


@dataclass
class Note:
    path: Path
    meta: dict
    source: str
    chapter: str = ''

    @property
    def slug(self):
        return self.path.parent.name

    @property
    def url(self):
        return self.root_url + (self.chapter + '/' if self.chapter else '')

    @property
    def root_url(self):
        return f'{NOTES_PATH}{self.url_slug}/'

    @property
    def url_slug(self):
        return self.meta.get('arxiv_id', self.slug)

    @property
    def original_url(self):
        return f'{NOTES_PATH}{self.slug}/' + (self.chapter + '/' if self.chapter else '')

    def children(self):
        for slug, title in self.meta.get('chapters', {}).items():
            path = self.path.with_name(slug + '.md')
            if not path.is_file() or path.is_symlink():
                raise ValueError(f'Missing or linked chapter: {path.name}')
            source = path.read_text(encoding='utf-8').strip()
            if not source or source.startswith('---'):
                raise ValueError(f'Expected chapter body without front matter: {path.name}')
            meta = dict(self.meta, title=title, related=[], revisions=[])
            meta.pop('subtitle', None)
            meta.pop('og_image', None)
            yield Note(path, meta, source, slug)

    @property
    def public(self):
        return self.meta['status'] == 'published'

    @property
    def english(self):
        return self.meta['language'] == 'en'

    def localize(self, labels):
        return labels[int(self.english)]

    def label(self, key):
        return self.localize(LABELS[key])

    @property
    def status(self):
        return self.localize(STATUSES[self.meta['status']])

    @property
    def kind(self):
        return self.localize(KINDS[self.meta['kind']])


def read_note(path, public):
    import yaml

    def require(condition, message):
        if not condition:
            raise ValueError(message)

    def is_text(value):
        return isinstance(value, str) and bool(value.strip())

    def to_date(value):
        raw = str(value)
        require(re.fullmatch(r'\d{4}-\d{2}-\d{2}', raw), f'Date must use YYYY-MM-DD: {raw}')
        date.fromisoformat(raw)
        return raw

    def text_list(field):
        values = data.get(field, [])
        require(isinstance(values, list) and all(is_text(v) for v in values),
                f'{field} must be a list of strings')
        require(len(values) == len(set(values)), f'{field} has duplicate entries')
        return values

    require(re.fullmatch(SLUG, path.parent.name), 'Invalid slug directory name')
    match = re.fullmatch(r'---\n(.*?)\n---(?:\n(.*)|$)', path.read_text(encoding='utf-8'), re.S)
    require(match, 'Expected YAML front matter between --- lines')

    class UniqueKeysLoader(yaml.SafeLoader):
        def construct_mapping(self, node, deep=False):
            mapping = super().construct_mapping(node, deep=deep)
            require(len(mapping) == len(node.value), 'Duplicate front matter key')
            return mapping

    try:
        data = yaml.load(match[1], Loader=UniqueKeysLoader)
    except yaml.YAMLError as error:
        raise ValueError(f'Invalid YAML: {error}') from error
    fields = {'title', 'subtitle', 'summary', 'language', 'kind', 'status', 'fields', 'tags',
              'published', 'updated', 'scheduled', 'revisions', 'related', 'og_image', 'statement_numbering', 'chapters',
              'arxiv_id'}
    require(isinstance(data, dict), 'Front matter must be a map')
    require(not (data.keys() - fields), f'Unknown front matter field: {data.keys() - fields}')
    if 'arxiv_id' in data:
        require(is_text(data['arxiv_id']) and re.fullmatch(r'[0-9]{4}\.[0-9]{4,5}', data['arxiv_id']),
                'arxiv_id must be a quoted arXiv identifier, e.g. "2406.17583"')
    for field in ['title', 'summary']:
        require(is_text(data.get(field)), f'{field} is required')
    for field in ['subtitle', 'og_image']:
        require(field not in data or is_text(data[field]), f'{field} must be a string')
    for field, options in [('language', LANGUAGES), ('kind', KINDS), ('status', STATUSES)]:
        require(data.get(field) in options, f'{field} must be one of {", ".join(options)}')
    require(public == (data['status'] == 'published'),
            'Use published in content/articles and draft or sample in drafts')
    require(data.get('statement_numbering', 'shared') in ('shared', 'per-kind'),
            'statement_numbering must be shared or per-kind')
    for field in ['published', 'updated', 'scheduled']:
        if field in data:
            data[field] = to_date(data[field])
    require(not public or ('published' in data and 'updated' in data),
            'A published note needs published and updated dates')
    require('published' not in data or 'updated' not in data or data['published'] <= data['updated'],
            'updated precedes published')
    for field in ['fields', 'tags', 'related']:
        data[field] = text_list(field)
    require(data['fields'], 'At least one field is required')
    require(all(re.fullmatch(SLUG, slug) and slug != path.parent.name for slug in data['related']),
            'Invalid related slug')
    require('og_image' not in data or re.fullmatch(MEDIA, data['og_image']), 'Invalid og_image')
    data.setdefault('revisions', [])
    require(isinstance(data['revisions'], list), 'revisions must be a list')
    previous = ''
    for item in data['revisions']:
        require(isinstance(item, dict) and set(item) == {'date', 'note'} and is_text(item['note']),
                'Each revision needs date and note')
        item['date'] = to_date(item['date'])
        require(previous <= item['date'] <= data.get('updated', item['date'])
                and item['date'] >= data.get('published', ''), 'Revision dates are out of order or range')
        previous = item['date']
    chapters = data.get('chapters', {})
    require(isinstance(chapters, dict), 'chapters must map page slugs to titles')
    for slug, title in chapters.items():
        require(is_text(slug) and re.fullmatch(SLUG, slug) and slug not in ('index', 'media')
                and is_text(title), 'Invalid chapter slug or title')
    return Note(path, data, match[2] or '')


def load_notes(root, preview):
    notes = {}
    sources = [(root / 'content/articles', True)]
    if preview:
        sources.append((root / 'drafts', False))
    for directory, public in sources:
        for path in sorted(directory.glob('*/index.md')):
            try:
                if path.is_symlink() or path.parent.is_symlink():
                    raise ValueError('Note sources must be regular project files')
                note = read_note(path, public)
                if note.slug in notes:
                    raise ValueError(f'Duplicate slug: {note.slug}')
                notes[note.slug] = note
            except (TypeError, ValueError) as error:
                raise ValueError(f'{path.relative_to(root)}: {error}') from error
    if len({note.url_slug for note in notes.values()}) != len(notes):
        raise ValueError('Duplicate public article URL')
    for note in notes.values():
        missing = [slug for slug in note.meta['related']
                   if slug not in notes or (note.public and not notes[slug].public)]
        if missing:
            raise ValueError(f'{note.slug}: related notes must be visible in this build: {missing}')
    return sorted(notes.values(), key=lambda n: (n.meta.get('published', n.meta.get('scheduled', '')), n.slug),
                  reverse=True)


def math_service(requests):
    if not requests:
        return []
    try:
        result = subprocess.run(['node', str(Path(__file__).parent / 'notes/math.mjs')],
                                input=json.dumps(requests), text=True, capture_output=True, check=True)
    except FileNotFoundError as error:
        raise ValueError('Node.js is required to render formulas') from error
    except subprocess.CalledProcessError as error:
        raise ValueError(f'KaTeX could not run. Run npm ci --prefix scripts/notes.\n{error.stderr}') from error
    return json.loads(result.stdout)


def bibliography(path):
    import bibtexparser
    from bibtexparser.bparser import BibTexParser
    from bibtexparser.customization import convert_to_unicode

    if not path.exists():
        return {}
    if path.is_symlink():
        raise ValueError('Bibliography must be a regular project file')
    parser = BibTexParser(common_strings=True)
    parser.ignore_nonstandard_types = False
    parser.customization = convert_to_unicode
    entries = bibtexparser.loads(path.read_text(encoding='utf-8'), parser=parser).entries
    result = {}
    for entry in entries:
        key = entry['ID']
        if not re.fullmatch(KEY, key) or key in result:
            raise ValueError(f'Invalid or duplicate bibliography key: {key}')
        if not all(entry.get(field) for field in ['title', 'author', 'year']):
            raise ValueError(f'{key}: title, author and year are required')
        if entry.get('url'):
            url = urlsplit(entry['url'])
            if url.scheme != 'https' or not url.hostname:
                raise ValueError(f'{key}: url must be an HTTPS link')
        result[key] = entry
    return result


def reference_rule(state, silent):
    if state.linkLevel or state.src[state.pos] != '[':
        return False
    match = re.match(r'\[\[(' + KEY + r')\]\]|\[@(' + KEY + r')(?:, ([^\[\]\n]+))?\]',
                     state.src[state.pos:state.posMax])
    if not match:
        return False
    if not silent:
        token = state.push('note_ref' if match[1] else 'note_cite', '', 0)
        token.meta = {'key': match[1] or match[2], 'locator': match[3]}
    state.pos += match.end()
    return True


def scroll_box(content, name, css_class):
    return (f'<div class="note-scroll {css_class}" tabindex="0" role="group" '
            f'aria-label="{escape(name)}">{content}</div>\n')


class Article:
    def __init__(self, note):
        from markdown_it import MarkdownIt
        from mdit_py_plugins.container import container_plugin
        from mdit_py_plugins.dollarmath import dollarmath_plugin
        from mdit_py_plugins.footnote import footnote_plugin

        self.note = note
        self.md = MarkdownIt('commonmark', {'html': False}).enable('table')
        self.md.use(dollarmath_plugin, allow_labels=False, allow_space=False)
        self.md.use(footnote_plugin)
        self.md.inline.ruler.before('link', 'note_references', reference_rule)
        for kind in [*ENVIRONMENTS, 'figure', 'disclosure', 'views', 'view',
                     'columns', *COLUMNS, 'decoration']:
            self.md.use(container_plugin, kind)
            self.set_renderer(f'container_{kind}_open', self.open_container)
            self.set_renderer(f'container_{kind}_close', self.close_container)
        for kind, function in {
            'math_inline': self.math, 'math_block': self.math,
            'note_ref': self.reference, 'note_cite': self.citation, 'image': self.image,
            'heading_open': self.heading, 'heading_close': self.heading,
            'table_open': self.table, 'table_close': self.table, 'fence': self.fence,
            'footnote_block_open': self.footnotes,
            'paragraph_open': self.paragraph_open, 'paragraph_close': self.paragraph_close,
            'footnote_ref': self.footnote_ref,
            'footnote_anchor': self.footnote_anchor,
        }.items():
            self.set_renderer(kind, function)

        self.entries = bibliography(note.path.with_name('references.bib'))
        self.refs = {}
        self.cites = {}
        self.toc = []
        self.assets = {}
        self.formulas = []
        self.counts = Counter()
        self.column_ratio = None
        if 'og_image' in note.meta:
            self.add_asset(note.meta['og_image'])

    def set_renderer(self, token, render):
        renderer = self.md.renderer
        renderer.rules[token] = partial(render, renderer)

    def add_asset(self, name):
        if not re.fullmatch(MEDIA, name):
            raise ValueError(f'Use a local media filename, e.g. swap.svg: {name}')
        file = self.note.path.parent / 'media' / name
        if not file.is_file() or file.is_symlink() or file.parent.is_symlink():
            raise ValueError(f'Missing or linked figure file: media/{name}')
        self.assets[name] = file
        return ('../' if self.note.chapter else '') + f'media/{name}'

    def add_ref(self, key, label):
        if key in self.refs:
            raise ValueError(f'Duplicate reference key: {key}')
        self.refs[key] = label
        return 'ref-' + key

    def add_formula(self, token):
        display = token.type == 'math_block'
        tex = token.content.strip()
        token.meta['formula'] = tex, display
        if not display:
            return
        label = re.search(r'\s*\\label\{(eq:' + SLUG + r')\}\s*$', tex)
        if label:
            tex = tex[:label.start()].strip()
            self.counts['equation'] += 1
            number = f'({self.counts["equation"]})'
            token.meta.update(id=self.add_ref(label[1], number), number=number)
        if re.search(r'\\(?:label|tag|eqref|ref|notag|nonumber)\b', tex):
            raise ValueError('Place \\label{eq:slug} at the end of a display and use [[eq:slug]] in prose')
        align = re.fullmatch(r'\\begin\{(align\*?)\}(.*?)\\end\{\1\}', tex, re.S)
        if align:
            tex = r'\begin{aligned}' + align[2] + r'\end{aligned}'
        token.meta['formula'] = tex, display

    def register_heading(self, token, inline):
        level = int(token.tag[1])
        if level < 2 or level > 6 or (not self.toc and level != 2) or (
                self.toc and level > self.toc[-1][0] + 1):
            raise ValueError('Use sequential heading levels ## through ######')
        title = inline.content
        match = re.search(r'\s+\{#(' + SLUG + r')\}$', title)
        if match:
            title = title[:match.start()]
            inline.content = title
            last = inline.children[-1]
            last.content = last.content[:-(len(match[0]))]
        index = level - 2
        for i in range(index + 1, 5):
            self.counts[f'section{i}'] = 0
        self.counts[f'section{index}'] += 1
        number = '.'.join(str(self.counts[f'section{i}']) for i in range(index + 1))
        key = 'sec:' + (match[1] if match else 'section-' + number.replace('.', '-'))
        anchor = self.add_ref(key, f'{self.note.label("section")} {number}')
        plain_title = ''.join(child.content for child in inline.children if child.type in
                              {'text', 'code_inline', 'math_inline', 'softbreak'})
        self.toc.append((level, anchor, number, plain_title or title))
        token.meta.update(id=anchor, number=number, title=plain_title or title)

    def register_container(self, token, kind):
        info = token.info.strip().partition(' ')[2].strip()
        if kind in ENVIRONMENTS:
            options = info.split('|', maxsplit=1)
            key = options[0].strip()
            title = options[-1].strip() if len(options) == 2 else ''
            if key and key != '*' and not re.fullmatch(KEY, key):
                raise ValueError(f'{kind}: use a key or * before | title')
            if kind == 'proof' and key not in ('', '*'):
                raise ValueError('proof is unnumbered. Use ::: proof | Title')
            label = self.note.localize(ENVIRONMENTS[kind])
            if kind != 'proof' and key != '*':
                counter = (f'environment-{kind}' if self.note.meta.get('statement_numbering') == 'per-kind'
                           else 'environment')
                self.counts[counter] += 1
                token.meta['number'] = self.counts[counter]
            token.meta['label'] = label
            if key and key != '*':
                token.meta['id'] = self.add_ref(key, f'{label} {token.meta["number"]}')
            token.meta['title'] = title
        elif kind == 'figure':
            if not re.fullmatch(r'fig:' + SLUG, info):
                raise ValueError('Figure needs a fig:slug key')
            self.counts['figure'] += 1
            label = f'{self.note.label("figure")} {self.counts["figure"]}'
            token.meta.update(label=label, id=self.add_ref(info, label))
        elif kind == 'columns':
            if info:
                ratio = re.fullmatch(r'([1-9][0-9]?):([1-9][0-9]?)', info)
                if not ratio or sum(map(int, ratio.groups())) != 100:
                    raise ValueError('columns expects a ratio totaling 100, e.g. 62:38')
                share = ratio.groups()
                if self.column_ratio and self.column_ratio != share:
                    raise ValueError('columns must use the same ratio throughout an article')
                self.column_ratio = share
        elif kind in COLUMNS:
            if info:
                raise ValueError(f'{kind} requires no argument')
        elif kind == 'decoration':
            if info not in DECORATIONS:
                raise ValueError('decoration must be one of: ' + ', '.join(DECORATIONS))
            token.meta['decoration'] = info
        else:
            if kind == 'views' and info:
                raise ValueError('views requires no argument')
            if kind != 'views' and not info:
                raise ValueError(f'{kind} needs a title')
            token.meta['title'] = info

    def prepare(self, tokens):
        containers = []
        for i, token in enumerate(tokens):
            if token.type.startswith('container_'):
                _, kind, side = token.type.split('_')
                if side == 'open':
                    if 'figure' in containers:
                        raise ValueError('A figure caption cannot contain another directive')
                    if kind == 'view' and (not containers or containers[-1] != 'views'):
                        raise ValueError('view must be directly within views')
                    if containers and containers[-1] == 'views' and kind != 'view':
                        raise ValueError('Use view panels directly within views')
                    if kind == 'columns' and token.level:
                        raise ValueError('columns must appear at article level')
                    if kind in COLUMNS and (not containers or containers[-1] != 'columns'
                                            or token.level != 1):
                        raise ValueError(f'{kind} must be directly within columns')
                    self.register_container(token, kind)
                    if kind == 'proof' and 'columns' in containers:
                        token.meta['handout_proof'] = True
                    containers.append(kind)
                    if kind in ('views', 'columns'):
                        boundary = next((j for j, part in enumerate(tokens[i + 1:], i + 1)
                                         if part.level == token.level), len(tokens))
                        children = [part.type for part in tokens[i + 1:boundary] if part.level == token.level + 1]
                        if kind == 'columns' and children != [
                            f'container_{column}_{edge}' for column in COLUMNS for edge in ('open', 'close')
                        ]:
                            raise ValueError('columns needs one main-column followed by one side-column')
                        if kind == 'views' and (len(children) < 4 or children !=
                                ['container_view_open', 'container_view_close'] * (len(children) // 2)):
                            raise ValueError('views needs at least two view panels and no other direct children')
                else:
                    containers.pop()
            if token.type == 'heading_open':
                if containers:
                    raise ValueError('Article headings must appear outside note directives')
                self.register_heading(token, tokens[i + 1])
                tokens[i + 2].meta.update(token.meta)
            if token.type in ('math_block', 'math_inline'):
                self.add_formula(token)
            if token.children:
                self.prepare(token.children)

    def render(self):
        self.tokens = self.md.parse(self.note.source, {})
        self.prepare(self.tokens)
        formulas = {}
        def collect(tokens):
            for token in tokens:
                if 'formula' in token.meta:
                    formulas.setdefault(token.meta['formula'], token)
                collect(token.children or ())
        collect(self.tokens)
        payload = [{'tex': tex, 'display': display} for tex, display in formulas]
        self.formulas = {}
        for (tex, display), result in zip(formulas, math_service(payload)):
            if 'error' in result:
                raise ValueError(f'{result["error"]} in {tex[:180]}')
            self.formulas[tex, display] = result['html']
        return self.md.renderer.render(self.tokens, self.md.options, {})

    def math(self, renderer, tokens, idx, options, env):
        token = tokens[idx]
        content = self.formulas[token.meta['formula']]
        if token.type == 'math_inline':
            return content
        label = self.note.label('equation')
        anchor = token.meta.get('id')
        number = token.meta.get('number')
        badge = f'<a class="equation-number" href="#{anchor}" aria-label="{label} {number}">{number}</a>' if anchor else ''
        attrs = f' id="{anchor}"' if anchor else ''
        return (f'<div class="equation-row"{attrs}>'
                + scroll_box(content, f'{label} {number or ""} · {self.note.label("scroll")}', 'note-equation')
                + badge + '</div>\n')

    def open_container(self, renderer, tokens, idx, options, env):
        token = tokens[idx]
        kind = token.type.split('_')[1]
        attrs = f' id="{token.meta["id"]}"' if 'id' in token.meta else ''
        title = escape(token.meta.get('title', ''))
        if kind in ENVIRONMENTS:
            label = escape(token.meta['label'])
            suffix = (f' <span class="environment-name"><span class="environment-paren">(</span>'
                      f'{title}<span class="environment-paren">)</span></span>') if title else ''
            formal = ' formal-statement' if kind in (
                'definition', 'axiom', 'proposition', 'lemma', 'theorem', 'corollary', 'conjecture'
            ) else ''
            opening = f'<div class="math-environment env-{kind}{formal}"{attrs}>'
            english = escape(ENVIRONMENTS[kind][1])
            number = token.meta.get('number')
            numeral = f' <span class="environment-number">{number}</span>' if number else ''
            label_detail = (f'<span class="environment-english" aria-hidden="true">{english}</span>'
                            f'<span class="environment-initial" aria-hidden="true">{english[0]}</span>') if formal else ''
            heading = (f'<strong class="environment-label">{label_detail}'
                       f'<span class="environment-kind">{label}</span>{numeral}</strong>{suffix}')
            if token.meta.get('handout_proof'):
                heading = f'<em lang="en">Proof.</em>{suffix}'
                following = tokens[idx + 1]
                if following.type == 'paragraph_open':
                    following.meta['proof_heading'] = heading
                    return opening + '\n'
            return opening + f'<p class="environment-heading">{heading}</p>\n'
        if kind == 'figure':
            # The first paragraph is a single image; what follows is its caption.
            following = tokens[idx + 1:idx + 5]
            if (len(following) != 4 or [part.type for part in following[:3]] !=
                    ['paragraph_open', 'inline', 'paragraph_close'] or
                    [child.type for child in following[1].children] != ['image'] or
                    following[3].type == 'container_figure_close'):
                raise ValueError('A figure needs a Markdown image on its own line, a blank line, and a caption')
            following[2].meta['caption_open'] = token.meta['label']
            return f'<figure class="note-figure"{attrs}>\n'
        if kind == 'disclosure':
            return f'<details class="note-disclosure"><summary>{title}</summary>\n'
        if kind == 'views':
            return '<div class="note-views" data-views>\n'
        if kind == 'columns':
            return '<div class="note-columns">\n'
        if kind == 'main-column':
            return '<div class="note-main-column">\n'
        if kind == 'side-column':
            label = self.note.localize(('補助欄', 'Supplementary notes'))
            return f'<aside class="note-side-column" aria-label="{label}">\n'
        if kind == 'decoration':
            decoration = token.meta['decoration']
            return f'<div class="note-decoration note-decoration-{decoration}">\n'
        return f'<div class="note-view" data-view="{title}"><p class="view-heading"><strong>{title}</strong></p>\n'

    def close_container(self, renderer, tokens, idx, options, env):
        kind = tokens[idx].type.split('_')[1]
        if kind == 'figure':
            return '</figcaption></figure>\n'
        if kind == 'disclosure':
            return '</details>\n'
        if kind == 'side-column':
            return '</aside>\n'
        end = '<span class="qed" aria-label="' + self.note.localize(('証明終', 'End of proof')) + '">□</span>' if kind == 'proof' else ''
        return end + '</div>\n'

    def image(self, renderer, tokens, idx, options, env):
        token = tokens[idx]
        alt = renderer.renderInlineAsText(token.children, options, env)
        if not alt.strip():
            raise ValueError('Image alt text is required')
        token.attrSet('src', self.add_asset(token.attrGet('src')))
        return renderer.image(tokens, idx, options, env)

    def heading(self, renderer, tokens, idx, options, env):
        token = tokens[idx]
        anchor = token.meta['id']
        if token.type == 'heading_open':
            return f'<{token.tag} id="{anchor}"><span class="section-number">{token.meta["number"]}</span> '
        name = self.note.localize(('節へのリンク', 'Link to section'))
        return f'<a class="section-link" href="#{anchor}" aria-label="{name} · {escape(token.meta["title"])}">#</a></{token.tag}>\n'

    def table(self, renderer, tokens, idx, options, env):
        if tokens[idx].type == 'table_close':
            return '</table></div>\n'
        name = self.note.label('table') + ' · ' + self.note.label('scroll')
        return f'<div class="note-scroll note-table" tabindex="0" role="group" aria-label="{name}"><table>\n'

    def fence(self, renderer, tokens, idx, options, env):
        markup = renderer.fence(tokens, idx, options, env).replace('<pre>', '<pre tabindex="0">', 1)
        return '<div class="note-code" data-code>' + markup + '</div>\n'

    def footnotes(self, renderer, tokens, idx, options, env):
        label = self.note.localize(('脚注', 'Footnotes'))
        return (f'<hr class="footnotes-sep"><section class="footnotes" aria-label="{label}">'
                f'<h2 id="footnotes">{label}</h2><ol class="footnotes-list">\n')

    def paragraph_open(self, renderer, tokens, idx, options, env):
        heading = tokens[idx].meta.get('proof_heading')
        start = renderer.renderToken(tokens, idx, options, env)
        return start + (f'<span class="note-proof-label">{heading}</span> ' if heading else '')

    def paragraph_close(self, renderer, tokens, idx, options, env):
        label = tokens[idx].meta.get('caption_open')
        if label:
            return f'</p><figcaption><span class="figure-number">{escape(label)}</span>\n'
        return renderer.renderToken(tokens, idx, options, env)


    def footnote_ref(self, renderer, tokens, idx, options, env):
        meta = tokens[idx].meta
        number = meta['id'] + 1
        suffix = '-' + str(meta['subId']) if meta['subId'] else ''
        label = self.note.localize(('脚注', 'Footnote'))
        return f'<sup class="footnote-ref"><a href="#fn{number}" id="fnref{number}{suffix}" aria-label="{label} {number}">[{number}]</a></sup>'

    def footnote_anchor(self, renderer, tokens, idx, options, env):
        meta = tokens[idx].meta
        suffix = '-' + str(meta['subId']) if meta['subId'] else ''
        label = self.note.localize(('本文の脚注参照へ戻る', 'Back to footnote reference'))
        return f' <a href="#fnref{meta["id"] + 1}{suffix}" class="footnote-backref" aria-label="{label}">↩</a>'

    def reference(self, renderer, tokens, idx, options, env):
        key = tokens[idx].meta['key']
        if key not in self.refs:
            raise ValueError(f'Unknown cross-reference: {key}')
        return f'<a class="note-xref" href="#ref-{key}">{escape(self.refs[key])}</a>'

    def citation(self, renderer, tokens, idx, options, env):
        key = tokens[idx].meta['key']
        if key not in self.entries:
            raise ValueError(f'Unknown citation key: {key}')
        positions = self.cites.setdefault(key, [])
        number = list(self.cites).index(key) + 1
        anchor = f'cite-{key}-{len(positions) + 1}'
        positions.append(anchor)
        locator = tokens[idx].meta['locator']
        return (f'<a class="note-cite" href="#bib-{key}" id="{anchor}">[{number}]</a>'
                + (f' <span class="cite-locator">({escape(locator)})</span>' if locator else ''))

    def sources_html(self):
        if not self.cites:
            return ''
        entries = []
        for key, positions in self.cites.items():
            entry = self.entries[key]
            details = [escape(entry['author'].replace(' and ', ' · ')), f'<cite>{escape(entry["title"])}</cite>']
            details.extend(escape(entry[field]) for field in ['journal', 'booktitle', 'publisher', 'volume', 'pages', 'year'] if entry.get(field))
            links = []
            for field, base, text in [('doi', 'https://doi.org/', 'DOI'),
                                      ('eprint', 'https://arxiv.org/abs/', 'arXiv'), ('url', '', 'URL')]:
                if entry.get(field) and (field != 'eprint' or entry.get('archiveprefix', '').lower() == 'arxiv'):
                    url = base + quote(entry[field], safe='/.:()-') if base else entry[field]
                    label = text + (f' {entry[field]}' if base else '')
                    links.append(f'<a href="{escape(url)}">{escape(label)}</a>')
            backlinks = ' '.join(f'<a class="cite-back" href="#{position}" aria-label="{self.note.label("back")} {i}">↩{i}</a>'
                                 for i, position in enumerate(positions, 1))
            entries.append(f'<li id="bib-{key}">{", ".join(details)}. {" · ".join(links)} {backlinks}</li>')
        title = self.note.localize(('参考文献', 'References'))
        return f'<section class="note-references"><h2 id="references">{title}</h2><ol>{"".join(entries)}</ol></section>'
