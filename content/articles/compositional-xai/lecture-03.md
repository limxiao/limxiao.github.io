**複数の処理をどう組み合わせるか。**　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)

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
