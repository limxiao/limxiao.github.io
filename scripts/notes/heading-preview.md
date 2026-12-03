---
title: 数学環境の見出し比較
subtitle: テンソル積と交換射
summary: 見出しを比較するための共通本文。
language: ja
kind: exposition
status: sample
fields: [線形代数]
---

## 交換射の定義と性質 {#swap}

複素線形空間 $V,W$ をとる。積基底の順番を入れ替える線形写像を考える。

::: definition def:swap | 交換射（swap map）
純テンソル $v\otimes w$ を $w\otimes v$ に送る線形写像 $\sigma_{V,W}:V\otimes W\to W\otimes V$ を交換射と呼ぶ。
:::

::: proposition prop:inverse | 二度の交換
$\sigma_{W,V}\circ\sigma_{V,W}=\id_{V\otimes W}$ が成り立つ。実際、二度入れ替えると各純テンソルは元に戻る。
:::

## 対称化・反対称化 {#projections}

ここからは $V=W$ とし、$T=V\otimes V$、$s=\sigma_{V,V}$ と書く。

:::::: columns
::::: main-column
:::: decoration spine
::: theorem thm:split | テンソル平方の対称成分と反対称成分への直和分解
次で定まる $P_\pm$ は、$s$ の固有値 $\pm1$ に属する部分空間への射影である。

$$
P_\pm=\tfrac12(\id_T\pm s).
\label{eq:projections}
$$
:::

::: proof
[[prop:inverse]] より $s^2=\id_T$ なので $sP_\pm=\pm P_\pm$。逆に $s(x)=\pm x$ なら $P_\pm x=x$ である。さらに $P_++P_-=\id_T$ であり、二つの固有空間の共通部分は $0$ だから直和をなす。
:::
::::
:::::

::::: side-column
:::: decoration corner
::: example *
$s$ は $\ket{01}$ と $\ket{10}$ を交換する。二つの和は対称、差は反対称である。
:::
::::
:::::
::::::

::: lemma lem:fixed | 射影が保つ成分
$P_+$ は $v\otimes v$ を固定し、$P_-$ はこれを $0$ に送る。
:::

::::: columns
:::: main-column
この計算は純テンソルに対する [[def:swap]] の定義を [[eq:projections]] に代入するだけで従う。
::::

:::: side-column
::: decoration tint
[[thm:split]] の式には $2$ で割る演算が現れる。たとえば標数 $2$ の体では、この式をそのまま使えない。
:::
::::
:::::
