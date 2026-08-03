# 複数サービスにまたがるStory変更のリスク最小化ガイド

## 1. このガイドが扱う状況

本ガイドは、業務ロジックのまとまりごとにサービスを分割し、各サービスがプレゼンテーション層、アプリケーション層、データ層を持つ3層Webシステムを対象とします。

一つのStoryが複数サービスへ変更を要求し、API、イベント、共有ライブラリ、データ形式などの共通契約も変わる場合、変更リスクは単一サービス内の変更より大きくなります。

```mermaid
flowchart TB
    STORY["Story PROJ-123"] --> CONTRACT["共有契約の変更"]
    STORY --> ORDERS["受注サービス"]
    STORY --> BILLING["請求サービス"]
    STORY --> NOTIFY["通知サービス"]

    subgraph O["受注サービス / 3層"]
        OP["Presentation"] --> OA["Application"] --> OD["Data"]
    end
    subgraph B["請求サービス / 3層"]
        BP["Presentation"] --> BA["Application"] --> BD["Data"]
    end
    subgraph N["通知サービス / 3層"]
        NP["Presentation"] --> NA["Application"] --> ND["Data"]
    end

    CONTRACT -.-> OP
    CONTRACT -.-> BP
    CONTRACT -.-> NP
    ORDERS --> OP
    BILLING --> BP
    NOTIFY --> NP
```

ここで最も避けたいのは、全サービスの変更を一本の巨大なStacked PRにすることです。
下位ブランチの更新が全サービスへ伝播し、restack、CI、再レビュー、マージ待ちが連鎖するためです。

## 2. 結論

推奨する基本方針は、次の三つです。

1. **サービス間は、後方互換な共有契約で分離する。**
2. **Stacked PRは、原則として一つのサービス内の3層に閉じる。**
3. **Story全体は、長寿命の統合ブランチではなくStory Change Manifestと統合テストで管理する。**

短く言えば、**サービス間は並列、サービス内は必要な部分だけ直列**にします。

```mermaid
flowchart RL
    DEVELOP["develop"]
    CONTRACT["共有契約 / additive change"] -->|"PR 1"| DEVELOP

    ODATA["受注 / Data"] -->|"PR O1"| CONTRACT
    OAPP["受注 / Application"] -->|"PR O2"| ODATA
    OAPI["受注 / Presentation"] -->|"PR O3"| OAPP

    BDATA["請求 / Data"] -->|"PR B1"| CONTRACT
    BAPP["請求 / Application"] -->|"PR B2"| BDATA
    BAPI["請求 / Presentation"] -->|"PR B3"| BAPP

    NAPP["通知 / Application"] -->|"PR N1"| CONTRACT
    NAPI["通知 / Presentation"] -->|"PR N2"| NAPP
```

矢印は`PR source -> base`です。
共有契約を根にしてサービスごとの短いStackを並列化すると、受注サービスのrestackが請求サービスを巻き込みません。

## 3. 主な変更リスク

| リスク | 典型例 | 影響 | 主な対策 |
|---|---|---|---|
| 契約不整合 | APIの必須項目を一度に変更 | 一部サービスだけ障害 | 追加変更、バージョニング、契約テスト |
| デプロイ順依存 | Consumerを先に公開 | 実行時エラー | Provider先行、旧新両対応 |
| DB移行失敗 | カラム名を即時変更 | 新旧アプリの片方が停止 | Expand-Migrate-Contract |
| restackの連鎖 | 共通PRの修正が全枝へ波及 | CIと再レビューが集中 | サービス単位にStackを分割 |
| ロールバック不能 | 新コードだけが新形式を書き込む | 旧版へ戻せない | 旧版が読める期間を保持 |
| 隠れた依存 | 文書化されていないConsumer | 本番で初めて発覚 | Consumer-driven contract test、利用者台帳 |
| 結合不足 | 各サービスの単体テストのみ成功 | Storyとして失敗 | Story単位のE2E、統合環境 |
| 責任の分散 | 誰もStory全体を判断しない | リリース可否が曖昧 | Story CoordinatorとManifest |

## 4. 推奨するブランチとPR構成

例としてStory `PROJ-123` が受注、請求、通知の三サービスに影響するとします。
次の表は、共有契約と各サービスが同じリポジトリにある場合の例です。

| 順序 | ブランチ | base | 内容 |
|---|---|---|---|
| 1 | `feature/PROJ-123_shared-contract` | `develop` | 後方互換なAPI・イベント・型定義 |
| O1 | `feature/PROJ-123_orders-data` | 共有契約ブランチ | 受注サービスのデータ変更 |
| O2 | `feature/PROJ-123_orders-application` | 受注Dataブランチ | 受注サービスの業務ロジック |
| O3 | `feature/PROJ-123_orders-presentation` | 受注Applicationブランチ | 受注API・画面 |
| B1 | `feature/PROJ-123_billing-data` | 共有契約ブランチ | 請求サービスのデータ変更 |
| B2 | `feature/PROJ-123_billing-application` | 請求Dataブランチ | 請求サービスの業務ロジック |
| B3 | `feature/PROJ-123_billing-presentation` | 請求Applicationブランチ | 請求API・画面 |
| N1 | `feature/PROJ-123_notification-application` | 共有契約ブランチ | 通知ロジック |
| N2 | `feature/PROJ-123_notification-presentation` | 通知Applicationブランチ | 通知API |

層ごとの変更が独立していない場合にだけStackを作ります。
一つのPRで十分にレビューできる小さなサービス変更を、形式だけのために3分割する必要はありません。

### PRのレビュー順とマージ順

レビューは並行できますが、マージは依存順です。

1. 共有契約PRをレビューする。
2. 各サービスのPRを並行レビューする。
3. 共有契約PRを`develop`へマージする。
4. 各サービスの最下位PRを最新の`develop`へrestackし、PRのbaseも`develop`へ変更する。
5. サービス内で親PRがマージされるたびに、直上のPRを`develop`へrestackしてbaseを変更し、下位層から上位層へ順番にマージする。
6. サービス同士は、互換性条件を満たす限り並行してマージする。

共有契約PRがまだマージできない場合でも、各サービスのレビューは進められます。
ただし、共有契約の仕様が頻繁に揺れる段階で多くの子Stackを作るとrestack費用が増えるため、契約の合意を先に固めます。

## 5. Storyを進める標準フロー

### Step 1: 影響範囲を先に可視化する

実装前に、次の依存をStory Change Manifestへ記録します。

- 変更するAPI、イベント、共有型、DBスキーマ
- ProviderとConsumer
- 影響するサービスと担当者
- 各サービスのPR Stack
- マージ順、デプロイ順、Feature Flag
- 統合テストと監視指標
- ロールバック条件

テンプレートは[Story Change Manifest](templates/story-change-manifest.yaml)を利用できます。

### Step 2: 共有契約を後方互換で追加する

既存項目の削除や意味変更ではなく、次のような追加変更を先行させます。

- APIにoptional項目または新しいversionを追加する。
- イベントは新しいschema versionを追加する。
- Providerは旧形式と新形式の両方を受け付ける。
- Consumerは未知のoptional項目を無視できるようにする。
- 共有ライブラリは旧APIを非推奨にしても、直ちには削除しない。

変更が破壊的であるほど、ブランチ操作ではなく実行時互換性で事故を防ぐ必要があります。

### Step 3: サービスごとに短いStackを作る

一つのStackは、一つのサービス、一人または明確な一組のowner、原則3 PR以内を目安にします。

分割単位は「3層だから」ではなく、次の条件で決めます。

- 独立してレビューする価値がある。
- 明確な依存順がある。
- 各PRが、依存するbaseを含めた状態でテスト可能である。
- 下位PRが変更されても、影響範囲を説明できる。

### Step 4: 契約テストとStory統合テストを実行する

テストは二段階に分けます。

1. 各サービスで、単体テスト、層間テスト、Consumer-driven contract testを実行する。
2. Story用統合環境で、対象サービスの候補versionを組み合わせてE2Eを実行する。

Story統合環境はブランチをマージする場所ではなく、ビルド済みartifactの組み合わせを検証する場所として扱うと、長寿命ブランチの競合を避けられます。

### Step 5: 下位からマージし、必要な枝だけrestackする

共有契約が更新された場合、直下の各サービスブランチをrestackします。
その後、そのサービス内の子ブランチを下から順にrestackします。

```mermaid
flowchart TB
    C["共有契約PRを更新"] --> O["受注Dataをrestack"]
    C --> B["請求Dataをrestack"]
    C --> N["通知Applicationをrestack"]
    O --> OA["受注Applicationをrestack"]
    OA --> OP["受注Presentationをrestack"]
    B --> BA["請求Applicationをrestack"]
    BA --> BP["請求Presentationをrestack"]
    N --> NP["通知Presentationをrestack"]
```

restack後はコミットSHAと差分の土台が変わるため、CIを再実行します。
承認を維持するか取り消すかは、`git range-diff`などで固有パッチが同一か確認したうえで、リポジトリの保護ルールに従います。

### Step 6: Wave単位でデプロイする

マージ順とデプロイ順は同じとは限りません。
本番では、旧版と新版が混在する時間を前提にします。

```mermaid
sequenceDiagram
    participant C as 契約・Schema
    participant P as Provider
    participant A as Consumer A
    participant B as Consumer B
    participant F as Feature Flag

    C->>P: Wave 1: 追加契約を公開
    Note over P: 旧新形式を両方処理
    P->>A: Wave 2: Consumer Aを移行
    P->>B: Wave 2: Consumer Bを移行
    A-->>P: 契約テスト・監視OK
    B-->>P: 契約テスト・監視OK
    F->>A: Wave 3: 新機能を段階有効化
    F->>B: Wave 3: 新機能を段階有効化
    Note over C,B: 観測期間後に旧契約を削除
```

推奨するWaveは次のとおりです。

1. **Expand:** Provider、DB、イベント基盤を旧新両対応にする。
2. **Migrate:** Consumerを一サービスずつ移行する。
3. **Enable:** Feature Flagを少量のトラフィックから有効化する。
4. **Contract:** 観測期間後、旧契約と不要コードを別PRで削除する。

### Step 7: Story完了と後片付けを分ける

新機能の利用開始と旧契約の削除を同じPR Stackへ入れないようにします。
ロールバック可能な観測期間を確保し、旧Consumerが残っていないことを確認した後でcleanup PRを作ります。

## 6. モノレポと複数リポジトリの運用

### モノレポ

共有契約と複数サービスが同じリポジトリにある場合も、PRのbaseはサービス境界をまたいで直列化しすぎないようにします。

- 共有契約PRを共通の根にする。
- 各サービスのStackを共有契約から扇状に分岐する。
- CODEOWNERSで契約ownerとサービスownerを分ける。
- path filterで、影響するCIだけを先に回し、Story E2Eは別の必須checkにする。
- 統合ブランチが必要な場合は、検証専用・短命・マージ禁止とする。

### 複数リポジトリ

GitHub PRのbaseに別リポジトリのブランチは指定できません。
そのため、リポジトリ間の依存はStackではなくversion付きartifactで表します。

```mermaid
flowchart LR
    CONTRACT["contract repo\nv2.3.0-rc.1"] --> O["orders repo\nPR Stack"]
    CONTRACT --> B["billing repo\nPR Stack"]
    CONTRACT --> N["notification repo\nPR Stack"]
    O --> ENV["Story integration environment"]
    B --> ENV
    N --> ENV
    MANIFEST["Story Change Manifest"] -.-> CONTRACT
    MANIFEST -.-> O
    MANIFEST -.-> B
    MANIFEST -.-> N
```

- 共有契約をpre-release versionとして配布する。
- 各サービスのPRはそのversionを固定して検証する。
- 正式版を公開した後、各サービスが独立してversionを更新する。
- リポジトリ横断のPR、artifact version、デプロイ状態はManifestに集約する。
- 「全repoの同名ブランチが揃っていること」を依存管理の仕組みにしない。

## 7. DB、API、イベントごとの注意点

### DB変更

DB変更は`Expand -> Migrate -> Contract`で進めます。

1. nullableな新カラムや新テーブルを追加する。
2. 新旧両方へ書く、または新旧両方を読めるようにする。
3. backfillし、件数と整合性を監視する。
4. 読み取り先を新構造へ切り替える。
5. 旧版へ戻せる期間を置く。
6. 旧カラムを別リリースで削除する。

サービス間でDBを共有している場合、そのschemaは共有契約として扱います。
ただし、変更の独立性を高めるには、長期的にはサービスごとのデータ所有へ移行する方が安全です。

### API変更

- Providerを先に旧新両対応にする。
- 必須項目の追加を避ける。
- 項目の意味を変えず、新項目または新versionを使う。
- OpenAPIなどから契約テストを生成し、Consumerの期待をCIに含める。

### イベント変更

- schema versionを明示する。
- Consumerが未知の項目を無視できるようにする。
- 破壊的変更ではdual publishまたはdual consume期間を設ける。
- 再処理時にも新旧イベントを正しく扱えることを確認する。

## 8. restackの運用ルール

restackは依存する未マージ変更を新しい土台へ載せ直す操作であり、実行時互換性の代替ではありません。

次のルールを推奨します。

- 親PRを更新した担当者は、直下のbranch ownerへ通知する。
- 各branch ownerが自分のStackをrestackする。
- 共有契約ownerが全サービスのbranchを一括force pushしない。
- `--force-with-lease`を使い、他人の更新を上書きしない。
- restack前後を`git range-diff`で比較する。
- 競合解消で意味が変わった場合は、承認を取り直す。
- 頻繁なrestackが続く場合は、子PRを増やさず契約を再合意する。

## 9. ロールバック設計

安全な変更は「新しい版が動く」だけでなく、「一つ前の版へ戻せる」状態を含みます。

リリース前に、少なくとも次を決めます。

- どの指標が閾値を超えたら停止するか。
- Feature Flagだけで無効化できるか。
- 旧アプリが新しいデータを読めるか。
- ProviderとConsumerのどちらを先に戻すか。
- DB migrationを戻すのか、forward fixするのか。
- イベントの再送や重複をどう扱うか。

DBの破壊的rollbackは危険なため、通常はschemaを残したままアプリを戻し、後からforward fixします。

## 10. 避けるべきパターン

### 全サービスを一本にしたMega Stack

```mermaid
flowchart RL
    DEVELOP["develop"]
    C["共有契約"] --> DEVELOP
    OD["受注Data"] --> C
    OA["受注Application"] --> OD
    OP["受注Presentation"] --> OA
    BD["請求Data"] --> OP
    BA["請求Application"] --> BD
    BP["請求Presentation"] --> BA
    ND["通知Data"] --> BP
    NA["通知Application"] --> ND
    NP["通知Presentation"] --> NA
```

この構成では、受注サービスの遅延が請求、通知のマージまで止めます。
共有契約の修正一回で全branchのrestackが必要になり、差分確認とCIの負荷も最大になります。

### その他の避けるべき運用

- 一つの共有featureブランチを複数チームが直接更新する。
- Feature Flagなしで未完成の振る舞いを有効化する。
- 破壊的なAPI変更を同時刻の一斉デプロイで吸収する。
- Story統合ブランチを数週間維持し、第二の`develop`にする。
- マージ済みかどうかだけでStory完了を判定する。
- cleanupを最初のStackへ含め、旧版へのrollback経路を消す。

## 11. 役割分担

| 役割 | 責任 |
|---|---|
| Story Coordinator | Manifest、依存関係、Go/No-Go、Story完了条件 |
| Contract Owner | 共有契約の互換性、version、契約テスト |
| Service Owner | サービス内Stack、restack、単体・結合テスト |
| Release Coordinator | Wave、Feature Flag、監視、rollback判断 |

Story Coordinatorは全branchを操作する担当ではありません。
依存関係と判断基準を一か所に保ち、各サービスのownerが自分の変更に責任を持てる状態を作ります。

## 12. 導入パターンの比較

| パターン | 向く状況 | 長所 | 短所 | 推奨度 |
|---|---|---|---|---|
| サービス間も直列Stack | 小規模、同一担当、短期間 | PR上で依存が見える | restackと待ちが全体へ伝播 | 限定的 |
| 共有契約を根にサービス別Stack | 複数チーム、複数サービス | 影響をサービス内に閉じる | 契約設計が必要 | 推奨 |
| 全PRを`develop`へ並列 | 完全に後方互換、Flagあり | 最も単純、待ちが少ない | Story全体の状態が見えにくい | 条件付き推奨 |
| Story統合ブランチへ集約 | 一括受入が必須 | Story単位で検証しやすい | 長寿命化、競合、再統合 | 短命なら可 |
| 複数repo + version付き契約 | サービスが独立repo | リリースを独立化できる | artifactと環境管理が必要 | 推奨 |

最初から全サービスへStacked PRを強制する必要はありません。
まず高リスクな一つのStoryで、共有契約、二つのサービス別Stack、Manifest、Feature Flagを試し、restack回数、PR待ち時間、障害件数を計測します。

## 13. Doneの判定

Storyを完了とする前に、次を確認します。

- [ ] 共有契約は旧版と互換性がある。
- [ ] 影響するProviderとConsumerがManifestに列挙されている。
- [ ] 各サービスのPRとartifact versionを追跡できる。
- [ ] 契約テストとStory E2Eが成功している。
- [ ] 新旧versionが混在する状態を検証した。
- [ ] Feature Flagと監視指標が準備されている。
- [ ] rollback手順と中止条件が確認されている。
- [ ] cleanupを別PRまたは別Storyとして追跡している。

## 14. 導入時に計測する指標

運用がリスクを減らしたかは、感覚ではなく次の指標で判断します。

- Storyあたりのrestack回数
- restack後の再レビュー回数
- PRのレビュー待ち時間とマージ待ち時間
- 共有契約変更によるCI失敗数
- 統合環境で発見した不整合数
- リリース後のrollbackまたはFeature Flag停止数
- cleanup完了までの日数

restack回数と待ち時間が増え続ける場合は、Stackの境界がサービスをまたいでいる、共有契約が安定していない、PR分割が細かすぎる、のいずれかを疑います。
