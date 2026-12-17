**計算や処理をどのように抽象化するか。**　対応箇所　[§3](https://arxiv.org/pdf/2406.17583#page=15)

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
