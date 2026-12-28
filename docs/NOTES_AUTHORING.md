# ノート執筆マニュアル

## 公開記事をブラウザで編集する

1. [ノート一覧](https://limxiao.github.io/notes/)から記事、表紙、各章のいずれかを開き、「編集」を押します。節の鉛筆ボタンから始めると、その見出しにカーソルが移ります。
2. 「GitHub でログイン」を押し、別のタブでサイト所有者のアカウントを認証します。元のタブに GitHub 上の最新の Markdown が開きます。
3. 「分割」では入力した本文や数式がすぐにプレビューに反映されます。狭い画面では上下に並びます。「原稿」「プレビュー」で片方に集中することもできます。編集内容は自動保存されません。閉じる前に必要な原稿を手元に控えてください。
4. 「変更案を作成」を押して確認すると、専用ブランチに原稿を保存し、下書きのプルリクエストを作ります。**この時点で原稿と差分は GitHub で誰でも読めます。** 非公開の原稿は下記の `drafts/` を使ってください。
5. 「GitHub で変更案を確認」を開き、`Build note proposal` の成功と生成ファイルの差分を確認します。プレビューは執筆用の簡易表示です。参考文献、相互参照、図の存在、組版の最終確認にはビルド結果を使います。修正は同じブランチで行います。更新日や各章の題名、`AI-only` タグは表紙の設定で確認します。
6. 内容を確認して `Ready for review` に切り替え、マージします。GitHub Pages が `main` の更新を配信します。取り下げる場合はマージせずに閉じます。

認証やサーバーの設定は [編集機能の運用手順](NOTES_EDITOR.md) にまとめています。

## 1. ローカルで開く

編集と再生成には Python 3.12〜3.14、Node.js 22.12 以上と npm を使います。リポジトリのルートで初回だけ依存関係を導入します。

~~~sh
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/notes/requirements.txt
npm ci --prefix scripts/notes
~~~

下書き込みのプレビューを生成して、ループバックで配信します。

~~~sh
.venv/bin/python scripts/build.py --preview
python3 -m http.server 8765 --bind 127.0.0.1 --directory .preview
~~~

[ノート一覧](http://127.0.0.1:8765/notes/) を開きます。記事を保存したら、別のターミナルで生成コマンドを再実行してページを再読み込みします。プレビューを停止するときはサーバーのターミナルで Ctrl+C を押します。

公開候補を点検する場合は、`scripts/build.py --dist` で `_site/` に配信用ファイルだけを生成し、上のサーバーコマンドの `.preview` を `_site` に替えます。プレビュー用の `.preview/` には非公開記事が入るため、ローカルのループバックで使います。

## 2. 新しい記事を作る

~~~sh
mkdir -p drafts
cp -R docs/note-template drafts/my-note
~~~

`drafts/my-note/index.md` の冒頭にある YAML と、その下の Markdown を編集します。`my-note` は小文字の英数字とハイフンで付ける記事IDです。公開後はタイトルを変更してもフォルダ名を維持すると、`/notes/articles/my-note/` の URL を保てます。

| キー | 内容 |
| --- | --- |
| `title`、`subtitle`、`summary` | 題名、副題、概要。題名と概要は必須、副題は状況に応じて省略可能 |
| `language` | `ja` または `en`。見出しラベルや目次・引用の補助表示にも反映 |
| `kind` | `exposition` 解説、`study` 学習、`reading` 論文講読、`research` 研究、`technical` 技術、`tutorial` チュートリアル |
| `status` | `draft` 下書き、`sample` ローカルの機能見本、`published` 公開 |
| `fields`、`tags` | YAML の文字列リスト。`fields` は1件以上。表記を揃えると絞り込みやすい |
| `published`、`updated`、`scheduled` | `YYYY-MM-DD`。公開には実際の公開日と更新日が必要。予定日は任意の表示用 |
| `revisions` | `date` と `note` の組を古い順に並べると、記事末尾に新しい順で表示 |
| `related` | 関連記事のフォルダ名のリスト。公開記事からは公開済みの記事を指定 |
| `og_image` | 省略すると更新日の画像を自動生成。独自の画像を使う場合は `media/cover.png` に置き、値に `cover.png` を記入 |

論文番号を公開URLに使う場合は、親記事の YAML に `arxiv_id: "2406.17583"` のように引用符付きで指定します。原稿のフォルダ名と `related` 用のIDは維持し、親記事と各回を `/notes/articles/2406.17583/` 配下に生成します。元のフォルダ名のURLからは新しいページに転送します。

### 共有リンクの画像

公開用ビルドでは、記事の `updated` を上段の西暦4桁と下段の月日4桁に分けて描きます。例として `2027-01-09` なら上段は `2027`、下段は `0109` です。1200 × 630 px の画像の中央を正方形に切り取っても、すべての数字が収まります。

各章・各回には親記事の更新日を、ノート一覧には公開記事の最新の更新日を使います。旧URLも転送先と同じ画像を指定します。更新日の変更後は、再生成された HTML と `notes/share/YYYYMMDD.png`、管理用の `notes/.generated.json` を合わせて反映します。確認には `--dist` で生成した `_site/notes/share/` を使います。`--preview` では共有用のメタデータと日付画像を生成しません。

### タグと執筆方法の表示

記事の `tags` に、一覧から絞り込めるタグを指定します。例えば `tags: [AI-only, 圏論]` と書くと、[AI-only の一覧](https://limxiao.github.io/notes/?tag=AI-only)と「圏論」の両方から記事を探せます。

[Zhang と Gosline（2023）](https://doi.org/10.1017/jdm.2023.37) の分類にならい、`AI-only` は本文のすべてを AI が生成し、人が加筆・修正していない場合にだけ使います。ノート一覧、記事の冒頭、連載の表紙と各章に説明を添えて表示します。後から人が本文を編集した場合はこのタグを外します。タグのない記事の執筆方法は未指定です。

### トップページの「最近のノート」

公開済みのノートのうち、`updated` が新しい順に3件を Notes パネルに表示します。同じ更新日なら `published` が新しい順です。初回は両方に公開日を入れ、改訂時は `updated` を変更して再生成します。4件目以降も [ノート一覧](https://limxiao.github.io/notes/) にはすべて残ります。

### 講義を子ページに分ける

全体の概要を `index.md` に書き、先頭の YAML に公開する回のスラッグと表示名を順に指定します。

~~~yaml
chapters:
  lecture-01: 第1回　基礎圏論入門
  lecture-02: 第2回　関手・自由圏・構文と意味論
~~~

同じディレクトリの `lecture-01.md`、`lecture-02.md` に各回の本文を書きます。子ページでは YAML や記事タイトルを重ねず、親記事と同じ `media/` と `references.bib` を使います。公開時には子ページが `<親記事のURL>/lecture-01/` などに生成されます。Notes 一覧・Atom には親だけ、サイトマップには親と各回を掲載します。公開済みの回に講義ノートを追記するときは該当する Markdown と親記事の更新日を編集し、スラッグを維持します。

## 3. 見出し・相互参照・脚注

記事タイトルはレイアウトで `h1` になります。本文の見出しは `##` から始め、`######` まで一段ずつ下げられます。見出しから節番号と目次が自動生成されます。公開後も同じリンクを保ちたい節には、末尾に `{#slug}` を付けます。

~~~markdown
## 交換射 {#swap}
[[sec:swap]]、[[def:swap]]、[[eq:swap]]、[[fig:swap]] を参照。[^sign]

[^sign]: 符号についての補足を書く。
~~~

参照キーは同じ記事内で一意にします。図・数式・節の固定キーはそれぞれ `fig:`、`eq:`、`sec:` を使います。記事をまたぐ場合は通常の Markdown リンクで `../another-note/#ref-sec:some-section` を指定します。ページ内の表示番号は、節や定理を追加すると変わることがあります。

## 4. 数式を書く

本文では `$...$`、独立した式では前後に空行を置いて `$$` で囲みます。ディスプレイ数式に番号を付けるには、最後に `\label{eq:slug}` を書きます。本文からは `[[eq:slug]]` で参照します。

~~~markdown
$\ket{01}= \ket{0}\otimes\ket{1}$ とする。

$$
\begin{align}
S^2 &= \id,\\
P_\pm &= \tfrac12(\id\pm S).
\end{align}
\label{eq:projection}
$$

$$
M=\begin{pmatrix}0&1\\1&0\end{pmatrix},\qquad
\chi(n)=\begin{cases}1&n\ge0\\0&n<0.\end{cases}
$$
~~~

`align` と `align*` は `aligned` として組版します。式番号はブロック単位です。行ごとに別の番号が必要な場合はディスプレイを分けます。ページ全体の幅を超える式は数式領域内で横スクロールできます。共通マクロは `scripts/notes/macros.json` にあります。IPA などは通常の本文に Unicode で入力できます。初期状態では `\C`、`\R`、`\id`、`\Hom`、`\Vect`、`\bra{...}`、`\ket{...}`、`\braket{...}{...}` が使えます。

## 5. 定義、定理、証明、具体例

環境の先頭と末尾を `:::` で囲みます。先頭行のキーは相互参照用で、`| 題名` は省略できます。番号を振る環境は標準で記事内の共通連番を使います。元の原稿に合わせて定義・命題・定理などを種類別に番号付けするときは、記事設定に `statement_numbering: per-kind` を指定します。個々の環境では `*` で番号を省略できます。証明には自動で終端記号が付きます。環境内に別の環境を置くときは、外側のコロン列を一本以上長くします。

~~~markdown
::: theorem thm:split | 対称・反対称分解
任意の $x$ は $P_+x+P_-x$ と書ける。
:::

::: proof | 射影の和
$P_++P_-=\id$ を用いる。
:::

:::: example ex:qubit | 二次元の場合
1. 積基底を固定する。
2. [[thm:split]] の分解を適用する。

::: remark *
場の標数が $2$ のときは $1/2$ が定義できない。
:::
::::
~~~

使用できる環境は `definition`、`axiom`、`proposition`、`lemma`、`theorem`、`corollary`、`proof`、`example`、`remark`、`exercise`、`notation`、`conjecture`、`note`（補足）、`intuition`（直観）です。

### ゼミ資料の主欄・補助欄

広い画面では、記事本文の右側に補助欄の幅を全編で確保します。対応する例や補足を右に出したい箇所では、記事の最上位で `columns` を開き、その中に `main-column`、`side-column` を順に一つずつ書きます。通常の段落は主欄に入り、その位置の補助欄は空きます。欄間を除いた幅は標準で65対35です。`columns 62:38` のように合計100の整数比を一度指定すると、記事全体に適用されます。

~~~markdown
:::::: columns
::::: main-column
:::: decoration spine
::: theorem thm:split | 対称・反対称分解
$T=T_+\oplus T_-$ が成り立つ。
:::

::: proof
$P_++P_-=\id_T$ を用いる。
:::
::::
:::::

::::: side-column
:::: decoration corner
::: example *
$\ket{01}+\ket{10}$ は交換で不変。
:::
::::

:::: decoration tint
::: note *
射影の定義には $2$ で割れることを使う。
:::
::::

::: intuition *
交換で変わらない成分と、符号だけが変わる成分に分ける。
:::
:::::
::::::
~~~

`decoration` は囲った範囲だけに作用します。`spine` は一本の縦罫、`corner` はかぎ罫、`tint` は淡い色面、`none` は無装飾です。主欄の縦罫は、定理と直後の証明をひとまとまりに囲うことで連結します。二欄の節では数学環境の見出しを左に揃え、証明は斜体の *Proof.* で始まります。番号と参照先は二欄の前後で共有します。

広い数式や表は主欄内で横にスクロールでき、図は主欄の幅に収まります。狭い画面とブラウザ印刷では、各補助項目を対応する本文の直後に表示します。印刷では長い証明を途中で改ページできます。

ローカルプレビューの「数学環境の見出し16案を比較」では、同じ本文と補助欄を使って見出しを見比べられます。

## 6. 可換図式、文字列図、ZX 図式を追加する

記事内の `media/` に図を置きます。SVG を使うとブラウザの拡大や印刷に適しています。Web 用の SVG は `viewBox` を指定し、外部フォントや画像への参照を避けます。TikZ-cd からは `standalone` クラスで切り出した PDF を `dvisvgm --pdf` などで SVG に変換する方法があります。雑誌原稿と共有するときは TeX ソースを元の作業場所に保存します。ビルドで複製する画像は、記事が実際に使用するものと共有用画像です。

~~~markdown
::: figure fig:swap
![左上の V は右下へ、左下の W は右上へ移る。](swap.svg)

交換射 $\sigma_{V,W}$ の文字列図。左から右へ読む。
:::
~~~

画像の行とキャプションの間に空行を置きます。図番号は自動で付き、本文からは `[[fig:swap]]` を参照します。可換図式なら矢印の始点・終点と等式、文字列図なら方向・線の接続、量子回路ならゲートの作用を代替テキストや本文にも記します。通常の ZX と Spin-ZX の図版は、それぞれの定義・凡例・出典が分かるようにします。解説中で用いる変形は、その版の定義と規則を参照して確認します。

SVG、PNG、JPEG、WebP、AVIF を掲載できます。ファイル名は小文字の英数字・ピリオド・ハイフン・アンダースコアを使用します。著者が信頼できる図版を使用し、アップロード前に外部参照や不要なメタデータを点検します。

## 7. 参考文献を管理する

記事フォルダに `references.bib` を置きます。本文で最初に現れた順に番号が決まり、同じキーは同じ番号になります。ページ・節・式番号は引用箇所ごとに書けます。引用番号を選ぶと記事末尾へ移動し、参考文献の ↩ から各引用位置に戻れます。

~~~markdown
ストリング図式の対称性については [@selinger, §3.5] を参照。
~~~

~~~bibtex
@incollection{selinger,
  author    = {Peter Selinger},
  title     = {A Survey of Graphical Languages for Monoidal Categories},
  booktitle = {New Structures for Physics},
  publisher = {Springer},
  year      = {2011},
  pages     = {289--355},
  doi       = {10.1007/978-3-642-12821-9_4},
  eprint    = {0908.3347},
  archivePrefix = {arXiv},
  url       = {https://arxiv.org/abs/0908.3347}
}
~~~

最低限 `author`、`title`、`year` が必要です。掲載誌なら `journal`、書籍中なら `booktitle`、出版社なら `publisher` を書きます。著者の区切りは BibTeX の `and` です。arXiv の節番号などを指すときは、必要に応じて `v2` のように版も指定します。

## 8. 折りたたみ、表、コード、表示切り替え

ネイティブの折りたたみは JavaScript が無効でも開けます。コードのフェンスには任意で言語名を付けます。クリップボードが利用できる環境では、コードと記事 URL にコピーボタンが表示されます。

~~~markdown
::: disclosure 解答
補足の説明や数式を記入。
:::

| $x$ | $Sx$ |
| --- | --- |
| $\ket{01}$ | $\ket{10}$ |

```python
print("tensor swap")
```
~~~

`views` の内側に `view` を最低2個書くと、同じ対象を別表現で比較できます。JavaScript 無効時と印刷時は個々の表示を順に読めます。

~~~markdown
:::: views
::: view 行列
$S=\begin{pmatrix}0&1\\1&0\end{pmatrix}$ を、$\ket{01},\ket{10}$ の張る部分空間に制限して考える。
:::
::: view 基底の作用
$\ket{01}$ と $\ket{10}$ が入れ替わる。
:::
::::
~~~

入力値に応じた計算や段階的なアニメーションを追加する場合は、まず静的な説明を本文に書き、その上で `assets/notes.js` とコンパイラに明示的な機能を追加します。Markdown は記事内の生 HTML や任意 JavaScript を実行しません。

## 9. 公開・改訂

1. 下書きは `drafts/` で執筆し、Git の管理外に置きます。公開する本文・図版・BibTeX だけを同じスラッグの `content/articles/<slug>/` に移します。
2. `status: published` と `published`、`updated` を設定します。予定日の到来に合わせた操作は手動です。
3. `--dist` をビルドして、一覧・記事・Atom・サイトマップを確認します。当初のブランチ配信方式で公開する前に、引数なしの `scripts/build.py` も実行し、リポジトリ直下の生成物を更新します。
4. 以下を実行し、ソースと生成 HTML、フィード、サイトマップ、使用画像を同じコミットで更新します。

~~~sh
.venv/bin/python scripts/build.py
.venv/bin/python -m unittest discover -s tests -v
node --test tests/*.test.mjs
git status --short
git diff --check
git ls-files -- drafts .preview
~~~

5. GitHub Pages の既存の配信元が `main` のルートであることを確認し、レビュー済みの変更を本番ブランチに反映します。GitHub Actions の既存の Pages 配信結果、公開 URL、フィードとサイトマップを確認します。公開前の原稿を公衆に見せられない間は、公開リポジトリの作業ブランチにも送信しないでください。

改訂ではスラッグと固定アンカーを維持し、公開日を保ったまま `updated` と `revisions` を更新します。参照した式・定理を改名する場合は、元のキーを残せるかを検討します。公開を取り下げる際は記事ソースを公開用のフォルダから移し、本番用ビルドを実行すると配信 URL・一覧・フィードから外れます。公開リポジトリの履歴に含まれた原稿は履歴から参照できます。

## 10. 印刷と PDF

ブラウザの印刷から A4 の PDF を保存できます。印刷時はナビゲーションと操作ボタンを省き、図・式番号・引用と、折りたたみの本文を含めます。長い式や表は、印刷プレビューでも右端を確認し、必要に応じて式の行や表を分けます。

既存の LuaLaTeX/LuaTeX-ja 試作との連携では、同じ Markdown、数式、BibTeX、元の図版を出発点にできます。将来は Pandoc で Markdown と BibTeX を読み、Lua フィルターで `:::` の環境、`[[...]]`、式と図のラベルを既存の定理環境・LaTeX コマンドへ写す方針です。Web の図版と TeX の図版で書体や矢印が食い違う場合は、TikZ-cd のソースを共有元とします。ブラウザ印刷と LaTeX 版は別の出力経路です。

## 11. エラーの見方

| 症状 | 確認すること |
| --- | --- |
| 記事が一覧に出ない | `<slug>/index.md` の位置、`status`、サーバーの公開ディレクトリ |
| `Expected YAML front matter` | ファイルの冒頭と末尾の区切り `---`、インデント、題名に含まれるコロンのクォート |
| `Unexpected build path` | `notes/.generated.json` はビルド管理用。手動で追記した場合は Git の差分と照合 |
| `KaTeX parse error` | 表示された TeX、ブロックを囲う空行と `$$`、マクロ名、KaTeX が対応する環境 |
| `Unknown cross-reference` | キーが存在するか、綴りが同じか、数式ラベルがディスプレイ末尾にあるか |
| `Unknown citation key` | 記事と同じフォルダの `references.bib`、キー、BibTeX のフィールドの書式 |
| 図が読み込めない | `media/` のファイル名と拡張子、画像の代替テキスト |
| 反映が古い | ビルドの成功、サーバーが配信しているフォルダ、再読み込み |
