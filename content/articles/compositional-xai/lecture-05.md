**情報の複製・破棄と確率的な処理をどう表すか。**　対応箇所　[§3.1](https://arxiv.org/pdf/2406.17583#page=18)・[§3.2](https://arxiv.org/pdf/2406.17583#page=19)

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
