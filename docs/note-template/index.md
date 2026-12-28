---
title: 記事の題名
subtitle: 副題
summary: 一覧と共有プレビューに表示する、記事の概要。
language: ja
kind: study
status: draft
fields: [数学]
# 全文をAIが生成し、人による加筆・修正がない場合のみ tags に AI-only を追加
tags: [線形代数]
# scheduled: 2026-12-23
# 公開時に published と updated を YYYY-MM-DD で設定
# related: [another-note]
# og_image: cover.png
# revisions:
#   - date: YYYY-MM-DD
#     note: 初版を公開。
---

## 最初の節 {#introduction}

導入を書く。インライン数式は $v\in V$。

::: definition def:identity | 恒等写像 (identity map)
各 $v\in V$ を自分自身に写す線形写像を $\id_V$ と書く。

$$
\id_V(v)=v.
\label{eq:identity}
$$
:::

[[def:identity]] の [[eq:identity]] により $\id_V^2=\id_V$ が成り立つ。

::: exercise ex:identity
恒等写像の行列を、任意に選んだ有限次元の基底について求めよ。
:::

::: disclosure 解答
各基底ベクトルを固定するので、行列は単位行列になる。
:::
