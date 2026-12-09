---
id: agent-memory-dreaming-retrieval.md
title: エージェントメモリ：Anthropicの「夢を見る」エッセイを受けて、検索にとって何が変わるのか
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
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
  Anthropicのエージェントメモリに関するエッセイは、メモリを4つの層に分割し、検索単独よりも厳選されたWikiと検索の組み合わせが優れていることを示しています。それが検索スタックにとって何を意味するのか。
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>エージェントメモリ</strong>とは、エージェントが自身の作業から学び、セッションをまたいで保持する情報です。Anthropic の2026年11月6日のエッセイでは、これを4つのレイヤー（トランスクリプト、ノート、表現、注入コンテキスト）と、それらをキュレーションするオフラインの「ドリーミング」処理に分類しています。検索システム構築者にとっての最重要結果は、キュレーション済みメモリと検索を組み合わせると、検索単独よりも高いスコアが得られたことです。</p>
<p><em>最終更新: 2026年11月</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">主な要点<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropic のエッセイ「<a href="https://www.anthropic.com/research/components-of-agent-memory">エージェントメモリの構成要素</a>」(2026年11月6日) は、4層のメモリ階層を定義し、重み更新、インコンテキスト学習、コンパクションを「エージェントメモリ」から除外しています。</li>
<li>約35万ファイルのドキュメントコーパスでは、ドリーム済みウィキと検索の組み合わせが評価基準の61%を満たし、検索単独の53%を上回り、質問あたり約2万トークン少なく済みました（Anthropic、2026年11月6日）。</li>
<li>検索は失われていません。エッセイで最も良い構成は、キュレーション済みレイヤーの下に検索レイヤーを維持したものでした。</li>
<li>ドリーミングは実際のAPIです。1つのメモリストアと過去1〜100セッションを対象とする非同期ジョブで、Claude API上でリサーチプレビュー中です（<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic ドキュメント</a>、2026年11月19日アクセス）。</li>
<li>独自に構築する場合、Milvus を唯一のストアにできます。詳細を grep する追記専用のイベントコレクション、方向性を検索するウィキコレクション、そしてウィキをオフラインで再構築する Spark ジョブです。設計は以下に示します。</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Anthropic は実際に何を公開したのか?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic が公開したのは新しいモデルではなく、エンジニアリングに関するエッセイです。Lance Martin によって書かれ、2026年11月6日付で、Claude のメモリ機能がどのように組み合わさるかを説明し、複数のベンチマークでの実験を報告しています。ドリーミング機能自体は、2026年5月に Code with Claude で先に発表されていました（<a href="https://siliconangle.com/?p=748056">SiliconANGLE、2026年5月6日</a>）。設計と数値を公開したのは、11月のエッセイです。</p>
<p>その定義は意図的に狭いものです。ファインチューニングでも、インコンテキスト学習でも、コンパクション（新しいコンテキストウィンドウで古いターンを置き換える要約）でもありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>4層のピラミッド：最下層はトランスクリプト、その上にメモリノート、wiki などのメモリ表現、最上部に注入コンテキスト。ドリーミング処理がトランスクリプトを読み、上位レイヤーを書き換えます</span>
  </span>

<em>図1: Anthropic のエッセイで説明されているメモリ階層。レイヤーの幅は模式的なものです。</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">エージェントメモリの4つのレイヤーとは?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>4つのレイヤーは、生で大きなものからキュレーションされ小さなものへと並んでいます。下から見ると次のとおりです。</p>
<ol>
<li><strong>トランスクリプト。</strong> エージェントが行ったことを記録した検索可能なイベントログ。</li>
<li><strong>メモリノート。</strong> セッション中にエージェントが書き留める重要な観察。通常はメモリフォルダまたはストア内のファイルです。</li>
<li><strong>メモリ表現。</strong> ノートから構築された構造化された形式。リンクされたページの wiki など。</li>
<li><strong>注入コンテキスト。</strong> 新しいセッションごとに読み込まれる小さなレイヤーで、エージェントがそれを検索する必要がないようにします。エッセイによると、Claude Code の自動メモリは <code translate="no">MEMORY.md</code> の最初の200行または25KBだけを読み込みます。</li>
</ol>
<p><strong>ドリーミング</strong>は、レイヤーを結びつけるプロセスです。セッションの合間に、Claude はトランスクリプトと既存のノートを読み直し、誤りが判明したノートを修正し、表現を構築し、重要なものを注入コンテキストに昇格させます。エッセイは、このアイデアを Letta と UC Berkeley のスリープタイム計算研究（<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>）に帰しています。</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">キュレーション済みメモリは検索に勝るのか?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>エッセイ自身のタスクでは、キュレーション済みメモリと検索の組み合わせが検索単独に勝り、キュレーション済みメモリだけでも勝る場合がありました。以下の数値は2026年11月6日のエッセイに基づく Anthropic のものです。エッセイは信頼区間を公開しておらず、一部の比較は少数の実行回数に基づいています。</p>
<table>
<thead>
<tr><th>タスク（Anthropic、2026年11月6日）</th><th>検索単独</th><th>キュレーション済みメモリ</th><th>キュレーション+検索</th></tr>
</thead>
<tbody>
<tr><td>Stainless ドキュメント、約35万ファイル（約4億2000万トークン）、25問</td><td>53%</td><td>48%（128回のドリーミングセッション後の wiki。開始時は13%）</td><td><strong>61%</strong>、質問ごとに約2万トークン少ない</td></tr>
<tr><td>Harvey LAB 合併タスク、複数ドキュメントの質問</td><td>73%</td><td><strong>87%</strong>（wiki）</td><td>報告なし</td></tr>
<tr><td>CL-Bench データベースタスク、Opus 5.5 の平均報酬</td><td>0.655（メモリなし）</td><td><strong>0.838</strong>（メモリあり）</td><td>該当なし</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>実寸で描かれた横棒グラフ：Stainless ドキュメントでは、ドリーミング前の wiki 13%、128回のドリーム後の wiki 48%、検索単独 53%、wiki+検索 61%；Harvey LAB では、検索単独 73%、wiki 87%</span>
  </span>

<em>図2: Anthropic のエッセイで報告されたスコアを実寸で示したもの。</em></p>
<p>同じエッセイには2つの注意点があります。別の Harvey タスクでは wiki がソースコーパスの1.77倍（203KB対115KB）に成長し、失敗だけを記録した場合は Opus 5 の CL-Bench の改善が0.234減少しました。エージェントが何を書くか選ぶことが重要です。</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">エージェントメモリは RAG と同じか?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>いいえ、ただし検索ステップは共通しています。<a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> は他の誰かが書いたコーパスから検索します。エージェントメモリは、エージェントが自身の作業について書いたものから検索し、書き込み経路とキュレーションステップを追加します。</p>
<p>エッセイは検索を視野に入れています（検索可能なトランスクリプト、最良の Stainless 結果での検索）が、その検索がどのように機能するかについては<strong>述べていません</strong>。ファイル・テキスト・トランスクリプト検索に言及していますが、埋め込みやベクトル検索にはまったく触れていません。Anthropic のマネージドメモリストアは、エージェントのサンドボックスに <code translate="no">/mnt/memory/</code> 配下のディレクトリとしてマウントされ、標準のエージェントファイルツールで読み取られます（<a href="https://platform.claude.com/docs/en/managed-agents/memory">メモリドキュメント</a>、2026年11月19日アクセス）。したがって、「Anthropic はメモリにベクトル検索を使っている」という主張は根拠がないものとして扱ってください。</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus でエージェントメモリを構築する方法?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic のマネージドメモリストアはサンドボックス内のファイルです。自作のメモリはファイルをまったく必要としません。生の履歴とキュレーション済みの wiki の両方について、Milvus を唯一のストアにできます。以下の設計では、2つのコレクションと2つの検索方法を使います。<strong>方向性は wiki を検索し、詳細はイベントログを grep します。</strong>これはリファレンス設計であり、ベンチマークされたシステムではありません。開始点と呼ぶ閾値は、独自のデータに合わせて調整する必要があります。</p>
<h3 id="Architecture" class="common-anchor-header">アーキテクチャ</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>アーキテクチャ：エージェントセッションは memory_wiki コレクション（ライブバージョンを指すエイリアス）を検索して方向性を得て、memory_events コレクションを grep して正確な詳細を取得し、ターン・ツール呼び出し・ノートを memory_events に追記します。オフラインの Spark ドリームジョブは memory_events のスナップショットを読み取り、新しい wiki バージョンを一括インポートし、エイリアスを切り替えます</span>
  </span>

<em>図3: 2つのコレクション、2つの検索方法、1つのオフラインジョブ。概念図です。</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> は生のベースです。すべてのターン、ツール呼び出し、ノートを追記専用で保持します。これが真実のソースです。</li>
<li><strong><code translate="no">memory_wiki</code></strong> はドリーミングが生成するものです。トピックごとに1ページと、いくつかの注入済みファクトがあります。セッションは現在のバージョンを指す<a href="https://milvus.io/docs/manage-aliases.md">エイリアス</a>を通じてこれを読み取ります。</li>
<li><strong>オンライン</strong>では、セッションが <code translate="no">memory_events</code> に追記し、正しいトピックを見つけるために wiki を検索し、正確な詳細を得るためにイベントを grep します。</li>
<li><strong>オフライン</strong>では、ドリームジョブが <code translate="no">memory_events</code> のスナップショットを読み取り、新しい wiki バージョンを新しいコレクションとして構築し、エイリアスを切り替えます。セッションはそれを待つことはありません。</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">スキーマ: 2つのコレクション</h3><p><code translate="no">memory_events</code> はオンラインで書き込まれ、編集されることはありません:</p><table>
<thead>
<tr><th>フィールド</th><th>型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR、主キー</td><td>イベントごとに一意</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR、<a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a></td><td>エージェントまたはユーザーごとに1テナント。すべてのリクエストがこれでフィルタリングされる</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>イベントが属するセッション</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>エポックミリ秒。時間ウィンドウと順序付けに使用</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>、<code translate="no">tool_call</code>、または<code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR、analyzerとmatch有効</td><td>コンテンツ。BM25への入力、キーワードマッチ（<code translate="no">TEXT_MATCH</code>には<code translate="no">enable_analyzer</code>と<code translate="no">enable_match</code>の両方が必要）、および部分文字列マッチに使用</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">text</code>の埋め込み</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvusの<a href="https://milvus.io/docs/full-text-search.md">BM25関数</a>によって<code translate="no">text</code>から生成</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>ツール名、終了コード、ファイルパス、エラーコード</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>は、1回のdream実行によって書き込まれ、その後は読み取り専用になります。</p>
<table>
<thead>
<tr><th>フィールド</th><th>型</th><th>用途</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR、主キー</td><td>トピックごとに安定しているため、ページはバージョンをまたいでもIDを維持</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR、パーティションキー</td><td>イベントと同じテナント境界</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code>（トピックページ）または<code translate="no">injected</code>（セッション開始時に読み込まれる短い事実）</td></tr>
<tr><td><code translate="no">title</code>、<code translate="no">text</code></td><td>VARCHAR</td><td>ページ。<code translate="no">text</code>にはanalyzerが有効</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>ベクトル</td><td>ページの埋め込みとBM25。ハイブリッド検索用</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>VARCHARのARRAY</td><td>ページの基になったイベント。要約から証拠への経路</td></tr>
<tr><td><code translate="no">support_count</code>、<code translate="no">session_count</code>、<code translate="no">last_seen_at</code></td><td>INT64</td><td>どれだけの証拠が、いくつのセッションから、どれだけ最近のものか</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>このバージョンを生成した実行</td></tr>
</tbody>
</table>
<p>インデックス: 両コレクションに<code translate="no">dense</code>のベクトルインデックスと<code translate="no">sparse</code>のスパース転置インデックス。<code translate="no">memory_events</code>には、部分文字列マッチ用の<code translate="no">text</code>上の<a href="https://milvus.io/docs/ngram.md">NGRAMインデックス</a>、および<code translate="no">kind</code>と<code translate="no">created_at</code>のスカラーインデックス。</p>
<p>レイヤーフィールドを持つ1つのコレクションではなく2つにする理由:</p>
<ul>
<li><strong>ライフサイクルが異なる。</strong>イベントは1日中部々到着する。Wikiは一括で再計算される。分離しておくことで、dreamの書き換えがライブ書き込みと競合することはない。</li>
<li><strong>アトミックな公開とロールバック。</strong>各実行は完全に新しいWikiコレクションを書き込み、チェックに合格した後にのみエイリアスが切り替わり、以前のバージョンはロールバック用に保持される。</li>
<li><strong>生ログは不変のまま。</strong>dream後に<code translate="no">memory_events</code>内の何かをマークしたり書き換えたりする必要はない。ページが吸収したイベントは<code translate="no">source_event_ids</code>に一度だけ記録される。</li>
<li><strong>バッチエンジンがMilvusに書き込む方法と一致する。</strong>新しいコレクションの一括インポートはSparkジョブの自然な出力であり、行単位の更新よりもはるかに安価である。</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">書き込みパス</h3><p>オンラインで書き込まれるのは<code translate="no">memory_events</code>のみ。各ターンとツール呼び出しは1行になる（長いツール出力はチャンクに分割）。また、ノートは<code translate="no">kind = note</code>の行になる。アプリケーションは書き込み時に<code translate="no">dense</code>を計算する。MilvusはBM25ベクトルを計算し、NGRAMインデックスを維持するため、新しいエラーコードやファイルパスは行が配置されたと同時にgrep可能になる。ノートは書き込み時に重複排除されない。これはdreamジョブの役割であり、ホットパスを単純な挿入のままに保つ。</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">検索: 方向性はWiki、詳細はgrep</h3><p>2つのコレクションは異なる質問に答え、エージェントは両方を使用する。</p>
<p><strong>方向性はWikiを検索する。</strong>「リリースについて何を知っているか？」や「この障害に関連するものは何か？」は意味的な質問である。<code translate="no">memory_wiki</code>での<a href="https://milvus.io/docs/multi-vector-search.md">ハイブリッド検索</a>（denseとBM25を<a href="https://milvus.io/docs/rrf-ranker.md">RRFランカー</a>で融合）は適切なトピックページを返し、最近傍の他のページは関連するものを示す。各ヒットには<code translate="no">source_event_ids</code>が含まれる。証拠がどこにあるかである。</p>
<p><strong>詳細はイベントをgrepする。</strong>「署名者は正確に何を出力したのか？」や「どのコマンドで修正されたのか？」には要約ではなく元のテキストが必要である。<code translate="no">memory_events</code>ではこれは類似性ではなくフィルタリングである:</p>
<ul>
<li><code translate="no">E1042</code>のようなトークン全体に対する<a href="https://milvus.io/docs/keyword-match.md">キーワードマッチ</a>（<code translate="no">TEXT_MATCH</code>）。</li>
<li>パスの一部や関数名などの断片に対する、NGRAMインデックスで高速化された<code translate="no">LIKE</code>パターン。</li>
<li><code translate="no">meta</code>上の<a href="https://milvus.io/docs/json-field-overview.md">JSONフィルター</a>。たとえば失敗したツール呼び出しのみなど。</li>
<li>時間範囲と<code translate="no">session_id</code>。時間順で返される。</li>
</ul>
<p><strong>それらを組み合わせる。</strong>典型的なリコールは最初にWikiを検索し、次にそのページが引用するイベントまたはその周辺のセッション内のみをgrepする。Wikiはエージェントにどこを見るべきかを伝え、grepは実際に何が起こったかを読む。Wikiにまだ何もない場合（最後のdreamより新しいトピック）、エージェントはgrepし、最近のイベントを直接ハイブリッド検索する。injectedファクトはまったく検索されない。セッション開始時に<code translate="no">kind == "injected"</code>の単純なフィルターで読み込まれる。</p>
<p>これはエッセイの最適構成を反映している。上にキュレーションされたメモリ、その下に生の素材に対する検索。要約は古くなったり間違ったりすることがある。イベントは実際に起こったことである。実際のエージェントのトランスクリプトで各部分がどの程度貢献するかはまだ測定していないため、この分割を独自のワークロードでテストするための出発点として扱ってほしい。</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Sparkによるオフラインでのdreamingの実行</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>1回のdream実行をSparkジョブとして実行: イベントスナップショットと現在のWikiを読み込み、エージェントごとにクラスタリングし、トピックを分析し、LLMでページを書き、各主張を引用されたイベントに対して検証し、新しいWikiコレクションを一括インポートしてエイリアスを切り替える</span>
  </span>

<em>図4. 1回のdream実行をSparkジョブとして実行。概念図。</em></p>
<p>Dreamingは大規模なテーブルに対するバッチジョブであり、これはまさにSparkの用途である。<a href="https://milvus.io/docs/integrate_with_spark.md">Milvus用Sparkコネクタ</a>はコレクションをDataFrameに読み込み、一括インポートを通じてDataFramesを書き戻す。Zilliz Cloudを含み、Databricksのセットアップも文書化されている。1回の実行:</p>
<ol>
<li><strong>読み込み。</strong>前回の実行以降の<code translate="no">memory_events</code>のスナップショットと、現在のWikiバージョンをDataFramesに読み込む。ジョブは固定されたコピーで動作するため、ライブセッションは書き込みを継続できる。</li>
<li><strong>クラスタリング。</strong>エージェントごとに、Spark MLlib（たとえばk-means）でイベントベクトルをクラスタリングする。既存のWikiページに近いイベントは新しいトピックを開始する代わりにそのページのトピックに参加するため、ページIDは安定する。</li>
<li><strong>分析。</strong>各トピックをサイズ、新しさ、関与したセッション数でスコアリングする。ほぼ重複するノート、および近いが食い違うペア（同じエラーに対する2つの異なる修正など）を見つける。時間順と証拠がどちらが最新かを決定する。</li>
<li><strong>ページ書き込み。</strong>変更された各トピックについて、エグゼキュータからLLMを呼び出して1つのページを書き込むか更新する。今何が真実か、どう実行するか、既知の障害。各主張はその由来のイベントIDを引用する。</li>
<li><strong>検証。</strong>各主張を、それが引用するイベントに対してチェックする。これはエージェントが実行するのと同じgrepである。証拠のない主張は破棄される。これはエッセイが説明する「トランスクリプトに対するノートの訂正」ステップである。</li>
<li><strong>公開。</strong>ページを埋め込み、変更のないページを前方に引き継ぎ、結果を一括インポートで新しいコレクション<code translate="no">memory_wiki_&lt;run&gt;</code>として書き込み、行数と既知のクエリをいくつかチェックしてからエイリアスを切り替える。ロールバック用に以前のバージョンを保持する。セッション全体で最も使用されるファクトは<code translate="no">injected</code>行になり、固定予算内に収まる（Claude Codeでの同等物は<code translate="no">MEMORY.md</code>の最初の200行または25KB）。</li>
</ol>
<p>毎晩、またはエージェントごとの新しいセッション数が設定値に達したときにスケジュールする。各実行は新しいイベントのあるエージェントのみを再計算し、それ以外はすべて前方にコピーされる。コレクションスナップショットを読み取り、新しいコレクションを一括インポートできるエンジンはすべて同じパターンに適合する。ここではSparkのMilvusコネクタが公開され文書化されているためSparkを使用する。</p>
<p>生成するもののサイズに注意する。Anthropicのエッセイの1つのHarveyタスクでは、Wikiがソースコーパスの1.77倍に成長した。そのため、ページの長さに上限を設け、エージェントごとのwiki対イベント比率を追跡する。</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Anthropicのマネージドdreamingを使うべきか、それとも自前で構築するべきか？<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>すでにClaude Managed Agentsを実行しており、パイプラインを所有せずにキュレーションが必要な場合は、マネージドdreamingを使用する。異なるモデル、独自の検索、またはデータ処理の制御が必要な場合は、自前で構築する。それを決定する事実は、2026年11月19日時点のAnthropicの<a href="https://platform.claude.com/docs/en/managed-agents/dreams">dreamsドキュメント</a>による:</p>
<table>
<thead>
<tr><th>質問</th><th>マネージドdreaming（Anthropic）</th><th>自前構築（例: Milvus + Spark dreamジョブ）</th></tr>
</thead>
<tbody>
<tr><td>ステータス</td><td>リサーチプレビュー。リクエストによるアクセス</td><td>あなたが提供するもの次第</td></tr>
<tr><td>入力</td><td>1つのメモリストアと1〜100のセッション</td><td>あなたがログするものなら何でも</td></tr>
<tr><td>出力</td><td>新しいメモリストア。入力は変更されない</td><td>あなたの選択。ロールバック用に古いバージョンを保持</td></tr>
<tr><td>ランタイム</td><td>数分から数時間、非同期</td><td>ジョブ次第</td></tr>
<tr><td>コスト</td><td>選択したモデルの標準トークンレート</td><td>モデルトークンにインデックスストレージと計算</td></tr>
<tr><td>データ処理</td><td>セルフホストのManaged Agentsを除きZDR対象外。HIPAA対象外</td><td>あなたのインフラ、あなたのポリシー</td></tr>
<tr><td>メモリの検索</td><td>サンドボックス内のファイルツール。ベクトルインデックスは文書化されていない</td><td>Wikiのハイブリッド検索、イベントのgrep（キーワード、部分文字列、JSONフィルター）</td></tr>
</tbody>
</table>
<p>ドキュメントには独自のdreamを実行するためのクックブックレシピへのリンクもある。2つは組み合わせることができる。マネージドまたはセルフラン実行のdreamがメモリをキュレーションし、Milvusがすべてのレイヤーを検索可能に保つ。</p>
<h2 id="Try-it" class="common-anchor-header">試してみる<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dockerの<a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>、または<a href="https://cloud.zilliz.com/signup">無料のZilliz Cloudクラスター</a>（Zilliz CloudはマネージドMilvus）で完全な設計をプロトタイプする。Milvus Liteはここでは制限が多すぎる。この設計はNGRAMインデックスとSparkの一括インポートに依存しており、サーバーデプロイメントが必要である。データベースについては<a href="https://github.com/milvus-io/milvus">GitHubのMilvus</a>を、オフラインジョブについては<a href="https://milvus.io/docs/integrate_with_spark.md">Sparkコネクタガイド</a>を参照。</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">エージェントメモリとは何か？</h3><p>エージェントメモリとは、AIエージェントが自身の作業から獲得し、セッションをまたいで保持する知識である。Anthropicの2026年11月6日のエッセイはこれを4つのレイヤーに整理している。検索可能なトランスクリプト、エージェントが書き込むメモリノート、Wikiのような構造化表現、そしてすべてのセッションの開始時に読み込まれる小さなinjectedコンテキストである。ファインチューニング、インコンテキストラーニング、コンパクションは除外される。</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Claudeのドリーミングとは何か？</h3><p>ドリーミングはオフラインプロセスであり、Claudeが過去のセッショントランスクリプトと既存のメモリストアをレビューし、再編成されたストアを生成します。重複はマージされ、古いまたは矛盾したエントリは置き換えられ、新しい洞察が追加されます。Claude APIでは、これは1つのメモリストアと1〜100のセッションに対する非同期ジョブであり、2026年11月時点でリサーチプレビューです。入力ストアは決して変更されません。</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">エージェントメモリはRAGやベクトル検索を置き換えるのか？</h3><p>Anthropic自身の結果によれば、そうではありません。約35万ファイルのドキュメントコーパスにおいて、ドリーム処理されたwikiと検索の組み合わせは評価基準の61%を満たしました。検索のみでは53%、wikiのみでは48%でした。キュレーションされたメモリはエージェントが検索しなければならない量を減らしますが、最良の結果は生の素材に対する検索レイヤーを維持していました。</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Milvus上でエージェントメモリを構築するには？</h3><p>2つのコレクションを使用します。追記専用の<code translate="no">memory_events</code>コレクションは、すべてのターン、ツール呼び出し、メモを保持します。エージェントはキーワードマッチ、部分文字列マッチ、JSONフィルタを使って正確な詳細をgrepで検索します。<code translate="no">memory_wiki</code>コレクションはトピックごとに1ページを保持し、エージェントはハイブリッド密検索とBM25検索で方向性と関連トピックを見つけます。オフラインのSparkジョブがイベントをクラスタリングし、wikiページを作成・検証し、新しいコレクションバージョンとして一括インポートしてエイリアスを切り替えるため、セッションはブロックされず、すべてのバージョンをロールバックできます。</p>
