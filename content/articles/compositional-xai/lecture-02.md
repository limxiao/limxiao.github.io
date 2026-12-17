**抽象的な構造にどう意味を与えるか。**　対応箇所　[§4](https://arxiv.org/pdf/2406.17583#page=22)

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
