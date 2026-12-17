**図を使ってどう数学的に推論するか。**　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)・[§9.3](https://arxiv.org/pdf/2406.17583#page=71)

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
