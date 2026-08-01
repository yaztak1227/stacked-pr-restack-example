# Story AとStory Bのrestack実例

## 例の状況

Story AとStory Bは、共通API処理の最初の版から並行して開発を始めました。
開発中に共通API処理へ追加修正が入り、両方のStoryが古い共通APIコミットから分岐した状態になりました。

```mermaid
gitGraph
    commit id: "develop"
    branch common-api
    commit id: "API v1"
    branch story-a-service
    commit id: "Story A"
    checkout common-api
    branch story-b-service
    commit id: "Story B"
    checkout common-api
    commit id: "API v2"
```

このままでは、Story AとStory Bは共通APIの`API v2`を含みません。
二つのStoryをそれぞれ最新の共通APIブランチへrestackします。

## Story Aのサービスをrestackする

restack前のtipは、次のタグに保存されています。

```text
snapshot/before-restack-story-a-service
```

実際に行った操作は次のとおりです。

```bash
git switch feature/DEMO-101_story-a-service
git rebase feature/DEMO-100_common-api
```

GitはStory A固有のコミットを取り出し、`API v2`の後へ再適用します。

```mermaid
gitGraph
    commit id: "develop"
    branch common-api
    commit id: "API v1"
    commit id: "API v2"
    branch story-a-service
    commit id: "Story A'"
```

`Story A`と`Story A'`の変更内容は同じですが、親コミットが変わったためSHAは異なります。

## Story Aの上位ブランチをrestackする

Story Aの表示処理は、restack前のサービスブランチをbaseにしていました。
サービスブランチの履歴を書き換えたため、表示処理も新しいサービスブランチへ積み直します。

```bash
git switch feature/DEMO-101_story-a-presenter
git rebase --onto \
  feature/DEMO-101_story-a-service \
  snapshot/before-restack-story-a-service
```

`--onto`の三つの位置は、次の意味を持ちます。

```text
git rebase --onto <新しいbase> <古いbase> [積み直すブランチ]
```

古いサービスブランチより後にある表示処理のコミットだけを、新しいサービスブランチの上へ再適用します。

## Story Bも同じ順序でrestackする

Story Bでは、サービスからレポート処理の順にrestackします。

```bash
git switch feature/DEMO-102_story-b-service
git rebase feature/DEMO-100_common-api

git switch feature/DEMO-102_story-b-reporter
git rebase --onto \
  feature/DEMO-102_story-b-service \
  snapshot/before-restack-story-b-service
```

restackは、共通APIに近い下位ブランチから上位ブランチへ進めます。

```mermaid
sequenceDiagram
    participant API as Common API
    participant AS as Story A Service
    participant AP as Story A Presenter
    participant BS as Story B Service
    participant BR as Story B Reporter

    API->>AS: 最新APIへrestack
    API->>BS: 最新APIへrestack
    AS->>AP: 最新Serviceへrestack
    BS->>BR: 最新Serviceへrestack
```

Story A系列とStory B系列のあいだには直接の依存がないため、二系列のrestackは並行して進められます。
各系列の中では、Serviceより先にPresenterやReporterをrestackできません。

## restack前後を比較する

次のコマンドは、Story Aのサービスがrestack前後で持つパッチを比較します。

```bash
git show snapshot/before-restack-story-a-service
git show feature/DEMO-101_story-a-service
```

コミットSHAと親コミットは変わります。
Story Aが追加したファイルと処理内容は維持されます。

## 共通APIをdevelopへマージした後

この公開例では、依存関係をGitHub上で確認できるように共通APIのPRを開いたままにしています。

実際の開発で共通APIを`develop`へマージした後は、Story AとStory Bを`develop`へ載せ替えます。

```bash
git fetch origin
git switch feature/DEMO-101_story-a-service
git rebase --onto origin/develop origin/feature/DEMO-100_common-api
git push --force-with-lease
```

GitHub上のPR baseも、`feature/DEMO-100_common-api`から`develop`へ変更します。
その後、Story Aの表示処理を新しいサービスブランチへrestackします。
