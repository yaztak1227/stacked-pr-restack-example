# Stacked PR Restack Example

依存関係のある複数のPull Requestを、実際のブランチとコミットで確認するための公開サンプルです。

Story AとStory Bは並行して開発されています。
どちらも、先に作られた共通API処理の更新へ依存しています。

## このリポジトリで確認できること

- 普通の並列PRとStacked PRの違い
- 後続PRのbaseを直前のfeatureブランチへ設定する理由
- 共通APIブランチ更新後にStory AとStory Bをrestackする流れ
- Story内の上位PRまでrestackが伝播する様子
- restack前後でコミットSHAは変わるが、PR固有の差分は維持されること

## 現在の依存関係

矢印は`PR source -> base`を表します。

```mermaid
flowchart RL
    A2["DEMO-101 Story A Presenter"] -->|"PR A2"| A1["DEMO-101 Story A Service"]
    A1 -->|"PR A1"| API["DEMO-100 Common API"]
    B2["DEMO-102 Story B Reporter"] -->|"PR B2"| B1["DEMO-102 Story B Service"]
    B1 -->|"PR B1"| API
    API -->|"PR 1"| DEVELOP["develop"]
    DEVELOP -.->|"Release"| MAIN["main"]
```

| 役割 | ブランチ | PRのbase |
|---|---|---|
| 共通API | `feature/DEMO-100_common-api` | `develop` |
| Story Aのサービス | `feature/DEMO-101_story-a-service` | `feature/DEMO-100_common-api` |
| Story Aの表示処理 | `feature/DEMO-101_story-a-presenter` | `feature/DEMO-101_story-a-service` |
| Story Bのサービス | `feature/DEMO-102_story-b-service` | `feature/DEMO-100_common-api` |
| Story Bのレポート処理 | `feature/DEMO-102_story-b-reporter` | `feature/DEMO-102_story-b-service` |

現在のfeatureブランチは、共通APIの追加更新後にrestack済みです。
restack前の各ブランチtipは`snapshot/before-restack-*`タグとして残しています。

## restack前後の確認

次のコマンドで、restack前後のコミットグラフを確認できます。

```bash
git fetch --all --tags
git log --graph --oneline --decorate --all
```

Story Aのサービスについて、restack前後のコミット列を比較します。

```bash
git range-diff \
  snapshot/common-api-v1..snapshot/before-restack-story-a-service \
  feature/DEMO-100_common-api..feature/DEMO-101_story-a-service
```

出力の中央に`=`が表示されれば、コミットSHAは変わっていてもStory Aが追加したパッチは同一です。
詳しい操作は[restack実例](docs/restack-walkthrough.md)を参照してください。

## 普通のPRとの違い

普通の並列PRでは、すべてのPRが`develop`をbaseにします。
Stacked PRでは、未マージの変更へ依存するPRが、その変更を持つfeatureブランチをbaseにします。

詳しい比較は[普通のPRとStacked PR](docs/ordinary-vs-stacked.md)にまとめています。
導入可否は[採用判断ガイド](docs/adoption-guide.md)で、追加パターンとデメリットを確認できます。

## サンプルコード

このリポジトリはNode.jsの標準機能だけで動作します。

```bash
npm test
```

ブランチを切り替えてテストすると、それぞれのPRが追加する振る舞いを確認できます。

## 説明資料

### Stacked PRの仕組み

![Stacked PRの仕組み](docs/images/00-stacked-pr-mechanism.png)

### Story開発のパターン

- [パターンA：Story内で直列化](docs/images/01-pattern-a-story-linear.png)
- [パターンB：Story内で並列化](docs/images/02-pattern-b-story-parallel.png)
- [パターンC：developへ直列投入](docs/images/03-pattern-c-develop-linear.png)
- [パターンD：developへ並列投入](docs/images/04-pattern-d-develop-parallel.png)
- [パターンE：直列と並列の混成](docs/images/05-pattern-e-hybrid.png)
- [パターンF：Refactorを先行](docs/images/06-pattern-f-refactor-first.png)
- [パターンG：DBのExpand–Contract](docs/images/07-pattern-g-expand-contract.png)
- [パターンH：複数チームのAPI契約](docs/images/08-pattern-h-cross-team-contract.png)
- [パターンI：Hotfixの割り込み](docs/images/09-pattern-i-hotfix-interruption.png)
- [パターンJ：長すぎるStack](docs/images/10-pattern-j-long-stack.png)

運用全体は[Stacked Pull Requestを使った複数人開発フロー](docs/stacked-pull-request-development-flow.md)にまとめています。

## ブランチを壊さずに試す方法

公開ブランチへ直接force pushせず、ローカルの練習ブランチを作ります。

```bash
git switch -c practice/story-a snapshot/before-restack-story-a-service
git rebase feature/DEMO-100_common-api
```

練習後はローカルブランチを削除できます。

```bash
git switch develop
git branch -D practice/story-a
```
