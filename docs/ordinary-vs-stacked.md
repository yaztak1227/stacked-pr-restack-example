# 普通のPRとStacked PR

## baseの違い

普通の並列PRでは、すべてのfeatureブランチが`develop`をbaseにします。

```mermaid
flowchart RL
    A["Story A"] -->|"PR"| DEVELOP["develop"]
    B["Story B"] -->|"PR"| DEVELOP
```

この構造は、Story AとStory Bが互いの未マージ変更を必要としない場合に使えます。

Stacked PRでは、未マージの変更へ依存するブランチが、依存先のfeatureブランチをbaseにします。

```mermaid
flowchart RL
    A["Story A"] -->|"PR"| API["Common API"]
    B["Story B"] -->|"PR"| API
    API -->|"PR"| DEVELOP["develop"]
```

この構造なら、Story AとStory BのPRには共通APIの差分を表示せず、それぞれのStory固有の差分だけを表示できます。

## コミットを取り込むだけではStacked PRにならない

Story Aが共通APIのコミットを含んでいても、PRのbaseが`develop`なら、PRには共通APIとStory Aの両方が表示されます。

```mermaid
flowchart TD
    WRONG["Story A -> develop"] --> RESULT1["Common API + Story Aを表示"]
    RIGHT["Story A -> Common API"] --> RESULT2["Story Aだけを表示"]
```

Stacked PRを成立させるのは、コミットの有無ではなくPRのbase設定です。

## マージ順

普通の並列PRは、承認とCIが完了した順にマージできます。
Stacked PRは、依存される下位PRから順にマージします。

```text
Common API
  -> Story A Service
  -> Story A Presenter

Common API
  -> Story B Service
  -> Story B Reporter
```

共通APIを`develop`へマージした後、Story AとStory Bのサービスブランチを`develop`へrestackします。
その後、Story内の上位ブランチも新しいサービスブランチへrestackします。
