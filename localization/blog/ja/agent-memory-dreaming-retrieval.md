---
id: agent-memory-dreaming-retrieval.md
title: アントロピックの「Dreaming」エッセイ後のエージェントメモリ：検索に何が変わるか
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  Anthropicのエージェントメモリに関するエッセイは、メモリを4つの層に分割し、キュレーションされたウィキと検索の組み合わせが検索単独よりも優れていることを示している。これが検索スタックにとって何を意味するのか。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>エージェントメモリ</strong>とは、エージェントが自身の作業から学び、セッションをまたいで保持する記憶のことです。Anthropic が2026年11月6日に発表したエッセイでは、これを4つのレイヤー（トランスクリプト、メモ、表現、注入コンテキスト）と、それらをキュレーションするオフラインの「ドリーミング」パスに分類しています。検索構築者にとっての主要な結果は、キュレーションされたメモリと検索を組み合わせると、検索のみの場合よりも高いスコアが得られたことです。</p>
<p><em>最終更新日: 2026年11月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">重要なポイント<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic のエッセイ「<a href="https://www.anthropic.com/research/components-of-agent-memory">エージェントメモリの構成要素</a>」（2026年11月6日）は、4層のメモリ階層を定義し、重みの更新、インコンテキストラーニング、圧縮を「エージェントメモリ」から除外しています。</li>
<li>約35万ファイルのドキュメントコーパスにおいて、ドリーム処理されたウィキと検索を併用した場合、評価基準の61%を満たしたのに対し、検索のみでは53%にとどまり、質問ごとのトークン使用量も約2万トークン少なくなりました（Anthropic、2026年11月6日）。</li>
<li>検索は廃止されませんでした。エッセイで最も優れた構成は、キュレーションされたレイヤーの下に検索レイヤーを維持するものでした。</li>
<li>ドリーミングは実際のAPIです。1つのメモリストアと1〜100の過去セッションに対する非同期ジョブであり、Claude API でリサーチプレビューとして提供されています（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic ドキュメント</a>、2026年11月19日閲覧）。</li>
<li>独自に構築する場合、Milvus を唯一のストアにできます。詳細をgrepするための追記専用イベントコレクション、方向性を検索するためのウィキコレクション、そしてウィキをオフラインで再構築するSparkジョブで構成します。設計は以下に示します。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic は実際に何を発表したのか？<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic が発表したのはエンジニアリングエッセイであり、新しいモデルではありません。Lance Martin 氏によって執筆され、2026年11月6日付のこのエッセイは、Claude のメモリ機能がどのように連携するかを説明し、複数のベンチマークでの実験結果を報告しています。ドリーミング機能自体は、2026年5月の「Code with Claude」で以前に発表されていました（<a href="https://siliconangle.com/?p=748056">SiliconANGLE、2026年5月6日</a>）。設計と数値を公開したのは11月のエッセイです。</p>
<p>その定義は意図的に狭く設定されています。ファインチューニングでも、インコンテキストラーニングでも、圧縮（新しいコンテキストウィンドウで古いターンを置き換える要約）でもありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>4層のピラミッド: 最下層はトランスクリプト、次にメモ、ウィキなどのメモリ表現、最上層には注入コンテキスト。ドリーミングプロセスはトランスクリプトを読み取り、上位レイヤーを書き換えます。</span>
  </span>

<em>図1. Anthropic のエッセイで説明されているメモリ階層。レイヤーの幅は概念的なものです。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">エージェントメモリの4つのレイヤーとは？<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>4つのレイヤーは、生の大きなデータからキュレーションされた小さなデータへと並びます。下から順に：</p><ol>
<li><strong>トランスクリプト。</strong> エージェントが実行した内容の検索可能なイベントログ。</li>
<li><strong>メモリノート。</strong> セッション中にエージェントが書き出す顕著な観察結果。通常はメモリフォルダやストア内のファイル。</li>
<li><strong>メモリ表現。</strong> ノートから構築される構造化された形式。たとえば、リンクされたページのウィキなど。</li>
<li><strong>注入コンテキスト。</strong> 新しいセッションごとに読み込まれ、エージェントがそれを検索する必要がなくなる小さな層。このエッセイは、Claude Codeの自動メモリが<code translate="no">MEMORY.md</code>の最初の200行または25KBだけを読み込むと述べています。</li>
</ol>
<p><strong>ドリーミング</strong>は、各層を接続するプロセスです。セッションの合間に、Claudeはトランスクリプトと既存のノートを読み直し、間違っていたノートを修正し、表現を構築し、重要なものを注入コンテキストに昇格させます。このエッセイは、そのアイデアをLettaとUC Berkeleyによるスリープ時計算の研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）に帰しています。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">キュレーションされたメモリは検索に勝るのか？<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>このエッセイ自身のタスクでは、キュレーションされたメモリ＋検索は検索単独を上回り、キュレーションされたメモリ単独でも上回る場合がありました。以下の数値はAnthropicのもので、11月6日のエッセイからのものです。このエッセイは信頼区間を公表しておらず、一部の比較は少数回の実行に基づいています。</p>
<table>
<thead>
<tr><th>タスク（Anthropic、2026年11月6日）</th><th>検索のみ</th><th>キュレーションされたメモリ</th><th>キュレーション＋検索</th></tr>
</thead>
<tbody>
<tr><td>Stainlessドキュメント、約350Kファイル（約420Mトークン）、25の質問</td><td>53%</td><td>48%（128回のドリーミングセッション後のウィキ、開始時は13%）</td><td><strong>61%</strong>、質問あたり約20Kトークン減</td></tr>
<tr><td>Harvey LAB合併タスク、複数ドキュメントにわたる質問</td><td>73%</td><td><strong>87%</strong>（ウィキ）</td><td>報告なし</td></tr>
<tr><td>CL-Benchデータベースタスク、Opus 5.5の平均報酬</td><td>0.655（メモリなし）</td><td><strong>0.838</strong>（メモリあり）</td><td>n/a</td></tr>
</tbody>
</table><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>実際のスケールで描かれた水平棒グラフ：Stainless docsでは、夢を見る前のwiki 13%、128回の夢の後のwiki 48%、検索のみ 53%、wiki＋検索 61%。Harvey LABでは、検索のみ 73%、wiki 87%</span>
  </span>

<em>図2. Anthropicのエッセイで報告されたスコアを実寸で示したもの。</em></p>
<p>同じエッセイからの2つの注意点：別のHarveyタスクでは、wikiはソースコーパスの1.77倍（203 KB vs 115 KB）に成長し、失敗のみを記録した場合、Opus 5のCL-Benchゲインは0.234減少した。エージェントが何を書くかを選ぶことが重要である。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">エージェントメモリはRAGと同じですか？<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>いいえ、ただし検索ステップは共通です。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a>は他人が書いたコーパスから検索します。エージェントメモリは、エージェント自身の作業についてエージェントが書いた内容から検索し、書き込みパスとキュレーションステップを追加します。</p><p>このエッセイは検索を視野に入れています（検索可能なトランスクリプト、および最良のStainless結果での検索）が、その検索がどのように機能するかについては述べて<strong>いません</strong>。ファイル、テキスト、トランスクリプトの検索には言及していますが、埋め込みやベクトル検索には一切言及していません。Anthropicのマネージドメモリストアは、エージェントのサンドボックス内の <code translate="no">/mnt/memory/</code> 配下のディレクトリとしてマウントされ、標準のエージェントファイルツールで読み取られます（<a href="https://platform.claude.com/docs/en/managed-agents/memory">メモリドキュメント</a>、2026年11月19日アクセス）。したがって、「Anthropicはメモリにベクトル検索を使用している」という主張は裏付けがないものとして扱ってください。</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus でエージェントメモリを構築するにはどうすればよいですか？<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic のマネージドメモリストアは、サンドボックス内のファイルです。自己構築のメモリはファイルをまったく必要としません。Milvus は、生の履歴とキュレーションされた wiki のための唯一のストアになり得ます。以下の設計では、2つのコレクションと2つの検索方法を使用します。<strong>方向を決めるには wiki を検索し、詳細を確認するにはイベントログを grep します。</strong> これは参考設計であり、ベンチマークされたシステムではありません。出発点と呼ばれる閾値は、お客様自身のデータで調整する必要があります。</p>
<h3 id="Architecture" class="common-anchor-header">アーキテクチャ</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>エージェントセッションは、memory_wiki コレクション（ライブバージョンを指すエイリアス）を検索して方向性を得て、memory_events コレクションを grep して正確な詳細を取得し、ターン、ツール呼び出し、メモを memory_events に追記します。オフラインの Spark ドリームジョブは memory_events のスナップショットを読み取り、新しい wiki バージョンを一括インポートしてエイリアスを切り替えます。</span>
  </span>

<em>図3: 2つのコレクション、2つの検索方法、1つのオフラインジョブ。概念図。</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> は生の基盤です。すべてのターン、ツール呼び出し、メモは追記のみです。これが真実のソースです。</li>
<li><strong><code translate="no">memory_wiki</code></strong> はドリーミングが生成するものです。トピックごとに1ページと、いくつかの注入された事実が含まれます。セッションは、現在のバージョンを指す<a href="https://milvus.io/docs/manage-aliases.md">エイリアス</a>経由でこれを読み取ります。</li>
<li><strong>オンライン</strong>では、セッションは <code translate="no">memory_events</code> に追記し、wiki を検索して適切なトピックを見つけ、イベントを grep して正確な詳細を取得します。</li>
<li><strong>オフライン</strong>では、ドリームジョブが <code translate="no">memory_events</code> のスナップショットを読み取り、新しい wiki バージョンを新しいコレクションとして構築し、エイリアスを切り替えます。セッションはこれを待つことはありません。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">スキーマ: 2つのコレクション</h3><p><code translate="no">memory_events</code> はオンラインで書き込まれ、編集されることはありません:</p>
<table>
<thead>
<tr><th>フィールド</th><th>型</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR、主キー</td><td>イベントごとに一意</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR、<a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a></td><td>エージェントまたはユーザーごとに1つのテナント。すべてのリクエストはこれでフィルタリングされます。</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>イベントが属するセッション</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>エポックミリ秒。時間ウィンドウと順序付け</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code>、または <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR、アナライザーとマッチが有効</td><td>内容。BM25 への入力、キーワード一致（<code translate="no">TEXT_MATCH</code> には <code translate="no">enable_analyzer</code> と <code translate="no">enable_match</code> の両方が必要）、および部分文字列一致</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code> の埋め込み</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td><code translate="no">text</code> から Milvus の <a href="https://milvus.io/docs/full-text-search.md">BM25 関数</a>によって生成</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>ツール名、終了コード、ファイルパス、エラーコード</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code> は、1回のドリームランで書き込まれ、その後は読み取り専用です:</p><table>
<thead>
<tr><th>フィールド</th><th>型</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR、プライマリキー</td><td>トピックごとに安定しているため、ページはバージョンをまたいでIDを維持します</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR、パーティションキー</td><td>イベントと同じテナント境界</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（トピックページ）または <code translate="no">injected</code>（セッション開始時にロードされる短い事実）</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>ページ。<code translate="no">text</code> にはアナライザーが適用されています</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>ベクター</td><td>ページのEmbeddingとBM25。ハイブリッド検索用</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY of VARCHAR</td><td>ページの基になったイベント：サマリーからエビデンスへのパス</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>どれだけのエビデンスか、いくつのセッションからか、どれだけ最近かを示します</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>このバージョンを生成した実行</td></tr>
</tbody>
</table>
<p>インデックス：両コレクションの <code translate="no">dense</code> にはベクターインデックス、<code translate="no">sparse</code> にはスパース転置インデックス。<code translate="no">memory_events</code> には部分文字列マッチ用の <code translate="no">text</code> への <a href="https://milvus.io/docs/ngram.md">NGRAMインデックス</a>、および <code translate="no">kind</code> と <code translate="no">created_at</code> へのスカラーインデックス。</p>
<p>レイヤーフィールドで1つにまとめるのではなく、2つのコレクションを使う理由：</p>
<ul>
<li><strong>ライフサイクルの違い。</strong> イベントは一日中、1件ずつ到着します。wikiは一括で再計算されます。分離しておけば、ドリームによる書き換えがライブ書き込みと競合しません。</li>
<li><strong>アトミックな公開とロールバック。</strong> 各実行は完全に新しいwikiコレクションを書き込みます。チェックが成功した後にのみエイリアスが移動し、以前のバージョンはロールバック用に残ります。</li>
<li><strong>生ログは不変のまま。</strong> ドリーム後に <code translate="no">memory_events</code> 内の何かをマークしたり書き換えたりする必要はありません。ページが吸収したイベントは <code translate="no">source_event_ids</code> に一度だけ記録されます。</li>
<li><strong>バッチエンジンによるMilvusへの書き込み方法と一致します。</strong> 新しいコレクションの一括インポートはSparkジョブの自然な出力であり、行ごとの更新よりはるかに低コストです。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">書き込みパス</h3><p><code translate="no">memory_events</code> だけがオンラインで書き込まれます。各ターンとツール呼び出しが1行になります（長いツール出力はチャンクに分割されます）。ノートは <code translate="no">kind = note</code> の行です。アプリケーションは書き込み時に <code translate="no">dense</code> を計算します。Milvus は BM25 ベクトルを計算し、NGRAM インデックスを維持するため、新しいエラーコードやファイルパスは、行が到着した直後に grep 可能になります。ノートは書き込み時に重複排除されません。それは dream ジョブの仕事であり、ホットパスを単純な挿入のままに保ちます。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">検索: 方向性は wiki で、詳細は grep</h3><p>2つのコレクションは異なる質問に答え、エージェントはその両方を使用します。</p>
<p><strong>wiki を検索して方向性を得る。</strong> 「リリースについて何を知っていますか？」や「この障害に関連するものは何ですか？」は意味的な質問です。<code translate="no">memory_wiki</code> に対する <a href="https://milvus.io/docs/multi-vector-search.md">ハイブリッド検索</a>（dense と BM25 を <a href="https://milvus.io/docs/rrf-ranker.md">RRF ランカー</a> で融合）は、適切なトピックページを返し、最も近い他のページが関連するものを示します。各ヒットには <code translate="no">source_event_ids</code> が含まれています。つまり、証拠がどこにあるかです。</p>
<p><strong>イベントを grep して詳細を確認する。</strong> 「署名者は正確に何を出力しましたか？」や「どのコマンドで修正されましたか？」には、要約ではなく元のテキストが必要です。<code translate="no">memory_events</code> では、これは類似性ではなくフィルタリングです：</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">キーワードマッチ</a>（<code translate="no">TEXT_MATCH</code>）：<code translate="no">E1042</code> のような完全なトークン用。</li>
<li><code translate="no">LIKE</code> パターン：NGRAM インデックスで高速化され、パスの一部や関数名などの断片用。</li>
<li><code translate="no">meta</code> に対する <a href="https://milvus.io/docs/json-field-overview.md">JSON フィルター</a>。たとえば、失敗したツール呼び出しのみ。</li>
<li>時間範囲と <code translate="no">session_id</code>。時間順に返されます。</li>
</ul>
<p><strong>組み合わせる。</strong> 典型的なリコールでは、まず wiki を検索し、次にそのページが引用しているイベント内、またはその周辺のセッション内だけを grep します。wiki はエージェントにどこを見るべきかを伝え、grep は実際に何が起こったのかを読み取ります。wiki にまだ何もない場合（最後の dream より新しいトピック）、エージェントは直近のイベントを直接 grep し、ハイブリッド検索します。注入された事実は一切検索されません。セッション開始時に <code translate="no">kind == "injected"</code> という単純なフィルターで読み込まれます。</p><p>これは、このエッセイの最適な構成を反映しています。上部に厳選されたメモリ、その下に生の素材に対する検索、という構成です。要約は古くなったり間違っていたりする可能性がありますが、イベントこそが実際に起きたことです。実際のエージェントのトランスクリプトで各部分がどの程度貢献しているかはまだ測定していないため、この分割は独自のワークロードでテストするための出発点として扱ってください。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Spark を使用したドリーミングのオフライン実行</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Sparkジョブとしての1回のドリーム実行：イベントスナップショットと現在のウィキを読み込み、エージェントごとにクラスタリングし、トピックを分析し、LLMでページを作成し、引用されたイベントに対して各主張を検証し、新しいウィキコレクションをバルクインポートしてエイリアスを切り替えます</span>
  </span>

<em>図4. Sparkジョブとしての1回のドリーム実行。概念図。</em></p>
<p>ドリーミングは大規模テーブルに対するバッチジョブであり、それがまさにSparkの用途です。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus用Sparkコネクタ</a>はコレクションをDataFrameに読み込み、DataFramesをバルクインポート経由で書き戻します（Zilliz Cloudへの書き込みを含む）。Databricksのセットアップも文書化されています。1回の実行：</p>
<ol>
<li><strong>読み込み。</strong> 前回の実行以降の<code translate="no">memory_events</code>のスナップショットと、現在のウィキバージョンをDataFrameに読み込みます。ジョブは固定コピーに対して処理を行うため、ライブセッションは書き込みを続けられます。</li>
<li><strong>クラスタリング。</strong> エージェントごとに、Spark MLlib（例：k-means）でイベントベクトルをクラスタリングします。既存のウィキページに近いイベントは、新しいトピックを開始する代わりにそのページのトピックに参加するため、ページIDは安定したままです。</li>
<li><strong>分析。</strong> 各トピックをサイズ、新しさ、関与したセッション数でスコアリングします。ほぼ重複するメモと、近接しているが矛盾するペア（同じエラーに対する2つの異なる修正など）を特定します。どちらが最新であるかは、時系列の順序と証拠によって決定されます。</li>
<li><strong>ページ作成。</strong> 変更された各トピックについて、エグゼキューターからLLMを呼び出して1つのページを作成または更新します：現在真であること、実行方法、既知の失敗。各主張は、その根拠となったイベントIDを引用します。</li>
<li><strong>検証。</strong> 各主張を、それが引用するイベントと照合します。これはエージェントが実行するのと同じgrepです。証拠のない主張は破棄されます。これは、エッセイが説明する「トランスクリプトに対するノートの修正」ステップです。</li>
<li><strong>公開。</strong> ページを埋め込み、変更されていないページをそのまま引き継ぎ、結果をバルクインポートによって新しいコレクション<code translate="no">memory_wiki_&lt;run&gt;</code>として書き出し、行数といくつかの既知のクエリを確認してから、エイリアスを切り替えます。ロールバック用に前のバージョンを保持します。セッション間で最も使用された事実は、固定予算内で<code translate="no">injected</code>行になります（Claude Codeの同等機能は、<code translate="no">MEMORY.md</code>の最初の200行または25KBです）。</li>
</ol>
<p>これを毎晩、またはエージェントごとの新しいセッションが一定数に達した後にスケジュールします。各実行では、新しいイベントのあるエージェントのみを再計算し、その他はすべて前方にコピーされます。コレクションスナップショットを読み取り、新しいコレクションをバルクインポートできるエンジンはすべて同じパターンに適合します。ここではSparkを使用しています。そのMilvusコネクタが公開され文書化されているためです。</p>
<p>生成するもののサイズに注意してください。AnthropicのエッセイのHarveyタスクでは、ウィキがソースコーパスの1.77倍に成長しました。ページ長に上限を設定し、エージェントごとのウィキとイベントの比率を追跡してください。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Anthropicのマネージドドリーミングを使うべきか、それとも自前で構築するべきか<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>すでにClaude Managed Agentsを実行していて、パイプラインを所有せずにキュレーションを希望する場合は、マネージドドリーミングを使用してください。異なるモデル、独自の検索、またはデータ処理の制御が必要な場合は、自前で構築してください。これを決める事実は、2026年11月19日時点のAnthropicの<a href="https://platform.claude.com/docs/en/managed-agents/dreams">ドリームスドキュメント</a>によると、次のとおりです：</p>
<table>
<thead>
<tr><th>質問</th><th>マネージドドリーミング（Anthropic）</th><th>自前構築（例：Milvus + Sparkドリームジョブ）</th></tr>
</thead>
<tbody>
<tr><td>ステータス</td><td>リサーチプレビュー；リクエストによりアクセス可能</td><td>あなたがリリースするもの次第</td></tr>
<tr><td>入力</td><td>1つのメモリストアに加えて1〜100のセッション</td><td>あなたがログするものすべて</td></tr>
<tr><td>出力</td><td>新しいメモリストア；入力は決して変更されない</td><td>あなたの選択次第；ロールバック用に旧バージョンを保持</td></tr>
<tr><td>ランタイム</td><td>数分から数時間、非同期</td><td>あなたのジョブ次第</td></tr>
<tr><td>コスト</td><td>選択したモデルの標準トークンレート</td><td>モデルトークンに加え、インデックスのストレージとコンピュート</td></tr>
<tr><td>データ処理</td><td>セルフホスト型Managed Agentsを除きZDRの対象外；HIPAA対象外</td><td>あなたのインフラ、あなたのポリシー</td></tr>
<tr><td>メモリの検索</td><td>サンドボックス内のファイルツール；文書化されたベクターインデックスはなし</td><td>ウィキ上のハイブリッド検索、イベントに対するgrep（キーワード、部分文字列、JSONフィルター）</td></tr>
</tbody>
</table>
<p>ドキュメントには、独自のドリームを実行するためのクックブックレシピへのリンクもあります。この2つは組み合わせることができます：マネージドまたは自前で実行するドリームがメモリをキュレーションし、Milvusがすべてのレイヤーを検索可能にします。</p><h2 id="Try-it" class="common-anchor-header">試してみる<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>完全な設計をプロトタイプするには、<a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> を Docker で実行するか、<a href="https://cloud.zilliz.com/signup">無料の Zilliz Cloud クラスタ</a> を使用します（Zilliz Cloud はマネージド Milvus です）。Milvus Lite はここでは制約が強すぎます：この設計は NGRAM インデックスと Spark バルクインポートに依存しており、これらはサーバーへのデプロイが必要です。データベースについては、<a href="https://github.com/milvus-io/milvus">GitHub 上の Milvus</a> を参照してください。オフラインジョブについては、<a href="https://milvus.io/docs/integrate_with_spark.md">Spark コネクタガイド</a> を参照してください。</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">エージェントメモリとは？<button data-href="#What-is-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>エージェントメモリは、AIエージェントが自身の作業から獲得し、セッションをまたいで保持する知識です。Anthropic の2026年11月6日のエッセイでは、これを4つの層に整理しています：検索可能なトランスクリプト、エージェントが書き込むメモリノート、wiki のような構造化表現、そして各セッションの開始時に読み込まれる小さな注入コンテキストです。これには、ファインチューニング、インコンテキストラーニング、コンパクションは含まれません。</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Claude のドリーミングとは？<button data-href="#What-is-Claude-dreaming" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>ドリーミングは、Claude が過去のセッショントランスクリプトと既存のメモリストアをレビューし、再編成されたストアを生成するオフラインプロセスです。重複はマージされ、古いまたは矛盾したエントリは置き換えられ、新しいインサイトが追加されます。Claude API では、これは1つのメモリストアと1〜100のセッションに対する非同期ジョブであり、2026年11月時点でリサーチプレビューです。入力ストアが変更されることはありません。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">エージェントメモリは RAG やベクター検索を置き換えますか？<button data-href="#Does-agent-memory-replace-RAG-or-vector-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Anthropic 自身の結果によれば、そうではありません。約35万ファイルのドキュメントコーパスでは、ドリームされた wiki と検索を組み合わせた場合、評価基準の61%を満たしました。検索のみでは53%、wiki単独では48%でした。キュレーションされたメモリはエージェントが検索する量を減らしますが、最良の結果は生データに対する検索レイヤーを維持したものでした。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus でエージェントメモリを構築するには？<button data-href="#How-do-I-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>2つのコレクションを使用します。追記専用の <code translate="no">memory_events</code> コレクションには、すべてのターン、ツール呼び出し、およびメモが保持されます。エージェントは、キーワード一致、部分文字列一致、JSONフィルターを使用して、正確な詳細を grep します。<code translate="no">memory_wiki</code> コレクションには、トピックごとに1ページが保持されます。エージェントは、ハイブリッドの dense 検索と BM25 検索でそれを検索し、方向性や関連トピックを見つけます。オフラインの Spark ジョブがイベントをクラスタリングし、wiki ページを作成・検証し、新しいコレクションバージョンとして一括インポートして、エイリアスを切り替えます。これにより、セッションがブロックされることはなく、すべてのバージョンをロールバックできます。</p>
