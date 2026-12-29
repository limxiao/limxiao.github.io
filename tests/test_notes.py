"""Academic article rendering and public/preview build separation."""
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

from test_site import Document

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from notes_content import Article, read_note  # noqa: E402

METADATA = """---
title: 交換射の検証
subtitle: The swap map
summary: Build fixture.
language: ja
kind: study
status: published
fields: [線形代数]
tags: [交換射]
published: 2026-12-01
updated: 2026-12-02
revisions:
  - date: 2026-12-02
    note: 式を修正。
---
"""
ARTICLE = r"""
## 設定 {#setup}

[[thm:swap]] と [[eq:swap]] を参照する。[^note] [@ref1, §3.5] と [@ref1]。

::: theorem thm:swap | 二度交換
$\ket{01}$ を交換し、もう一度交換する。

$$
\begin{align}
S^2 &= \id \\
P &= (\id+S)/2
\end{align}
\label{eq:swap}
$$
:::

::: proof
行列を掛ける。
:::

### 補足 {#details}

$$
\chi(n)=\begin{cases}1&n\ge 0\\0&n<0.\end{cases}
$$

::: figure fig:wire
![二本の線](wire.svg)

交差を描いた図。
:::

:::: views
::: view 行列
$S$
:::
::: view 文字列図
[[fig:wire]]
:::
::::

| 記号 | 意味 |
| --- | --- |
| $S$ | 交換射 |

[^note]: 詳細。
"""
BIB = """@misc{ref1,
  author = {Peter Selinger},
  title = {A Survey of Graphical Languages for Monoidal Categories},
  year = {2011},
  url = {https://arxiv.org/abs/0908.3347}
}
"""


class NotesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        dist = ROOT / 'scripts/notes/node_modules/katex'
        if not dist.is_dir() or not shutil.which('node'):
            raise RuntimeError('Install the notes dependencies before running these tests')
        cls.sandbox = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.sandbox.cleanup)
        cls.site = Path(cls.sandbox.name) / 'site'
        # Build only the fixture articles and their assets, even after the site publishes real notes.
        shutil.copytree(ROOT, cls.site, ignore=shutil.ignore_patterns(
            '.git', '.preview', '_site', '.venv', 'node_modules', 'drafts', '__pycache__',
            'articles', 'katex', 'share', '.generated.json'))
        dependency = cls.site / 'scripts/notes/node_modules'
        dependency.symlink_to(dist.parent, target_is_directory=True)
        cls.public = cls.create_note('content/articles/public-note', METADATA + ARTICLE)
        cls.draft = cls.create_note('drafts/private-note', METADATA.replace(
            'status: published', 'status: sample').replace('交換射の検証', 'PRIVATE_TITLE') + ARTICLE)
        cls.second = cls.create_note('content/articles/second-note', METADATA.replace(
            'language: ja', 'language: en\nrelated: [public-note]').replace(
            '交換射の検証', 'A second note') + '\n## Title {#first}\n\nA public note.\n')
        cls.build('--preview')
        cls.build('--dist')

    @classmethod
    def create_note(cls, path, source):
        directory = cls.site / path
        (directory / 'media').mkdir(parents=True)
        (directory / 'media/wire.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
        (directory / 'references.bib').write_text(BIB)
        file = directory / 'index.md'
        file.write_text(source)
        return file

    @classmethod
    def build(cls, mode):
        result = subprocess.run([sys.executable, str(cls.site / 'scripts/build.py'), mode], cwd=cls.site,
                                capture_output=True, text=True)
        if result.returncode:
            raise AssertionError(result.stderr)
        return result

    def test_published_page_has_rendered_math_refs_and_metadata(self):
        path = self.site / '_site/notes/articles/public-note/index.html'
        text = path.read_text()
        self.assertIn('<math', text)
        self.assertIn('https://limxiao.github.io/notes/articles/public-note/', text)
        self.assertIn('article:modified_time', text)
        self.assertIn('図 1', text)
        self.assertIn('href="#ref-thm:swap">定理 1</a>', text)
        self.assertIn('改訂履歴', text)
        self.assertIn('class="qed"', text)
        doc = Document(text)
        self.assertEqual(len(set(doc.ids)), len(doc.ids))
        for link in doc.links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            if not url.path:
                self.assertIn(url.fragment, doc.ids, link)
            else:
                target = path.parent / unquote(url.path)
                self.assertTrue(target.exists(), link)
        self.assertIn('cite-ref1-2', doc.ids)
        self.assertIn('ref-eq:swap', doc.ids)
        second = (path.parent.parent / 'second-note/index.html').read_text()
        self.assertIn('lang="en"', second)
        self.assertIn('Related notes', second)
        self.assertIn('href="../public-note/"', second)

    def test_public_artifacts_exclude_draft_source_media_and_metadata(self):
        output = self.site / '_site'
        self.assertTrue((output / 'notes/auth/index.html').is_file())
        self.assertNotIn('notes-editor.js', (self.site / '.preview/notes/articles/private-note/index.html').read_text())
        self.assertNotIn('notes-editor.js', (self.site / '.preview/notes/articles/public-note/index.html').read_text())
        self.assertFalse((output / 'notes/articles/private-note').exists())
        self.assertFalse(list(output.rglob('*.md')))
        self.assertFalse(list(output.rglob('*.bib')))
        for file in output.rglob('*'):
            if file.suffix in ('.html', '.xml', '.json'):
                self.assertNotIn('PRIVATE_TITLE', file.read_text())
                self.assertNotIn('private-note', file.read_text())
        atom = ET.parse(output / 'notes/feed.xml')
        self.assertEqual(len(atom.findall('{http://www.w3.org/2005/Atom}entry')), 2)
        preview = self.site / '.preview'
        self.assertTrue((preview / 'notes/articles/private-note/media/wire.svg').is_file())
        self.assertIn('PRIVATE_TITLE', (preview / 'notes/index.html').read_text())
        self.assertIn('noindex', (preview / 'notes/articles/private-note/index.html').read_text())
        self.assertNotIn('PRIVATE_TITLE', (preview / 'index.html').read_text())
        self.assertNotIn('private-note', (preview / 'sitemap.xml').read_text())
        self.assertNotIn('private-note', (preview / 'notes/feed.xml').read_text())

    def test_share_images_follow_updated_dates_and_keep_explicit_covers(self):
        notes = self.site / '_site/notes'
        images = notes / 'share'
        base = 'https://limxiao.github.io/notes/'
        source = self.public.read_text()

        def meta(page):
            doc = Document((notes / page / 'index.html').read_text())
            return {a.get('property', a.get('name')): a['content']
                    for tag, a in doc.tags if tag == 'meta' and 'content' in a}

        # Both articles were published on the 1st, updated on the 2nd.
        first = images / '20261202.png'
        self.assertEqual(list(images.iterdir()), [first])
        png = first.read_bytes()
        self.assertEqual(png[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack('>II', png[16:24]), (1200, 630))
        self.assertEqual(meta('articles/second-note')['og:image:alt'], 'Last updated 2026-12-02')
        preview = self.site / '.preview/notes'
        self.assertFalse((preview / 'share').exists())
        self.assertNotIn('og:image', (preview / 'articles/private-note/index.html').read_text())
        try:
            revision = source.replace('updated: 2026-12-02', 'updated: 2027-01-09')
            self.public.write_text(revision)
            self.build('--dist')
            for page in ['', 'articles/public-note']:
                tags = meta(page)
                self.assertEqual(tags['og:image'], base + 'share/20270109.png')
                self.assertEqual(tags['og:image:alt'], '最終更新日 2027-01-09')
                self.assertEqual((tags['og:image:width'], tags['og:image:height']), ('1200', '630'))
                self.assertEqual(tags['twitter:card'], 'summary_large_image')
                self.assertEqual(tags['twitter:image'], tags['og:image'])
                self.assertEqual(tags['twitter:image:alt'], tags['og:image:alt'])
            self.assertNotEqual(png, (images / '20270109.png').read_bytes())
            self.assertEqual(meta('articles/second-note')['og:image'], base + 'share/20261202.png')
            self.public.write_text(source.replace('kind: study', 'kind: study\nog_image: wire.svg'))
            self.build('--dist')
            tags = meta('articles/public-note')
            self.assertEqual(tags['og:image'], base + 'articles/public-note/media/wire.svg')
            self.assertNotIn('og:image:width', tags)
            self.assertFalse((images / '20270109.png').exists())
            self.assertEqual(first.read_bytes(), png)
        finally:
            self.public.write_text(source)
            self.build('--dist')

    def test_home_shows_three_latest_notes_and_index_keeps_all(self):
        root = self.site / '_site'
        original = self.public.read_text()

        def home_links():
            self.build('--dist')
            home = (root / 'index.html').read_text()
            panel = home.split('id="panel-notes"', 1)[1].split('</dialog>', 1)[0]
            self.assertIn('<h2>最近のノート</h2>', panel)
            self.assertIn('href="notes/">ノート一覧', panel)
            self.assertNotIn('研究ノート', home)
            return [link for link in Document(panel).links if link.startswith('notes/articles/')]

        try:
            self.public.write_text(original.replace('2026-12-02', '2026-12-01'))
            for slug, day in [('third', '03'), ('fourth', '04')]:
                meta = METADATA.split('revisions:')[0].replace('2026-12-01', '2026-12-' + day)
                meta = meta.replace('2026-12-02', '2026-12-' + day).replace('交換射の検証', slug)
                self.create_note('content/articles/' + slug, meta + '---\nA new note.\n')
            self.assertEqual(home_links(), ['notes/articles/fourth/', 'notes/articles/third/',
                                            'notes/articles/second-note/'])
            self.public.write_text(original.replace('updated: 2026-12-02', 'updated: 2026-12-05'))
            self.assertEqual(home_links(), ['notes/articles/public-note/', 'notes/articles/fourth/',
                                            'notes/articles/third/'])
            index = (root / 'notes/index.html').read_text()
            self.assertNotIn('研究ノート', index)
            self.assertEqual(index.count('class="note-list-item"'), 4)
            self.assertIn('../notes/articles/second-note/', Document(index).links)
        finally:
            self.public.write_text(original)
            for slug in ('third', 'fourth'):
                (self.site / 'content/articles' / slug / 'index.md').unlink(missing_ok=True)
            self.build('--dist')

    def test_ai_only_tag_is_explicit_filterable_and_inherited_by_chapters(self):
        original = self.public.read_text()
        first = self.public.with_name('one.md')
        notes = self.site / '_site/notes'
        try:
            first.write_text('第一講の内容')
            self.public.write_text(original.replace('tags: [交換射]',
                'tags: [AI-only, 交換射, "A&B"]\nchapters: {one: 第1回}'))
            self.build('--dist')
            index = (notes / 'index.html').read_text()
            self.assertIn('<option value="AI-only">', index)
            self.assertIn('href="?tag=A%26B">A&amp;B</a>', index)
            self.assertEqual(index.count('class="note-authorship"'), 1)
            for file in ['index.html', 'articles/public-note/index.html', 'articles/public-note/one/index.html']:
                page = (notes / file).read_text()
                self.assertIn('人による加筆・修正なし', page)
                self.assertEqual(page.count('?tag=AI-only">AI-only</a>'), 1)
            self.assertNotIn('AI-only', (notes / 'articles/second-note/index.html').read_text())
            self.assertEqual((notes / 'feed.xml').read_text().count('term="AI-only"'), 1)
        finally:
            self.public.write_text(original)
            first.unlink(missing_ok=True)
            self.build('--dist')

    def test_chapters_have_nested_urls_and_share_media_without_extra_feed_entries(self):
        original = self.public.read_text()
        first, second = [self.public.with_name(name + '.md') for name in ('one', 'two')]
        root = self.site / '_site'
        parent = root / 'notes/articles/public-note'
        try:
            self.public.write_text(METADATA.replace('title: 交換射の検証',
                'title: 交換射の検証\nchapters: {one: 第1回, two: 第2回}') + '概要')
            first.write_text('第一講の内容\n\n![交換射](wire.svg)')
            second.write_text('第二講の内容')
            self.build('--dist')
            overview = (parent / 'index.html').read_text()
            self.assertNotIn('第一講の内容', overview)
            self.assertIn('id="ref-sec:one" href="one/">第1回', overview)
            self.assertIn('href="two/">第2回', overview)
            page = (parent / 'one/index.html').read_text()
            self.assertIn('href="../two/"', page)
            self.assertIn('href="../"', page)
            self.assertIn('src="../media/wire.svg"', page)
            self.assertIn('href="../one/"', (parent / 'two/index.html').read_text())
            self.assertTrue((parent / 'media/wire.svg').is_file())
            self.assertIn('public-note/one/', (root / 'sitemap.xml').read_text())
            for path in ('notes/feed.xml', 'notes/index.html'):
                self.assertNotIn('public-note/one/', (root / path).read_text())
        finally:
            self.public.write_text(original)
            first.unlink(missing_ok=True)
            second.unlink(missing_ok=True)
            self.build('--dist')
        self.assertFalse((parent / 'one').exists())

    def test_arxiv_urls_preserve_old_links_and_feed_identity(self):
        original = self.public.read_text()
        part = self.public.with_name('one.md')
        root = self.site / '_site'
        notes = root / 'notes'
        url = 'https://limxiao.github.io/notes/articles/2406.17583/'
        try:
            part.write_text('![交換射](wire.svg)')
            self.public.write_text(original.replace('kind: study',
                'kind: study\narxiv_id: "2406.17583"\nchapters: {one: 第1回}'))
            self.build('--dist')
            for suffix in ('', 'one/'):
                page = (notes / 'articles/2406.17583' / suffix / 'index.html').read_text()
                self.assertIn(f'data-share="{url}{suffix}"', page)
                filename = 'one.md' if suffix else 'index.md'
                self.assertIn(f'data-source="public-note/{filename}"', page)
                self.assertIn('assets/notes-preview.js?v=', page)
                old = (notes / 'articles/public-note' / suffix / 'index.html').read_text()
                self.assertNotIn('notes-editor.js', old)
                self.assertIn(f'rel="canonical" href="{url}{suffix}"', old)
                for text in (page, old):
                    self.assertIn('property="og:image" content="https://limxiao.github.io/notes/share/20261202.png"', text)
                self.assertIn('location.search + location.hash', old)
                self.assertIn(url + suffix, (root / 'sitemap.xml').read_text())
            self.assertIn('../2406.17583/', (notes / 'articles/second-note/index.html').read_text())
            self.assertIn('articles/2406.17583/', (notes / 'index.html').read_text())
            home = (root / 'index.html').read_text()
            self.assertIn('href="notes/articles/2406.17583/"', home)
            self.assertNotIn('articles/2406.17583/one/', home)
            feed = (notes / 'feed.xml').read_text()
            self.assertIn('articles/public-note/</id>', feed)
            self.assertIn(f'href="{url}"', feed)
            for invalid in ['2406.17583', '"../outside"', '"2406X17583"']:
                self.public.write_text(original.replace('kind: study', f'kind: study\narxiv_id: {invalid}'))
                with self.assertRaisesRegex(ValueError, 'arxiv_id'):
                    read_note(self.public, True)
        finally:
            self.public.write_text(original)
            part.unlink(missing_ok=True)
            self.build('--dist')

    def test_removed_asset_is_pruned_and_revision_keeps_url(self):
        source = self.public.read_text()
        chapter = self.site / '_site/notes/articles/public-note'
        try:
            self.public.write_text(METADATA + '\n## 改訂 {#setup}\n\n改訂した本文。\n')
            self.build('--dist')
            self.assertTrue((chapter / 'index.html').is_file())
            self.assertIn('改訂した本文', (chapter / 'index.html').read_text())
            self.assertFalse((chapter / 'media/wire.svg').exists())
            self.assertFalse((self.site / '_site/notes/katex/katex.min.css').exists())
        finally:
            self.public.write_text(source)
            self.build('--dist')

    def test_invalid_references_and_draft_in_public_source_fail(self):
        note = read_note(self.public, True)
        note.source = '## Main\n\n[[eq:missing]]\n'
        with self.assertRaisesRegex(ValueError, 'Unknown cross-reference'):
            Article(note).render()
        with self.assertRaisesRegex(ValueError, 'Use published'):
            read_note(self.draft, True)

    def test_handout_columns_share_ratio_and_references_across_rows(self):
        note = read_note(self.public, True)
        note.source = r"""
## 設定

:::::: columns 62:38
::::: main-column
:::: decoration spine
::: theorem thm:main
補助欄の [[ex:side]] を参照。
:::
::: proof
次の式を用いる。

$$
S^2=I\label{eq:inside}
$$
:::
::::
:::::

::::: side-column
:::: decoration corner
::: example ex:side
[[thm:main]] の場合分け。
:::
::::
:::::
::::::

## 主欄の続き {#wide}

::: theorem thm:wide
[[eq:inside]] と同じ番号列を使う。

$$
I^2=I\label{eq:wide}
$$
:::
"""
        article = Article(note)
        html = article.render()
        self.assertEqual(article.column_ratio, ('62', '38'))
        self.assertIn('<span class="note-proof-label"><em lang="en">Proof.</em></span>', html)
        self.assertIn('<aside class="note-side-column" aria-label="補助欄">', html)
        self.assertIn('href="#ref-ex:side">具体例 2</a>', html)
        self.assertIn('href="#ref-eq:inside">(1)</a>', html)
        self.assertIn('href="#ref-eq:wide" aria-label="数式 (2)"', html)
        self.assertRegex(html, r'</aside>\s*</div>\s*<h2 id="ref-sec:wide">')
        self.assertIn('定理</span> <span class="environment-number">3</span>', html)

        invalid_layout = note.source.replace('62:38', '62:39')
        invalid_order = note.source.replace('main-column', 'side-column', 1)
        pair = note.source[note.source.index(':::::: columns'):note.source.index('## 主欄の続き')]
        conflicting_layout = note.source + '\n' + pair.replace('62:38', '65:35')
        for invalid in (invalid_layout, invalid_order, conflicting_layout):
            with self.subTest(source=invalid):
                note.source = invalid
                with self.assertRaisesRegex(ValueError, 'columns'):
                    Article(note).render()

    def test_heading_comparisons_are_only_in_local_preview(self):
        previews = self.site / '.preview/notes/heading-designs'
        gallery = Document((previews / 'index.html').read_text())
        self.assertEqual([link for link in gallery.links if len(link) == 3 and link[:2].isdigit()],
                         [f'{i:02d}/' for i in range(1, 17)])
        for i in range(1, 17):
            html = (previews / f'{i:02d}/index.html').read_text()
            self.assertIn(f'data-heading-design="{i:02d}"', html)
            self.assertIn('noindex', html)
            self.assertIn('ref-thm:split', html)
            self.assertIn('note-side-column', html)
        public = self.site / '_site'
        self.assertFalse((public / 'notes/heading-designs').exists())
        for name in ('notes/index.html', 'notes/feed.xml', 'sitemap.xml'):
            self.assertNotIn('heading-designs', (public / name).read_text())

    def test_per_kind_numbering_preserves_imported_statement_references(self):
        note = read_note(self.public, True)
        note.meta['statement_numbering'] = 'per-kind'
        note.source = """## A
### B
#### C
##### D
###### E {#deep}

::: definition def:item
Definition text.
:::

::: proposition prop:item
Proposition text.
:::

[[def:item]] [[prop:item]]
"""
        article = Article(note)
        html = article.render()
        self.assertIn('href="#ref-def:item">定義 1</a>', html)
        self.assertIn('href="#ref-prop:item">命題 1</a>', html)
        self.assertIn('<h6 id="ref-sec:deep">', html)
        self.assertEqual(article.toc[-1][2], '1.1.1.1.1')


if __name__ == '__main__':
    unittest.main()
