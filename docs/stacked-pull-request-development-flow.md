# Stacked Pull Requestを使った複数人開発フロー

## 目的

**Stacked Pull Request（Stacked PR）**は、一つの大きな変更を依存関係のある小さなPRへ分割し、下位PRのブランチを次のPRのベースとして積み上げる開発方法である。

このフローは、複数人が同じ機能を並行して実装しながら、レビュー単位を小さく保ち、依存関係とマージ順を明確にするために使う。

対象は、単一のPRでは変更が大きすぎる機能開発、基盤からUIまで複数レイヤーにまたがる変更、担当者を分けて並行作業したい開発である。

## 基本構造

たとえば、注文機能をドメイン、API、UIの三つに分割する場合、ブランチとPRは次のように積む。

```mermaid
flowchart LR
    M["main"] --> P1["PR 1: ドメイン層\n担当: A"]
    P1 --> P2["PR 2: API層\n担当: B"]
    P2 --> P3["PR 3: UI層\n担当: C"]
```

| 順序 | ブランチ | PRのベース | 担当 | 内容 |
|---|---|---|---|---|
| 1 | `feature/order-domain` | `main` | A | 型、モデル、ビジネスロジック |
| 2 | `feature/order-api` | `feature/order-domain` | B | API、永続化、結合処理 |
| 3 | `feature/order-ui` | `feature/order-api` | C | 画面、状態管理、UIテスト |

PR 2の差分にはPR 1の変更を含めず、PR 2で追加した変更だけを表示する。
そのため、PR 2のベースは`main`ではなく`feature/order-domain`にする。

## Story単位で適用する場合

### ブランチ構造の前提

`main <- develop <- feature/JiraProjectName-123_作業名`という表記は、featureブランチの変更を`develop`へ入れ、リリース時に`develop`を`main`へ入れる流れを表す。
PRの向きで書くと、`feature/JiraProjectName-123_作業名 -> develop -> main`となる。

同じStoryを複数のサブタスクへ分ける場合は、JiraのStory番号を共通にし、末尾の作業名で責任範囲を区別する。

```text
feature/JiraProjectName-123_story
feature/JiraProjectName-123_domain
feature/JiraProjectName-123_api
feature/JiraProjectName-123_ui
```

ここでは、`domain`、`api`、`ui`を同じStoryに属するサブタスクとして扱う。
`story`は、Story全体を`develop`へ入れるための統合ブランチである。

採用するパターンは、次の二点で決める。

1. 未完成のStoryを`develop`へ入れてよいか
2. サブタスク間に実装上の依存があるか

### パターンA：Story統合ブランチ内で直列に積む

未完成のStoryを`develop`へ入れたくない一方で、サブタスクが`domain -> api -> ui`の順に依存する場合は、Story統合ブランチの上にサブタスクを積む。

```mermaid
flowchart RL
    UI["feature/JiraProjectName-123_ui"] -->|"PR 3"| API["feature/JiraProjectName-123_api"]
    API -->|"PR 2"| DOMAIN["feature/JiraProjectName-123_domain"]
    DOMAIN -->|"PR 1"| STORY["feature/JiraProjectName-123_story"]
    STORY -->|"Story PR"| DEVELOP["develop"]
    DEVELOP -->|"Release PR"| MAIN["main"]
```

ブランチは、次の順で作成する。

```bash
git fetch origin
git switch -c feature/JiraProjectName-123_story origin/develop
git push -u origin feature/JiraProjectName-123_story
git switch -c feature/JiraProjectName-123_domain
git push -u origin feature/JiraProjectName-123_domain
git switch -c feature/JiraProjectName-123_api
git push -u origin feature/JiraProjectName-123_api
git switch -c feature/JiraProjectName-123_ui
git push -u origin feature/JiraProjectName-123_ui
```

各ブランチは、コマンド実行時点の直前のブランチから作られる。
複数人で作成する場合は、直前のブランチをpushした後、次の担当者が`origin/<直前のブランチ>`から作成する。

PRは次のbaseで作成する。

| PR | source | 作成時のbase | 目的 |
|---|---|---|---|
| PR 1 | `feature/JiraProjectName-123_domain` | `feature/JiraProjectName-123_story` | ドメインの契約を追加する |
| PR 2 | `feature/JiraProjectName-123_api` | `feature/JiraProjectName-123_domain` | PR 1の契約を使ってAPIを追加する |
| PR 3 | `feature/JiraProjectName-123_ui` | `feature/JiraProjectName-123_api` | PR 2のAPIを使ってUIを追加する |
| Story PR | `feature/JiraProjectName-123_story` | `develop` | Story全体の受入条件を確認する |
| Release PR | `develop` | `main` | リリース対象を本番系列へ入れる |

レビューはPR 1、PR 2、PR 3の順を基本とする。
PR 2とPR 3はDraftで先行レビューできるが、下位PRの契約変更後に再確認する。

マージは次の順で行う。

1. PR 1を`feature/JiraProjectName-123_story`へマージする
2. PR 2をStory統合ブランチへrestackし、baseを`feature/JiraProjectName-123_story`へ変更する
3. PR 2を`feature/JiraProjectName-123_story`へマージする
4. PR 3をStory統合ブランチへrestackし、baseを`feature/JiraProjectName-123_story`へ変更する
5. PR 3を`feature/JiraProjectName-123_story`へマージする
6. Story PRで結合テストと受入条件を確認する
7. Story PRを`develop`へマージする
8. リリース時にRelease PRを`main`へマージする

```mermaid
sequenceDiagram
    participant P1 as PR 1 domain
    participant P2 as PR 2 api
    participant P3 as PR 3 ui
    participant S as Story統合ブランチ
    participant D as develop
    participant M as main

    P1->>S: 1. domainをマージ
    S-->>P2: 2. apiをrestack
    P2->>S: 3. apiをマージ
    S-->>P3: 4. uiをrestack
    P3->>S: 5. uiをマージ
    S->>D: 6. Story PRをマージ
    D->>M: 7. Release PRをマージ
```

Story PRは、最初のサブタスクが統合ブランチへマージされて差分が生じた時点で作成できる。
Story PRではサブタスクのコードを一から再レビューせず、Story全体の受入条件、結合テスト、変更範囲を確認する。

このパターンでは、`develop`に入る変更をStory単位にまとめられる。
一方で、下位PRをマージするたびに上位PRのrestackが必要になる。

### パターンB：Story統合ブランチへ並列にマージする

未完成のStoryを`develop`へ入れたくない一方で、サブタスクが互いに独立している場合は、各サブタスクをStory統合ブランチから分岐させる。

```mermaid
flowchart RL
    DOMAIN["feature/JiraProjectName-123_domain"] -->|"Subtask PR"| STORY["feature/JiraProjectName-123_story"]
    API["feature/JiraProjectName-123_api"] -->|"Subtask PR"| STORY
    UI["feature/JiraProjectName-123_ui"] -->|"Subtask PR"| STORY
    STORY -->|"Story PR"| DEVELOP["develop"]
    DEVELOP -->|"Release PR"| MAIN["main"]
```

各サブタスクブランチは、すべて`feature/JiraProjectName-123_story`から作る。
各Subtask PRのbaseも`feature/JiraProjectName-123_story`にする。

サブタスクが本当に独立していれば、Subtask PRのレビューとマージは並行して進められる。
同じファイルを変更するサブタスクや、未確定の型を利用するサブタスクは独立しているとは扱わない。

マージは次の順で行う。

1. 各Subtask PRをレビューする
2. 承認とCIが完了したSubtask PRからStory統合ブランチへマージする
3. Story統合ブランチの更新後、未マージのサブタスクブランチを最新のStory統合ブランチへrebaseする
4. すべてのSubtask PRをマージした後、Story PRで結合テストと受入条件を確認する
5. Story PRを`develop`へマージする
6. リリース時にRelease PRを`main`へマージする

このパターンは複数人の並行作業に向いているが、サブタスク間の依存順をStackで表現できない。
依存が見つかったサブタスクだけをパターンAの直列Stackへ切り替える。

### パターンC：サブタスクを直列に`develop`へ入れる

未完成のStoryが`develop`に段階的に入っても問題なく、サブタスク間に依存がある場合は、Story統合ブランチを作らず`develop`の上に直接積む。
この形が、`main <- develop <- feature/...`をそのままStacked PRへ拡張した構造である。

```mermaid
flowchart RL
    UI["feature/JiraProjectName-123_ui"] -->|"PR 3"| API["feature/JiraProjectName-123_api"]
    API -->|"PR 2"| DOMAIN["feature/JiraProjectName-123_domain"]
    DOMAIN -->|"PR 1"| DEVELOP["develop"]
    DEVELOP -->|"Release PR"| MAIN["main"]
```

PRは次のbaseで作成する。

| PR | source | 作成時のbase |
|---|---|---|
| PR 1 | `feature/JiraProjectName-123_domain` | `develop` |
| PR 2 | `feature/JiraProjectName-123_api` | `feature/JiraProjectName-123_domain` |
| PR 3 | `feature/JiraProjectName-123_ui` | `feature/JiraProjectName-123_api` |
| Release PR | `develop` | `main` |

マージは次の順で行う。

1. PR 1を`develop`へマージする
2. PR 2を`develop`へrestackし、baseを`develop`へ変更する
3. PR 2を`develop`へマージする
4. PR 3を`develop`へrestackし、baseを`develop`へ変更する
5. PR 3を`develop`へマージする
6. リリース時にRelease PRを`main`へマージする

```mermaid
sequenceDiagram
    participant P1 as PR 1 domain
    participant P2 as PR 2 api
    participant P3 as PR 3 ui
    participant D as develop
    participant M as main

    P1->>D: 1. domainをマージ
    D-->>P2: 2. apiをrestack
    P2->>D: 3. apiをマージ
    D-->>P3: 4. uiをrestack
    P3->>D: 5. uiをマージ
    D->>M: 6. Release PRをマージ
```

このパターンでは、PR 1とPR 2をマージした時点で未完成のStoryが`develop`に存在する。
各段階の`develop`がビルド可能であり、既存テストを通過し、未完成機能が利用者から見えないことをマージ条件とする。
未完成機能を隠す必要がある場合は、feature flag、後方互換なDB変更、無効状態のAPIなどを使う。

### パターンD：独立したサブタスクを直接`develop`へ入れる

未完成のStoryが`develop`に入っても問題なく、サブタスクも互いに独立している場合は、すべてのブランチを`develop`から分岐させる。
これはStacked PRではなく、通常の並列PRである。

```mermaid
flowchart RL
    DOMAIN["feature/JiraProjectName-123_domain"] -->|"PR"| DEVELOP["develop"]
    API["feature/JiraProjectName-123_api"] -->|"PR"| DEVELOP
    UI["feature/JiraProjectName-123_ui"] -->|"PR"| DEVELOP
    DEVELOP -->|"Release PR"| MAIN["main"]
```

すべてのSubtask PRは`develop`をbaseにする。
レビューとマージの順序に依存はなく、承認とCIが完了したPRからマージできる。

一つのサブタスクが別のサブタスクの未マージ変更を必要とした時点で、通常の並列PRではなくなる。
その二つをパターンCの直列Stackに組み替えるか、パターンAのStory統合ブランチへ移す。

### パターンE：直列と並列を組み合わせる

実際のStoryでは、共通契約に複数のサブタスクが依存し、そのうち一部だけがさらに別のサブタスクへ依存することがある。
その場合は、すべてを一本のStackにせず、依存関係を有向グラフとして表す。

```mermaid
flowchart RL
    UI["feature/JiraProjectName-123_ui"] -->|"PR 4"| API["feature/JiraProjectName-123_api"]
    API -->|"PR 2"| CONTRACT["feature/JiraProjectName-123_contract"]
    BATCH["feature/JiraProjectName-123_batch"] -->|"PR 3"| CONTRACT
    CONTRACT -->|"PR 1"| STORY["feature/JiraProjectName-123_story"]
    STORY -->|"Story PR"| DEVELOP["develop"]
    DEVELOP -->|"Release PR"| MAIN["main"]
```

この例では、PR 1の契約を先にStory統合ブランチへマージする。
PR 2とPR 3は契約ブランチからStory統合ブランチへrestackした後、並行してマージできる。
PR 4はPR 2に依存するため、PR 2の後でStory統合ブランチへrestackしてマージする。

マージ順は、`PR 1 ->（PR 2とPR 3）-> PR 4 -> Story PR -> Release PR`となる。
括弧内のPR 2とPR 3には相互の順序がない。

### パターンの選択

| `develop`への途中投入 | サブタスク間の依存 | 選択するパターン | PRの順序 |
|---|---|---|---|
| 不可 | 直列 | パターンA | 下位Subtask PRから順にStoryへ入れ、最後にStory PR |
| 不可 | なし | パターンB | Subtask PRは並行、最後にStory PR |
| 可 | 直列 | パターンC | 下位Subtask PRから順に`develop`へ入れる |
| 可 | なし | パターンD | Subtask PRを任意順で`develop`へ入れる |
| 不可または一部のみ可 | 分岐を含む | パターンE | 依存先を先に入れ、独立部分は並行 |

Storyを一つの単位としてQA、受入確認、ロールバックしたい場合は、パターンAまたはパターンBを使う。
`develop`が継続的な統合先であり、未完成部分をfeature flagなどで安全に隠せる場合は、パターンCまたはパターンDを使える。

サブタスクが独立しているという理由だけで、必ず並列PRにする必要はない。
同じStoryを一括で`develop`へ入れる必要があるなら、サブタスクは並列でもStory統合ブランチを置く。

### Story用PR本文に追加する項目

既存のPR本文テンプレートに、次の項目を追加する。

```markdown
## Jira Story

- Story: JiraProjectName-123
- Subtask: domain
- Story統合ブランチ: `feature/JiraProjectName-123_story`

## 依存関係

- 直接依存するPR: なし
- このPRに依存するPR: API、UI
- 作成時のbase: `feature/JiraProjectName-123_story`
- マージ直前のbase: `feature/JiraProjectName-123_story`

## Story内のマージ順

1. domain
2. api
3. ui
4. Story PR

## developへ入る途中状態

- [ ] このPR単体で`develop`へ入れてよい
- [ ] feature flagで未完成機能を隠している
- [ ] Story完成までStory統合ブランチに留める
```

## 運用原則

### 一つのブランチに一人の所有者を置く

各ブランチには一人の**ブランチ所有者**を置く。
他の開発者は、所有者の合意なしにそのブランチへ直接pushしない。

レビュー指摘への対応、rebase、force push、競合解消は、原則としてブランチ所有者が行う。
共同編集が必要な場合も、実作業者と最終的なpush担当を明示する。

### 一つのPRには一つの論理的変更を置く

PRは、単独で説明、レビュー、テストできる大きさにする。
単にファイル数を均等に分けるのではなく、依存方向に沿って分割する。

下位PRは、上位PRが利用する契約を提供する。
契約には、公開API、型、データ形式、DBスキーマ、イベント、エラーの扱いが含まれる。

### 依存関係をPR本文に残す

すべてのPR本文に、Stack内の位置、前後のPR、マージ順を記載する。
口頭やチャットだけで依存関係を管理しない。

### レビューとマージは下位から進める

レビューは原則としてStackの下位から上位へ進める。
上位PRの先行レビューは可能だが、下位PRの契約が変われば再確認が必要になる。

マージは必ず下位から行う。
途中のPRを飛ばして上位PRを`main`へマージしない。

## 開発開始前の設計

Stackを作る前に、参加者が15分から30分程度で次の内容を合意する。

1. 完成時に満たす受入条件
2. PRの分割単位と依存順
3. 各PRの担当者とレビュアー
4. 下位PRが提供する契約
5. 各PRで実行するテスト
6. マージを止める条件

分割した結果、二つのPRが互いの未実装部分を必要とする場合は循環依存がある。
共通の型やインターフェースをさらに下位のPRとして切り出すか、PRの境界を引き直す。

## ブランチとPRの作成

最初の担当者は`main`から下位ブランチを作る。

```bash
git fetch origin
git switch main
git pull --ff-only
git switch -c feature/order-domain
```

次の担当者は、公開済みの下位ブランチから自分のブランチを作る。

```bash
git fetch origin
git switch -c feature/order-api origin/feature/order-domain
```

さらに上位の担当者も同様に、直前のブランチをベースにする。

```bash
git fetch origin
git switch -c feature/order-ui origin/feature/order-api
```

PR作成時は、各PRのベースブランチを次のように設定する。

```text
PR 1: feature/order-domain -> main
PR 2: feature/order-api    -> feature/order-domain
PR 3: feature/order-ui     -> feature/order-api
```

上位PRは、依存する下位PRの契約が安定するまでDraftにしてよい。
ただし、Draftであっても早期レビューやCI実行には利用できる。

## 日々の開発フロー

### 1. 下位PRの契約を先に共有する

下位担当者は、実装完了を待たずに型、インターフェース、サンプルデータなどの契約を小さなコミットとしてpushする。
上位担当者は、その契約を前提に作業を開始する。

仮実装やスタブを置く場合は、削除条件と担当者をPR本文またはIssueに記載する。

### 2. 各担当者が自分のブランチで作業する

担当者は、自分のPRに関係する変更だけをコミットする。
下位PRの修正が必要になった場合は、下位担当者へ変更を依頼するか、合意のうえで下位PR向けのコミットを別途作成する。

上位ブランチだけに下位レイヤーの修正を混ぜると、差分の責任範囲とマージ順が崩れる。
その修正は該当する下位PRへ移す。

### 3. 下位ブランチの更新を上位へ取り込む

下位PRが更新されたら、直上のブランチ所有者が自分のブランチをrebaseする。

```bash
git fetch origin
git switch feature/order-api
git rebase origin/feature/order-domain
git push --force-with-lease origin feature/order-api
```

その後、さらに上位の担当者が同じ手順を繰り返す。

```bash
git fetch origin
git switch feature/order-ui
git rebase origin/feature/order-api
git push --force-with-lease origin feature/order-ui
```

この作業を**restack（積み直し）**と呼ぶ。
restackは必ず下位から上位へ一段ずつ行う。

`--force`は他者の更新を誤って上書きできるため使わず、`--force-with-lease`を使う。
force pushの前にはリモートをfetchし、想定外の更新がないことを確認する。

### 4. 変更を共有する

下位担当者は、次の場合に上位担当者へ共有する。

- 公開API、型、スキーマ、イベント形式を変更した
- コミット履歴を書き換えた
- PRの分割や順序を変更した
- 互換性のない変更を入れた
- CI失敗や設計上の問題により上位作業を止める必要がある

共有には、変更内容、影響を受けるPR、必要なrestackの起点を含める。

```text
PR 1のOrder型を更新しました。
PR 2以降に影響します。
PR 2の担当者がPR 1へrebaseし、その完了後にPR 3をPR 2へrebaseしてください。
```

## レビュー

### レビュー順

レビュアーは次の順で確認する。

1. PR 1の設計と契約
2. PR 2がPR 1の契約を正しく使っているか
3. PR 3がPR 2までの振る舞いを正しく利用しているか
4. Stack先端のブランチで機能全体が成立するか

上位PRを先に見た場合でも、下位PRの変更後に差分と前提を再確認する。

### レビュー対象の分離

PRのbaseが正しく設定されていれば、レビュアーにはそのPR固有の差分だけが表示される。
下位PRの変更が上位PRの差分として再表示された場合は、base設定またはrestackの状態を確認する。

レビューコメントがどのPRに属するか迷う場合は、変更対象を所有する最下位のPRへコメントする。
たとえばAPIの型定義への指摘は、UIのPRではなく型を導入したPRへ付ける。

### 承認条件

各PRは、次の条件を満たした時点で承認できる。

- PR単体の目的と対象外が説明されている
- 依存する下位PRが明記されている
- PR固有のテストが成功している
- 下位PRとの契約が一致している
- 未解決の重大なレビュー指摘がない
- 一時的なスタブやTODOの処理方針が決まっている

下位PRが未マージでも、前提となるコミットが固定されていれば上位PRを条件付きで承認できる。
下位PRの契約が変わった場合は、その承認を再確認する。

## CIとテスト

各PRでは、PR固有の単体テスト、lint、型チェックを実行する。
Stackの先端ブランチでは、結合テスト、E2Eテスト、ビルドなど、機能全体の検証も実行する。

```mermaid
flowchart TD
    A["各PR"] --> B["単体テスト"]
    A --> C["lintと型チェック"]
    D["Stack先端"] --> E["結合テスト"]
    D --> F["E2Eテスト"]
    D --> G["プロダクションビルド"]
```

下位PR単体では上位機能を検証できない場合、その制約を失敗として扱わず、先端ブランチで行う検証をPR本文に明記する。
ただし、下位PRだけをマージした状態でも既存機能を壊さないことは確認する。

## マージ手順

### 1. Stack全体の準備状態を確認する

最初のPRをマージする前に、次を確認する。

- 下位から上位まで必要なレビューが完了している
- 最新の`main`を下位PRへ反映済みである
- その更新を上位PRまでrestack済みである
- Stack先端で機能全体のCIが成功している
- マージ中に契約を変更しない

### 2. 下位PRを`main`へマージする

PR 1を`main`へマージする。
チームで定めたmerge、squash merge、rebase mergeのいずれかを使う。

### 3. 直上PRのベースを`main`へ付け替える

PR 1のマージ後、PR 2の所有者は、PR 1より後に積んだコミットだけを`main`へ載せ替える。
`rebase --onto`を使うと、squash mergeやrebase mergeによって下位PRのコミットIDが変わった場合も、PR 1のコミットを重複して適用せずに済む。

```bash
git fetch origin
git switch feature/order-api
git rebase --onto origin/main origin/feature/order-domain
git push --force-with-lease origin feature/order-api
```

PR 2のbaseを`feature/order-domain`から`main`へ変更し、差分とCIを再確認する。
PR 3は引き続き`feature/order-api`をbaseとする。

この操作は、マージ済みの下位ブランチがリモートから削除される前に行う。
先に削除された場合は、PR 2が最後に依存していたPR 1のコミットSHAを、`origin/feature/order-domain`の代わりに指定する。

### 4. Stackの先端まで繰り返す

PR 2をマージしたら、PR 3でも同じ`rebase --onto`を行い、baseを`main`へ変更する。
この手順をStackの先端まで繰り返す。

マージ中に競合や予期しない差分が発生した場合は、そのPRのマージを止める。
競合解消後にPR固有の差分とStack先端の検証をやり直す。

## 競合と履歴変更への対応

### 下位PRで競合が起きた場合

下位ブランチ所有者が競合を解消し、テストを実行してpushする。
直上の担当者は、その完了通知を受けてからrestackする。

複数人が同時に上位ブランチをrebaseすると、同じ競合を重複して解消することになる。
restackの担当と順番を一時的に固定する。

### 下位PRの契約を変更する場合

下位PRがレビュー中になった後は、互換性のない契約変更を避ける。
必要な場合は、下位担当者が変更理由と移行方法を先に共有し、上位担当者の作業停止または追従タイミングを合意する。

影響が大きい場合は、既存のStackを無理に維持せず、共通契約を独立した新しい下位PRへ切り出す。

### Stackの途中にPRを追加する場合

新しいPRを途中に追加したら、その直上以降の全PRのbaseを一段ずつ変更してrestackする。
PR番号、依存関係、マージ順の記述も同時に更新する。

### PRをStackから外す場合

不要になったPRを閉じる前に、その上位PRが対象コミットへ依存していないことを確認する。
依存している場合は、必要なコミットを別の下位PRへ移した後で上位をrestackする。

## 担当交代

担当者が不在になる場合は、次の情報を引き継ぐ。

- ブランチとPRのURL
- Stack内の位置と依存関係
- 最新のrebase元コミット
- 未解決のレビュー指摘
- 失敗中または未実行のテスト
- 契約上の未決事項
- 次に必要な操作

引継ぎ後は、PR本文の担当者と連絡先も更新する。
ブランチ所有者が曖昧なままforce pushしない。

## 避けるべき状態

- 複数人が同じブランチへ無断でpushする
- 上位PRに下位レイヤーの修正を混ぜる
- 依存関係をPR本文に書かない
- 下位ブランチの更新後も上位PRを古いコミットのままレビューする
- `main`から上位ブランチへmerge commitを繰り返し、差分を追いにくくする
- `git push --force`でリモート履歴を上書きする
- 下位PRを飛ばして上位PRを先にマージする
- Stack先端だけをテストし、途中のPRが単独で既存機能を壊す状態を見逃す
- 一つのStackを長くしすぎて、restackと再レビューの負担を増やす

Stackは3から5PR程度を目安にする。
それ以上になる場合は、独立してマージできる境界を探し、複数のStackへ分ける。

## PR本文テンプレート

```markdown
## 目的

<!-- このPRだけで追加または変更する内容 -->

## Stack

- Stack名: 注文機能
- 位置: 2 / 3
- 前のPR: #123 注文ドメイン
- このPR: #124 注文API
- 次のPR: #125 注文UI
- マージ順: #123 → #124 → #125

## Base

- base branch: `feature/order-domain`
- base commit: `<commit SHA>`

## このPRの対象

- 注文APIの追加
- 注文ドメインと永続化層の接続

## 対象外

- UI
- 本番データ移行

## 下位PRとの契約

- 使用する型、API、スキーマ:
- 互換性に関する前提:

## テスト

- [ ] 単体テスト
- [ ] lint
- [ ] 型チェック
- [ ] Stack先端での結合テスト

## マージ条件

- [ ] 下位PRが承認済み
- [ ] このPRのレビュー指摘を解決済み
- [ ] 最新の下位ブランチへrestack済み
- [ ] CI成功

## Restack履歴

- YYYY-MM-DD: `<base commit>`へrestack
```

## チャットでの共有テンプレート

```text
[Stack更新] 注文機能

変更したPR: #123 注文ドメイン
変更内容: Order型にcurrencyを追加
影響範囲: #124、#125
必要な操作:
1. #124を#123へrestack
2. #124完了後、#125を#124へrestack
担当: B → C
マージ停止: restackとCI完了まで停止
```

## 完了条件

Stackは、すべてのPRが下位から順に`main`へマージされ、先端で確認した機能が`main`上でも同じテストを通過した時点で完了とする。

完了後は、マージ済みのリモートブランチを削除し、関連するIssue、設計文書、リリースノートを更新する。
