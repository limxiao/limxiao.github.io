# ノート編集機能の運用

普段の操作は[執筆マニュアル](NOTES_AUTHORING.md)を参照してください。

## 認証と設置

- GitHub Pages の配信元は `limxiao/limxiao.github.io` の `main` 直下です。ブラウザ上の編集は `https://limxiao.github.io` の公開記事だけで有効です。
- [GitHub App の登録フォーム](https://github.com/settings/apps/new?name=limxiao-notes-editor&url=https%3A%2F%2Flimxiao.github.io%2Fnotes%2F&callback_urls%5B%5D=https%3A%2F%2Flimxiao.github.io%2Fnotes%2Fauth%2F&public=false&webhook_active=false&contents=write&pull_requests=write)で所有者専用のアプリを登録します。ホームページは `https://limxiao.github.io/notes/`、コールバックは `https://limxiao.github.io/notes/auth/` です。Webhook は使いません。Contents と Pull requests に Read and write を設定し、Install App でこのリポジトリだけを選びます。
- Vercel の `limxiao-notes-editor` プロジェクトに `editor/` の中身だけをデプロイします。Node.js 24 の単一の関数で、フレームワーク、データベース、インストール手順は不要です。API は `https://limxiao-notes-editor.vercel.app/api/notes` です。
- GitHub App 設定画面の Client ID と Generate a new client secret で生成した値を、Vercel の Production 環境の `NOTES_CLIENT_ID` と `NOTES_CLIENT_SECRET` にそれぞれ登録します。後者は Sensitive にします。秘密値はリポジトリ、チャット、画面共有に含めません。環境変数の変更後は再デプロイが必要です。
- 承認は GitHub App のユーザー認証と PKCE を使います。編集タブは有効期間1時間の暗号化されたセッションだけをメモリに保持します。別タブでログインを完了できるように、ポップアップと BroadcastChannel に対応したブラウザを使います。
- サーバーではサイト所有者の GitHub ユーザー ID とリポジトリの書き込み権限を確認します。変更先は既存の `content/articles/<slug>/<name>.md` に限定し、読み込み時の版と比較します。古くなった場合は内容をコピーし、最新の原稿を開いて差分を反映します。

## 検証と公開

1. GitHub Actions を有効にし、`.github/workflows/notes-review.yml` のジョブが同じリポジトリ内の変更案に生成物をコミットできるようにします。対象は所有者が作った `notes-edit/` で始まるブランチから `main` へのプルリクエストです。外部フォークでは実行しません。
2. 変更案でエラーが出た場合は Actions のログを確認し、同じブランチの原稿を修正します。各回の公開 URL とファイル名が異なる場合は、編集画面に表示されるパスを参照します。変更案の作成中に通信が途切れた場合は、再送する前に GitHub の Pull requests と Branches を確認します。
3. 生成とテストの完了後、原稿と `notes/` などの生成物をまとめてマージします。ワークフローに自動マージ処理はありません。

## プレビューを変更したとき

`scripts/notes/preview.mjs`、共通の数式処理 `scripts/notes/formula.mjs`、マクロのいずれかを編集したら、次を実行します。入力中の計算は Web Worker 内で行い、変更されたブロックだけを画面に戻します。プレビューと公開版は同じ KaTeX の設定と段組みの CSS を使います。

段組みを変更した場合は、分割表示とプレビュー表示の両方で『基礎圏論入門』第2.3節を確認します。「発展例・量子情報」の色面の右端は直後の主欄の右端と揃い、補助欄は空きます。`columns` の比率を変更すると、この色面を含む本文全体に反映されます。

~~~sh
npm ci --ignore-scripts --prefix scripts/notes
node scripts/notes/bundle.mjs
.venv/bin/python scripts/build.py
.venv/bin/python -m unittest discover -s tests
node --test tests/*.test.mjs
~~~

`assets/notes-preview.js` と `assets/notes-preview-LICENSE.txt` は生成ファイルです。変更した場合はバージョン付きのスクリプトを参照する記事 HTML と一緒に更新します。API のテストは GitHub 応答を模擬し、原稿の送信や実際のプルリクエストの作成は行いません。
