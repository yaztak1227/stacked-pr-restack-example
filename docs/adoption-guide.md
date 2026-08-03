# Stacked PRの採用判断ガイド

## 判断する対象

Stacked PRは、未マージの変更に依存する次のPRを、待たずに開発してレビューするための運用です。
独立した変更を無理にStackへ入れても、レビューやマージの自由度を失うだけです。

採用判断では、PRを小さくできる利点と、restackによって履歴、CI、レビューを更新する費用を比較します。

## 追加パターン

### パターンF：Refactorを先行する

既存コードの整理と新機能を分けたい場合は、挙動を変えないRefactorを下位PRに置きます。
新機能とUIは、そのRefactorをbaseとして積みます。

```mermaid
flowchart RL
    UI["UI"] -->|"PR 3"| FEATURE["Feature"]
    FEATURE -->|"PR 2"| REFACTOR["Behavior-preserving Refactor"]
    REFACTOR -->|"PR 1"| DEVELOP["develop"]
```

このパターンは、構造変更と仕様変更を別々にレビューできる場合に機能します。
Refactorの「挙動を変えない」という前提をテストで確認できない場合、PRを分けてもレビューの安全性は上がりません。

**利点**：新機能PRの差分から移動、名前変更、共通化を除外できます。

**デメリット**：Refactorの設計変更やレビュー修正が、FeatureとUIのrestackを発生させます。

![パターンF](images/06-pattern-f-refactor-first.png)

### パターンG：DBをExpand–Contractで移行する

DB変更では、追加、二重書き込み、既存データ移行、読み取り切替、旧構造削除を段階的に進めます。

```mermaid
flowchart RL
    CONTRACT["5. 旧構造を削除"] --> SWITCH["4. 読み取り切替"]
    SWITCH --> BACKFILL["3. Backfill"]
    BACKFILL --> DUAL["2. 二重書き込み"]
    DUAL --> EXPAND["1. 後方互換な追加"]
    EXPAND --> DEVELOP["develop"]
```

各PRはマージ可能でも、各工程を同じリリースへまとめてよいとは限りません。
本番データの移行完了と監視結果を確認するまで、次の工程をデプロイできない場合があります。

**利点**：大きなスキーマ変更を、後方互換なレビュー単位へ分けられます。

**デメリット**：Gitの依存順と本番運用の実行順を二重に管理します。
途中工程のブランチが長く残ると、通常のStoryよりrestack期間が長くなります。

![パターンG](images/07-pattern-g-expand-contract.png)

### パターンH：複数チームでAPI契約を共有する

ProviderとConsumerを別チームが担当する場合は、API契約を下位PRとして先に作ります。
両チームは、その契約ブランチをbaseとして並行実装できます。

```mermaid
flowchart RL
    PROVIDER["Provider Team"] -->|"PR 2"| CONTRACT["API Contract"]
    CONSUMER["Consumer Team"] -->|"PR 3"| CONTRACT
    CONTRACT -->|"PR 1"| DEVELOP["develop"]
```

このパターンは、契約の所有者と互換性ルールが決まっている場合に機能します。
契約変更を誰も単独で決められない組織では、下位PRの合意待ちが両チームを止めます。

**利点**：ProviderとConsumerの実装を並行してレビューできます。

**デメリット**：共通契約のレビューが、Stack全体の律速点になります。
別リポジトリ間ではGitのbaseを直接共有できないため、同じ手法をそのまま使えません。

![パターンH](images/08-pattern-h-cross-team-contract.png)

### パターンI：HotfixがStackへ割り込む

開発中に`main`へHotfixが入った場合は、Hotfixを`develop`へ同期した後、Stackの下位から上位へrestackします。

```mermaid
flowchart RL
    UI["UI"] --> API["API"]
    API --> CORE["Core"]
    CORE --> DEVELOP["develop"]
    DEVELOP --> MAIN["main"]
    HOTFIX["Hotfix"] --> MAIN
    MAIN -.->|"sync"| DEVELOP
```

Hotfixの変更箇所がStackと無関係でも、最新`develop`を必須とする規則やCI設定によってrestackが必要になる場合があります。

**利点**：Hotfixを含む最新の統合先で、上位PRまで動作確認できます。

**デメリット**：一回のHotfixが、開いているPR数に比例したforce push、CI再実行、承認再確認を発生させます。

![パターンI](images/09-pattern-i-hotfix-interruption.png)

### パターンJ：長すぎるStack

一つのStackが長くなると、最下位PRの変更がすべての上位PRへ波及します。

```mermaid
flowchart RL
    P6["PR 6"] --> P5["PR 5"]
    P5 --> P4["PR 4"]
    P4 --> P3["PR 3"]
    P3 --> P2["PR 2"]
    P2 --> P1["PR 1"]
    P1 --> DEVELOP["develop"]
```

PRを小さくした結果、調整費用が増えているなら分割の粒度が細かすぎます。
三つ程度を超えた時点で、独立してマージできる境界やStory統合ブランチへの分割を検討します。

**利点**：各PRの表面的な差分は小さくできます。

**デメリット**：restack、CI、レビュー、マージ待ちが直列化し、Stack先端の完了が遅れます。

![パターンJ](images/10-pattern-j-long-stack.png)

## 導入時に発生するデメリット

| デメリット | 発生する仕組み | 影響 | 軽減策 |
|---|---|---|---|
| 上位コミットのSHA変更 | rebaseがコミットを再作成する | 監査記録、リンク、承認対象が変わる | restack前タグ、`git range-diff`、PR本文へのbase SHA記録 |
| レビューの陳腐化 | 下位PRの契約やコードが変わる | 上位PRの承認を再確認する必要がある | 契約を先に固定し、変更時に承認を解除する |
| CI実行回数の増加 | restackごとに上位ブランチをforce pushする | 待ち時間とCI費用が増える | Stack長を制限し、変更範囲に応じてテストを分ける |
| 競合解消の伝播 | 下位の競合解消後に上位を順番に積み直す | 複数担当者の同期が必要になる | 一人のrestack coordinatorを決める |
| force pushの運用 | rebase後のリモート更新に必要になる | 誤上書きやブランチ保護との衝突 | 一人一ブランチと`--force-with-lease`を徹底する |
| GitHub操作の増加 | マージ後にPR baseを付け替える | 手作業ミスで差分が混ざる | Stacked PR支援ツールまたはチェックリストを使う |
| Merge Queueとの競合 | Queueが固定SHAを前提とする場合がある | restackでQueueから外れる | 利用中のQueue仕様を事前検証する |
| 所有者待ち | 下位ブランチを別担当者が所有する | 上位担当者が自分で前提を直せない | 応答時間と代理担当を決める |
| ロールバック単位の複雑化 | 複数PRが一つの機能を構成する | 一部だけ戻すと整合しない場合がある | feature flagとStory単位の受入テストを使う |
| 学習負荷 | base、rebase、`--onto`の理解が必要になる | 誤ったbaseや重複コミットが発生する | 練習リポジトリとペア作業から始める |

## 導入前に満たす条件

次の条件を満たせない項目がある場合は、チーム標準としての導入を見送ります。

- ブランチ所有者が明確である
- `--force-with-lease`を許可できるブランチ保護ルールがある
- merge、squash merge、rebase mergeの扱いをチームで統一できる
- PRのbase変更後に必要な再承認とCIを設定できる
- 下位から上位へrestackする担当と連絡方法が決まっている
- Stack先端で結合テストを実行できる
- Merge Queueや自動マージとの互換性を検証できる

## プロジェクトとの相性

| プロジェクトの状態 | 相性 | 理由 |
|---|---|---|
| 未マージの基盤変更に複数Storyが依存することが多い | 良い | 待ち時間を減らし、Story固有の差分を保てる |
| 大きなPRが依存変更を含むためレビューしにくい | 良い | baseを分けることで差分を責任範囲ごとに分離できる |
| feature flagで途中状態を隠せる | 良い | 下位PRから段階的に統合しやすい |
| 変更の大半が独立した小規模修正 | 低い | 普通の並列PRのほうが操作が少ない |
| Hotfixと`develop`更新が頻繁 | 注意 | Stack全体のrestack回数が増える |
| CIが長時間かかる、または実行費用が高い | 注意 | force pushのたびに検証費用が増える |
| 厳格な固定SHA承認や署名を要求する | 低い | rebaseによるSHA変更と相性が悪い |
| 複数リポジトリをまたぐ依存が中心 | 低い | Gitのbranch baseだけではStackを表現できない |
| Git習熟度に大きな差がある | 注意 | base誤設定やforce push事故を防ぐ支援が必要になる |

## 小規模パイロット

全チームへ一度に導入せず、二つのStoryで試します。

### パイロット条件

- 参加者は二人から四人
- Stackは最大三PR
- 期間は通常の一Storyサイクルを二回
- force pushできるのはブランチ所有者だけ
- restack操作と所要時間をPR本文へ記録する

### 記録する指標

| 指標 | 確認すること |
|---|---|
| PR固有の差分量 | 普通のPRよりレビュー対象を減らせたか |
| レビュー開始までの待ち時間 | 下位PRのマージ待ちを減らせたか |
| restack回数と所要時間 | 短縮した待ち時間より運用費用が大きくないか |
| CI再実行回数 | 実行時間と費用が許容範囲か |
| 競合回数 | 分割境界が安定していたか |
| base誤設定とforce push事故 | 手順を安全に運用できたか |
| 承認のやり直し回数 | レビュー負荷が増えすぎていないか |
| Story完了までの時間 | 全体のリードタイムが悪化していないか |

### 判定

次の状態なら、依存関係のあるStoryに限定して採用します。

- PR固有の差分が明確に小さくなった
- レビューを下位PRのマージ前に開始できた
- restackの失敗とforce push事故がなかった
- CI再実行と承認やり直しが、削減できた待ち時間を上回らなかった

次の状態なら、チーム標準にはせず、普通のPRへ戻します。

- Stackの大半が三PRを超えた
- 下位PRの変更が頻繁で、上位レビューを何度もやり直した
- CI待ちがStory完了時間を延ばした
- Merge Queueやブランチ保護を弱めないと運用できなかった
- 担当者不在によってStack全体が止まった

## 選択フロー

```mermaid
flowchart TD
    A{"未マージ変更へ依存するか"}
    A -->|"いいえ"| NORMAL["普通のPR"]
    A -->|"はい"| B{"独立してマージ可能な境界があるか"}
    B -->|"ある"| SPLIT["複数の短いStackへ分割"]
    B -->|"ない"| C{"最大3PR程度に収まるか"}
    C -->|"いいえ"| REDESIGN["Story境界または契約を再設計"]
    C -->|"はい"| D{"force-with-lease、CI、再承認を運用できるか"}
    D -->|"いいえ"| WAIT["下位PRのマージを待つ"]
    D -->|"はい"| PILOT["限定パイロット"]
```

Stacked PRを全変更へ適用する必要はありません。
依存があり、待ち時間と差分の混在が実際に問題になっているStoryだけへ適用する運用が現実的です。
