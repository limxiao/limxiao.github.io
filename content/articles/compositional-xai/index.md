---
title: 合成的解釈可能性を理解するための圏論入門
subtitle: 『Towards Compositional Interpretability for XAI』輪読会の事前講義案（全6回）
summary: AIモデルを部品に分けたとき、各部品の働きから全体の振る舞いをどう説明できるか。射の合成からストリング図式、確率的な処理を経て、合成的モデルと解釈の定義を読む。
language: ja
kind: reading
status: published
published: 2026-12-17
updated: 2026-12-17
fields: [圏論, 人工知能]
tags: [モノイダル圏, ストリング図式, 説明可能なAI, 輪読会]
---

対象論文は Sean Tull ほかによる [*Towards Compositional Interpretability for XAI*](https://arxiv.org/abs/2406.17583) [@tull2024]。全6回を通じて、参加者が [§3の図式](https://arxiv.org/pdf/2406.17583#page=15) を自分で読み、[§4の合成的モデル](https://arxiv.org/pdf/2406.17583#page=22) と [§4.1の解釈](https://arxiv.org/pdf/2406.17583#page=24) を具体例で説明できるようになることを目指す。

:::::: columns 67:33
::::: main-column
::: figure fig:roadmap
![基礎圏論から関手、モノイダル圏、ストリング図式、圏論的確率論を経て合成的モデルの精読に進む。](roadmap.png)

全6回の学習順序。各節の番号が講義の回に対応する。
:::
:::::

::::: side-column
:::: decoration tint
**講義の進め方**

復習と小問から始め、新しい概念を具体例と図式で確かめる。演習の後は、論文の対応箇所を読み、疑問点を共有する。

各回の「用語と重要度」を開くと、英語表記と精読に向けた優先度を確認できる。★が多い項目ほど重点的に扱う。
::::
:::::
::::::

## 基礎圏論入門 {#lecture-01}

**第1回の問い**　計算や処理をどのように抽象化するか。　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)

:::::: columns 67:33
::::: main-column
**講義内容**

1. AIの解釈可能性に圏論を使う理由
2. 集合・写像・関数合成の復習
3. 対象・射・圏の定義
4. 結合律・恒等射・単位律
5. 集合、有限集合、ベクトル空間、行列の例
6. 可換図式と同型射
7. 理解確認と質疑
:::::

::::: side-column
:::: decoration tint
**到達目標**

圏論の基本的な記法を読めるようになる。
::::
:::::
::::::

::: disclosure 用語と重要度（第1回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| 圏 | Category | ★★★★★ |
| 対象 | Object | ★★★★★ |
| 射 | Morphism | ★★★★★ |
| 始域・終域 | Domain / Codomain | ★★★★★ |
| 射の合成 | Composition | ★★★★★ |
| 恒等射 | Identity morphism | ★★★★★ |
| 結合律 | Associativity | ★★★★★ |
| 単位律 | Unit laws | ★★★★★ |
| 可換図式 | Commutative diagram | ★★★★☆ |
| 同型射 | Isomorphism | ★★★★☆ |
:::

:::::: columns 67:33
::::: main-column
**合成できる条件を読む。** 射 $f:A\to B$ と $g:B\to C$ は、$f$ の終域と $g$ の始域が一致するので $g\circ f:A\to C$ と合成できる。さらに $h:C\to D$ を加え、結合律と単位律を確認する。

$$
\begin{aligned}
h\circ(g\circ f)&=(h\circ g)\circ f,\\
\id_B\circ f&=f=f\circ\id_A.
\end{aligned}
$$

ニューラルネットワークの各層を射として見ると、入力から出力までの計算は次のように表せる。

$$
X\xrightarrow{f_1}H_1\xrightarrow{f_2}H_2\xrightarrow{f_3}Y,
\qquad F=f_3\circ f_2\circ f_1.
$$
:::::

::::: side-column
:::: decoration tint
**演習例**

- 射が合成可能か判定する。
- 行列の積と射の合成を対応させる。
- 可換図式を等式に書き直す。
- 与えられた構造が圏の公理を満たすか調べる。
::::
:::::
::::::

## 関手・自由圏・構文と意味論 {#lecture-02}

**第2回の問い**　抽象的な構造にどう意味を与えるか。　対応箇所　[§4](https://arxiv.org/pdf/2406.17583#page=22)

:::::: columns 67:33
::::: main-column
**講義内容**

1. 射の合成と恒等射の復習
2. 関手の定義と具体例
3. 構造を保存するとはどういうことか
4. 有向グラフと自由圏
5. 生成子と関係式
6. 構文と意味論
7. Definition 5への導入と質疑
:::::

::::: side-column
:::: decoration tint
**到達目標**

抽象的なモデル構造と具体的な実装の関係を理解する。
::::
:::::
::::::

::: disclosure 用語と重要度（第2回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| 関手 | Functor | ★★★★★ |
| 構造保存 | Structure preservation | ★★★★★ |
| 有向グラフ | Directed graph | ★★★★☆ |
| 自由圏 | Free category | ★★★★★ |
| 生成子 | Generator | ★★★★★ |
| 関係式 | Relations / Equations | ★★★★☆ |
| 構文 | Syntax | ★★★★★ |
| 意味論 | Semantics | ★★★★★ |
| 普遍性 | Universal property | ★★★☆☆ |
:::

:::::: columns 67:33
::::: main-column
**構造を保つとは何か。** 関手 $F:\mathcal C\to\mathcal D$ は、射の合成と恒等射を保存する。

$$
\begin{aligned}
F(g\circ f)&=F(g)\circ F(f),\\
F(\id_A)&=\id_{F(A)}.
\end{aligned}
$$

::: figure fig:functor
![上段の対象 A、B、C と射 f、g が、下段の F(A)、F(B)、F(C) と射 F(f)、F(g) に対応する。](functor.png)

関手 $F$ による抽象的な構造と具体的な実装の対応。
:::

有向グラフから作る自由圏では、頂点が対象、辺をつないだ道が射になる。各辺に具体的な関数を割り当てると、道に沿った関数の合成が定まる。第6回ではこの考えを並列合成のある図式に広げ、Definition 5 の表現関手を読む。
:::::

::::: side-column
:::: decoration tint
**演習例**

- 与えられた対応が関手か判定する。
- 有向グラフから自由圏の対象と射を列挙する。
- 同じ構造に異なる具体的な関数を割り当てる。
- 生成子への割り当てから合成射の意味を計算する。
::::
:::::
::::::

## モノイダル圏 {#lecture-03}

**第3回の問い**　複数の処理をどう組み合わせるか。　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)

:::::: columns 67:33
::::: main-column
**講義内容**

1. 関手と構造保存の復習
2. 並列合成を導入する動機
3. モノイダル積
4. 単位対象
5. 結合子・単位子・厳密化の考え方
6. 対称モノイダル圏
7. 交換法則
8. モノイダル関手
9. 理解確認
:::::

::::: side-column
:::: decoration tint
**到達目標**

逐次合成と並列合成を統一的に理解する。
::::
:::::
::::::

::: disclosure 用語と重要度（第3回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| モノイダル圏 | Monoidal category | ★★★★★ |
| モノイダル積 | Monoidal product | ★★★★★ |
| 単位対象 | Monoidal unit | ★★★★★ |
| 双関手 | Bifunctor | ★★★★☆ |
| 結合子 | Associator | ★★★☆☆ |
| 左・右単位子 | Left / Right unitor | ★★★☆☆ |
| 対称性 | Symmetry | ★★★★★ |
| 厳密モノイダル圏 | Strict monoidal category | ★★★★☆ |
| 対称モノイダル圏 | Symmetric monoidal category | ★★★★★ |
| モノイダル関手 | Monoidal functor | ★★★★★ |
| 交換法則 | Interchange law | ★★★★★ |
:::

:::::: columns 67:33
::::: main-column
**逐次合成と並列合成。** $f:A\to B$ と $g:B\to C$ を順につなぐと $g\circ f:A\to C$ になる。一方、$u:A\to C$ と $v:B\to D$ を並べると $u\otimes v:A\otimes B\to C\otimes D$ になる。両方の合成を結ぶのが交換法則である。

$$
(g_1\otimes g_2)\circ(f_1\otimes f_2)
=(g_1\circ f_1)\otimes(g_2\circ f_2).
$$

| 圏 | 射 | モノイダル積 | 単位対象 |
| --- | --- | --- | --- |
| $\mathbf{Set}$ | 関数 | 直積 | 一点集合 |
| $\mathbf{FinVect}$ | 線形写像 | テンソル積 | 基礎体 |
| $\mathbf{FinVect}$ | 線形写像 | 直和 | 零空間 |
| $\mathbf{FStoch}$ | 確率的行列 | 対象の直積 | 一点集合 |

同じ有限次元ベクトル空間の圏にも異なるモノイダル構造を入れられる。五角形公理と三角形公理は概要を紹介し、整合性定理の証明は省略する。
:::::

::::: side-column
:::: decoration tint
**演習例**

- モノイダル積を含む射の始域・終域を答える。
- Setで並列合成を計算する。
- テンソル積と直和の違いを確認する。
- 交換法則を具体的な関数で確かめる。
::::
:::::
::::::

## ストリング図式と図式的推論 {#lecture-04}

**第4回の問い**　図を使ってどう数学的に推論するか。　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)・[§9.3](https://arxiv.org/pdf/2406.17583#page=71)

:::::: columns 67:33
::::: main-column
**講義内容**

1. モノイダル圏の復習
2. ワイヤー・箱・恒等射
3. 逐次合成と並列合成
4. 状態・効果・スカラー
5. 対称性とワイヤーの交差
6. 図式の等式と変形
7. 数式と図式の相互変換演習
8. 論文の図式の読解
:::::

::::: side-column
:::: decoration tint
**到達目標**

論文中のストリング図式を自力で読み書きする。
::::
:::::
::::::

::: disclosure 用語と重要度（第4回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| ストリング図式 | String diagram | ★★★★★ |
| ワイヤー | Wire | ★★★★★ |
| 箱 | Box | ★★★★★ |
| 状態 | State | ★★★★★ |
| 効果 | Effect | ★★★★☆ |
| スカラー | Scalar | ★★★★☆ |
| 逐次合成 | Sequential composition | ★★★★★ |
| 並列合成 | Parallel composition | ★★★★★ |
| 図式の等式 | Diagrammatic equality | ★★★★★ |
| 書き換え | Rewriting | ★★★★★ |
:::

:::::: columns 67:33
::::: main-column
**図を下から上に読む。** ワイヤーは対象を、箱は射を表す。箱を通らずにそのまま伸びるワイヤーは恒等射を表す。

::: figure fig:composition
![左は f の後に g、中央は f と g を並列に配置し、右は並列の出力を h に渡す。入力は下、出力は上。](composition.png)

左から逐次合成、並列合成、並列合成の結果を一つの処理に渡す図式。
:::

[[fig:composition]] の左、中央、右をそれぞれ独立した例として式に直す。

$$
\begin{aligned}
g\circ f &: A\to C,\\
f\otimes g &: A\otimes B\to C\otimes D,\\
h\circ(f\otimes g) &: A\otimes B\to E.
\end{aligned}
$$

単位対象を $I$ とすると、状態は $I\to A$、効果は $A\to I$、スカラーは $I\to I$ という型を持つ。等しい部分図式を置き換える操作は、論文の [§9.3 Rewrite explanations](https://arxiv.org/pdf/2406.17583#page=71) で説明に用いられる。
:::::

::::: side-column
:::: decoration tint
**演習例**

- 数式から図式を描き、図式から数式を復元する。
- 2つの図式が等しいか判定する。
- 交換法則を図式で説明する。
- 部分図式を書き換えて全体の等式を示す。
::::
:::::
::::::

## 圏論的確率論入門 {#lecture-05}

**第5回の問い**　情報の複製・破棄と確率的な処理をどう表すか。　対応箇所　[§3.1](https://arxiv.org/pdf/2406.17583#page=18)・[§3.2](https://arxiv.org/pdf/2406.17583#page=19)

:::::: columns 67:33
::::: main-column
**講義内容**

1. ストリング図式の復習
2. コピーと破棄
3. 可換余モノイドとその公理
4. Discard-categoryとCD-category
5. チャネルとマルコフ圏
6. 確率的行列とFStoch
7. 確率分布・周辺化・合成の図式演習
8. 理解確認と質疑
:::::

::::: side-column
:::: decoration tint
**到達目標**

情報のコピー・破棄と確率的な処理を図式で表現する。
::::
:::::
::::::

::: disclosure 用語と重要度（第5回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| コピー | Copy | ★★★★★ |
| 破棄 | Discard | ★★★★★ |
| 可換余モノイド | Commutative comonoid | ★★★★☆ |
| 破棄操作を持つ圏 | Discard-category | ★★★★★ |
| コピー・破棄を持つ圏 | CD-category | ★★★★★ |
| チャネル | Channel | ★★★★★ |
| マルコフ圏 | Markov category | ★★★★☆ |
| 確率的行列 | Stochastic matrix | ★★★★★ |
| 周辺化 | Marginalisation | ★★★★★ |
| 条件付き確率 | Conditional probability | ★★★★☆ |
:::

:::::: columns 67:33
::::: main-column
**情報を複製する、あるいは捨てる。** 集合の圏ではコピーは $x\mapsto(x,x)$、破棄は一点集合への写像 $x\mapsto *$ に対応する。

::: figure fig:copy-discard
![下から上へ読む。左は X の線が二本に分岐し、右は X の線が破棄記号で終わる。](copy-discard.png)

左は $\mathrm{copy}_X:X\to X\otimes X$、右は $\mathrm{discard}_X:X\to I$。
:::

有限集合を対象に、非負行列を射とする $\mathbf{Mat}_{\mathbb R_+}$ と、確率的行列を射とする $\mathbf{FStoch}$ を比較する。確率的な射 $X\xrightarrow{f}Y\xrightarrow{g}Z$ を合成すると、中間変数 $y$ について和を取る計算になる。

$$
(g\circ f)(z\mid x)=\sum_y g(z\mid y)f(y\mid x).
$$

**コピーの前後で何が変わるか。** 決定論的な関数について成立する次の等式は、確率的な射では一般には成立しない。

$$
\mathrm{copy}_Y\circ f=(f\otimes f)\circ\mathrm{copy}_X.
$$

公平なコインを一度投げて結果を複製する場合と、独立に二度投げる場合を比べる。

| 結果 | 一度投げて複製 | 独立に二度投げる |
| --- | ---: | ---: |
| 表・表 | $1/2$ | $1/4$ |
| 表・裏 | $0$ | $1/4$ |
| 裏・表 | $0$ | $1/4$ |
| 裏・裏 | $1/2$ | $1/4$ |

一方の結果だけを見れば、どちらも表が出る確率は $1/2$ である。二つの結果が一致する確率は、複製なら $1$、独立に投げると $1/2$ になる。周辺分布が同じでも同時分布は異なる。
:::::

::::: side-column
:::: decoration tint
**演習例**

- コピーと破棄の公理を図式で確認する。
- 確率分布を状態として表す。
- 確率的行列の積を射の合成として計算する。
- 同時分布から周辺分布を求める。
- コインを一度投げて結果を複製する場合と、独立に二度投げる場合を比較する。
::::
:::::
::::::

## 合成的モデルと解釈可能性 {#lecture-06}

**第6回の問い**　モデルの構造・計算・人間による解釈をどう結びつけるか。　対応箇所　[§4](https://arxiv.org/pdf/2406.17583#page=22)・[§4.1](https://arxiv.org/pdf/2406.17583#page=24)

:::::: columns 67:33
::::: main-column
**講義内容**

1. 第1〜5回の総復習
2. モノイダルシグネチャと生成子
3. 自由モノイダル圏の構成
4. 表現関手と構文・意味の対応
5. Definition 5の精読
6. Definition 7の精読
7. 簡単なAIモデルを用いた総合演習
8. 質疑と輪読への接続
:::::

::::: side-column
:::: decoration tint
**到達目標**

論文の中心的な定義を自力で読み、具体例に適用する。
::::
:::::
::::::

::: disclosure 用語と重要度（第6回）

| 概念 | 英語 | 重要度 |
| --- | --- | --- |
| モノイダルシグネチャ | Monoidal signature | ★★★★★ |
| 生成子 | Generator | ★★★★★ |
| 自由モノイダル圏 | Free monoidal category | ★★★★★ |
| 表現関手 | Representation functor | ★★★★★ |
| 合成的モデル | Compositional model | ★★★★★ |
| 解釈 | Interpretation | ★★★★★ |
| 抽象的解釈 | Abstract interpretation | ★★★★★ |
| 具体的解釈 | Concrete interpretation | ★★★★★ |
| 部分的解釈 | Partial interpretation | ★★★★★ |
| 完全な解釈 | Complete interpretation | ★★★★★ |
:::

:::::: columns 67:33
::::: main-column
**合成的モデルを読む。** [Definition 5（p.22）](https://arxiv.org/pdf/2406.17583#page=22) では、モデルを三つの要素で表す。

$$
M=(G,\mathcal C,\llbracket-\rrbracket),\qquad
\llbracket-\rrbracket:\mathrm{Free}(G)\to\mathcal C.
$$

| 記号 | 役割 |
| --- | --- |
| $G$ | 変数、生成子、等式を指定するシグネチャ |
| $\mathrm{Free}(G)$ | 指定された構成要素から図式を組み立てて得られる構造の圏 |
| $\mathcal C$ | 具体的な計算を扱う意味の圏 |
| $\llbracket-\rrbracket$ | 必要な構造を保ち、図式に計算を対応させる表現関手 |

**構文・数学的意味・人間による解釈を区別する。** 例えば、長方形の横幅を固定して面積を求める計算を考える。

| 層 | 何を表すか | 例 |
| --- | --- | --- |
| 構文 | 処理の組み立て方 | $f:X\to Y$ |
| 数学的意味 | 具体的な計算 | $f(x)=2x$ |
| 人間による解釈 | 入出力や処理が何を意味するか | 縦の長さ（m）から横幅2 mの長方形の面積（m²）を求める |

ニューラルネットワークの内部ベクトルも、計算が数学的に定義されていても各次元の意味が人間に分かるとは限らない。[Definition 7（p.25）](https://arxiv.org/pdf/2406.17583#page=25) の図式を使って、抽象的解釈と具体的解釈がどこまで与えられ、どのように整合するかを検討する。

**全員で読む定義**

| 定義 | 内容 | 関連する回 |
| --- | --- | --- |
| [Definition 1](https://arxiv.org/pdf/2406.17583#page=17) | Discard-category | 第5回 |
| [Definition 2](https://arxiv.org/pdf/2406.17583#page=18) | CD-category | 第5回 |
| [Definition 4](https://arxiv.org/pdf/2406.17583#page=22) | Monoidal signature | 第2・3・6回 |
| [Definition 5](https://arxiv.org/pdf/2406.17583#page=22) | Compositional model | 第1〜6回 |
| [Definition 7](https://arxiv.org/pdf/2406.17583#page=25) | Interpretation | 第6回 |
:::::

::::: side-column
:::: decoration tint
**演習例**

- モデルを構成要素に分解し、各要素に具体的な計算を割り当てる。
- 各要素に人間が理解できる意味を与えられるか検討する。
- 部分の解釈から全体の振る舞いを説明できるか議論する。
::::
:::::
::::::

## 講義の範囲と到達目標 {#goals}

**重点的に扱う内容**

対象・射・合成・恒等射、関手と構造保存、生成子と自由圏、モノイダル積と対称性、モノイダル関手、ストリング図式の読み書きと変形、状態・効果・スカラー、コピー・破棄・チャネルを扱う。

::: disclosure 概要を紹介する内容と発展的な話題
| 項目 | 扱い方 |
| --- | --- |
| 自然変換 | 概念と簡単な例 |
| 双関手 | モノイダル積の説明に必要な範囲 |
| 結合子・単位子 | 厳密化の動機 |
| 整合性定理 | 主張の直感的理解 |
| 普遍性 | 自由圏の説明に必要な範囲 |
| 可換余モノイド | 図式による公理の理解 |
| マルコフ圏 | 定義と有限確率の例 |

米田の補題、随伴関手、極限・余極限、モナド・コモナド、Kan拡張、トポス、高次圏論、豊穣圏、コンパクト閉圏とダガー圏の詳細、整合性定理の証明は、発展的な学習に委ねる。
:::

**精読を始める前の確認**

- 圏・関手・モノイダル圏の定義を読み、生成子と自由圏の関係や関手が保つ構造を説明できるか。
- 逐次合成と並列合成を区別し、図式と数式を相互に変換して等式変形を追えるか。
- 状態・効果・スカラーを区別し、コピーと破棄の意味を説明できるか。
- 決定論的な射と確率的な射の違いを説明し、確率的な射の合成や周辺化を図式で表せるか。
- Definition 5 と 7 を読み、自由モノイダル圏と表現関手の役割を説明できるか。
- 構文・数学的意味・人間による解釈を区別し、モデルを部品に分解することと、各部品の働きから全体を説明することの関係を議論できるか。
