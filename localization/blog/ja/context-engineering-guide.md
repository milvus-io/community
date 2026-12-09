---
id: context-engineering-guide.md
title: AIエージェントのためのコンテキストエンジニアリング：実践ガイド
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: ''
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  context engineering, context engineering vs prompt engineering, context window
  management, agent context, tool retrieval, token budget
meta_title: |
  Context Engineering for AI Agents: A Practical Guide
desc: >-
  コンテキストエンジニアリングの解説：プロンプトエンジニアリングとの違い、エージェントコンテキストが失敗する理由、トークン予算、そしてMilvus上でのselectステップの構築方法
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>コンテキストエンジニアリングとは、LLMが各呼び出しで見るトークン（命令、ツール定義、取得した知識、メモリ、会話状態、ノート）を決定する作業です。プロンプトエンジニアリングは単一の命令の表現を調整します。コンテキストエンジニアリングは、その周囲のすべてを、固定されたトークン予算内で、ステップごとに組み立て、トリミングし、更新するシステムを構築します。</strong></p>
<p><em>最終更新: 2026年11月</em></p>
<p>50ステップ実行するエージェントは、それぞれ異なるコンテキストを持つ50回のモデル呼び出しを行います。エージェントの障害の多くは「モデルが十分に賢くない」というよりも、「モデルが間違った情報を見せられた」ことが原因です。たとえば、不要だった40個のツールスキーマ、ステップ3の古いエラー、重要だった唯一の制約を失った要約などです。このガイドでは、エージェントコンテキストに含まれるもの、その失敗の仕方、修正方法、具体的なトークン予算の計算、そして<a href="https://milvus.io/docs/quickstart.md">Milvus</a>で選択ステップを構築する方法（スキーマ、書き込みパス、ステップごとの読み取りパス）を説明します。</p>
<p><strong>要点</strong></p>
<ul>
<li>コンテキストエンジニアリングは<em>モデルが何を見るか</em>を決定します。プロンプトエンジニアリングは<em>単一の命令をどう表現するか</em>を決定します。前者は後者を含みます。</li>
<li>長いコンテキストは無料ではありません。Chromaは18モデルにわたって入力量が増えると精度が低下することを測定しました。単純なタスクでも同様です（<a href="https://www.trychroma.com/research/context-rot">Chroma、2025年7月</a>）。</li>
<li>悪いコンテキストには、名前の付いた失敗モードがあります。コンテキストロット、ポイズニング、ディストラクション、コンフュージョン、クラッシュです。それぞれに異なる修正方法があります。</li>
<li>ほとんどのテクニックは4つの操作に分類されます。コンテキストを書き出す、読み戻して選択する、圧縮する、別のウィンドウに隔離する、です。</li>
<li>すべてのコンポーネントにトークン予算を与え、余裕を残します。検索（ツール、ドキュメント、メモリ、コード）によって、動的な部分を小さく保つことができます。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">コンテキストエンジニアリングとは？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>コンテキストエンジニアリングとは、推論時にLLMが受け取るトークンの全体をキュレーションし、次のステップが成功する可能性を高める実践です。Anthropicはこれを、推論中に「最適なトークンセットをキュレーションし維持する」戦略と説明しています（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic、2025年9月29日</a>）。</p>
<p>この用語は2025年6月に広まりました。ShopifyのCEOであるTobi Lütkeは<a href="https://x.com/tobi/status/1935533422589399127">書き</a>、「プロンプトエンジニアリング」よりも「コンテキストエンジニアリング」を好むと述べています。タスクを合理的に解決可能にするためにモデルに必要なすべてを与えるという、中核となるスキルをより適切に表しているからです。Andrej Karpathyも<a href="https://x.com/karpathy/status/1937902205765607626">1週間後に同意</a>し、産業用LLMアプリは次のステップに必要な情報だけをコンテキストウィンドウに詰め込むものであると述べました。</p>
<p>これはチャットボットよりもエージェントにとって重要です。ループがあるからです。エージェントはツール呼び出しのたびにコンテキストを組み立て、すべてのツール結果が次の呼び出しの入力になります。取り込んだものはすべて増幅されます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>比較：プロンプトエンジニアリングは単一の呼び出し（命令、モデル、回答）を調整します。コンテキストエンジニアリングはエージェントループの各ステップでコンテキストを再構築します。命令は固定され、ツール、知識、メモリは各ステップで再選択され、各ツールの結果は次のステップの状態に追加されます。</span>
  </span>

<em>図1: 単一のプロンプトと、各ステップで再構築されるコンテキストの比較。概念図。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">コンテキストエンジニアリングとプロンプトエンジニアリングの違い<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>プロンプトエンジニアリングは命令文を最適化します。コンテキストエンジニアリングは入力全体とそれを生成するシステムを最適化します。コンテキストエンジニアリングされたシステム内でも良いプロンプトを書くことはありますが、プロンプトが保持できない情報を背負わせることを期待しなくなるだけです。</p>
<table>
<thead>
<tr><th></th><th>プロンプトエンジニアリング</th><th>コンテキストエンジニアリング</th></tr>
</thead>
<tbody>
<tr><td>中心となる問い</td><td>どう表現すべきか？</td><td>このステップでモデルは何を見るべきか？</td></tr>
<tr><td>作業単位</td><td>1つのプロンプトまたはテンプレート</td><td>マルチステップ実行におけるすべてのモデル呼び出し</td></tr>
<tr><td>主な入力</td><td>命令、例、出力形式</td><td>命令 + ツール + 取得データ + メモリ + 履歴 + ノート</td></tr>
<tr><td>典型的な失敗</td><td>曖昧または仕様不足の命令</td><td>欠落した事実、無関係なトークン、古くなったまたは矛盾した状態</td></tr>
<tr><td>使用するツール</td><td>プロンプトテンプレート、フューショット例、評価</td><td>検索、ベクトル検索、要約器、メモリストア、サブエージェント、トークンカウンタ、トレース</td></tr>
<tr><td>デバッグ方法</td><td>プロンプトを書き直して再実行する</td><td>トレース内の組み立てられたコンテキストを調べ、それを構築したパイプラインを修正する</td></tr>
</tbody>
</table>
<p>経験則：タスクが1つのプロンプトに貼り付けられる情報で解決できる場合、プロンプトエンジニアリングで十分です。エージェントが外部知識、ターン間の継続性、または快適に収まらない数のツールを必要とする場合、ボトルネックはコンテキストに移ります。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">エージェントのコンテキストウィンドウには何が含まれるのか？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>エージェントのコンテキストウィンドウは6つの部分と、回答用に確保されたスペースで構成されます。一部は静的でほとんど変わりませんが、残りは各ステップでコードによって組み立てられます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>エージェントコンテキストウィンドウの図：プロンプトファイル、ツールレジストリ、知識インデックス、メモリストア、セッションログ、ノートストアが、ウィンドウ内の6つの積み重ねられたブロック（命令、ツール定義、取得した知識、メモリ、会話状態、スクラッチパッド）に供給され、下部に出力スペースが確保されています。</span>
  </span>

<em>図2: エージェントコンテキストの6つの部分と、それぞれの供給元。ティール色の部分は通常、ベクトルインデックスによって提供されます。</em></p>
<ol>
<li><strong>命令。</strong> システムプロンプト、役割、ルール、出力形式、および<code translate="no">AGENTS.md</code>や<code translate="no">CLAUDE.md</code>などのプロジェクトファイル。セッション全体で安定しているため、最初に配置します。プロンプトキャッシュをサポートするプロバイダは、変更されていないプレフィックスを再利用します。</li>
<li><strong>ツール定義。</strong> 各呼び出し可能なツールの名前、説明、JSONスキーマ。これらは過小評価されがちです。MCPサーバーをいくつか接続するだけで、毎回数十のスキーマを送信することになります。</li>
<li><strong>取得した知識。</strong> このステップのために取得したドキュメント、チケット、コードチャンク、データベース行。</li>
<li><strong>メモリ。</strong> セッションを超えて存続する事実と好み。ユーザーが先週決定したこと、どのアプローチがすでに失敗したかなど。ストレージ側については、<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropicの「Dreaming」エッセイ後のエージェントメモリ</a>で説明しています。</li>
<li><strong>会話状態。</strong> ユーザーのターン、エージェント自身のメッセージ、ツール呼び出し、ツール結果。これらはターンごとに増加します。</li>
<li><strong>スクラッチパッド。</strong> エージェントの計画、TODOリスト、作業メモ。理想的には、履歴に散在させるのではなく、書き換え可能な単一のレコードとして保持します。</li>
</ol>
<p>残りのスペースは、推論トークンを含むモデルの出力用です。ウィンドウを100%まで埋める計画は立てないでください。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">なぜ長いコンテキストは失敗するのか？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>長いコンテキストが失敗する理由は、モデルがすべてのトークンを平等に使用するわけではないからです。また、悪いトークンは一度ウィンドウに入ると、後のステップに影響を与え続けます。5つの名前付き失敗モードで、ほとんどの問題を説明できます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>コンテキストの失敗モードを説明する5つのカード：コンテキストロット（入力が増えると精度が低下）、ポイズニング、ディストラクション、コンフュージョン、クラッシュ。それぞれに例と修正方法があります。</span>
  </span>

<em>図3: コンテキストロットは長さによる全般的な影響です。他の4つは、どの種類の悪いトークンが混入したかを説明します。</em></p>
<p><strong>コンテキストロット。</strong> この用語はChromaのテクニカルレポート<a href="https://www.trychroma.com/research/context-rot"><em>コンテキストロット：入力トークンの増加がLLM性能に与える影響</em></a>（Hong、Troynikov、Huber、2025年7月14日）に由来します。18モデルにわたって、入力長が増えるにつれて性能は信頼性を失いました。単純な検索タスクでも同様です。ディストラクタ（妨害要素）はそれを悪化させ、LongMemEvalでは、すべてのモデルが約11万3千トークンのフルプロンプトよりも、約300トークンの焦点を絞ったプロンプトで高いスコアを記録しました。以前の結果も同じ方向を示しています。モデルは長い入力の先頭と末尾にある情報を、中間にある情報よりもよく取得します（<a href="https://arxiv.org/abs/2307.03172">Liuら（2023年）「Lost in the Middle」</a>）。ロットが発生する理由と、それに対する検索戦略の詳細については、<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AIエージェントを接地し続ける：コンテキストロットを防ぐコンテキストエンジニアリング戦略</a>を参照してください。</p>
<p>他の4つの名前は、Drew Breunigの投稿<a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>長いコンテキストが失敗する仕組み</em></a>（2025年6月22日）に由来します。この投稿は、ポイズニングを指摘したDeepMind Gemini 2.5レポートを引用しています。</p>
<ul>
<li><strong>コンテキストポイズニング。</strong> 幻覚や誤った事実がコンテキストに入り込み、何度も参照されます。Gemini 2.5 Pokemonエージェントは、ゲーム状態に関する誤情報がノートに入り込んだ後、不可能な目標を追求しました。</li>
<li><strong>コンテキストディストラクション。</strong> 履歴が長くなりすぎて、モデルが訓練よりも履歴に頼り、過去の行動を繰り返します。Breunigは、約10万トークンを超えたGeminiエージェント（逸話的）と、Llama 3.1 405bの正解率が約3.2万トークンあたりから低下し始めたDatabricksの研究を引用しています。</li>
<li><strong>コンテキストコンフュージョン。</strong> 過剰なコンテンツ、多くの場合はツールが多すぎることが、回答品質を低下させます。彼が引用するある研究では、量子化されたLlama 3.1 8bは46のツールが利用可能なタスクに失敗しましたが、19では成功しました。</li>
<li><strong>コンテキストクラッシュ。</strong> コンテキストの各部分が互いに矛盾します。典型的には、初期の誤った試みと、後での正しい情報が隣り合わせになることです。MicrosoftとSalesforceの研究者がベンチマークのプロンプトを複数のターンに分割したところ、性能は平均39%低下しました（<a href="https://arxiv.org/abs/2505.06120">Labanら、2025年</a>）。</li>
</ul>
<p>これらをデバッグ用の語彙として扱ってください。トレースを開き、失敗したステップの正確なコンテキストを読み、5つのうちどれに該当するかを特定します。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">有効なコンテキストエンジニアリング手法<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ほぼすべてのテクニックは、次の4つのいずれかを行います。コンテキストをウィンドウ外に書き出す、選択して呼び戻す、圧縮する、あるいは別のウィンドウに分離する。このグループ分けはLangChainの<a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>エージェントのためのコンテキストエンジニアリング</em></a>（2025年7月2日）に基づいています。Anthropicのガイドは同じセットを、コンパクション、ノート作成、サブエージェント、ジャストインタイム検索として説明しています。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>テクニックの4列マップ：write（構造化ノート、メモリ書き込み、オフロードされたツール出力、ルールファイル）、select（ジャストインタイムロード、ナレッジ・ツール・メモリ・コードの検索）、compress（コンパクション、ツール結果のクリア、トリミング、出力フィルタ）、isolate（サブエージェント、サンドボックス、状態フィールド、テナント単位のスコープ設定）。それぞれが対処する障害モードも併記。</span>
  </span>

<em>図4. コンテキストウィンドウに対する動作別にグループ化したテクニック。ティール色の項目はベクトルデータベースのワークロード。</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">検索とジャストインタイムロード（select）</h3><p>ファイルパス、ID、検索クエリなどの軽量な参照だけをコンテキストに保持し、エージェントが必要としたときだけコンテンツをロードします。コーディングエージェントはこれを<code translate="no">grep</code>とファイル読み込みで行います。正確な名前では特定できないもの（検索語を使わずに「レート制限」について論じた設計ドキュメント、3週間前の記憶、200個の中から適切なツール）には、セマンティック検索が必要です。クエリを埋め込み、インデックスを検索し、上位の結果をいくつかコンテキストに入れます。密ベクトルと<a href="https://milvus.io/docs/full-text-search.md">BM25全文検索</a>を組み合わせたハイブリッド検索は、言い換えと正確な識別子の両方を捕捉できます。</p>
<p>検索は混乱（confusion）への主な対策でもあります。より少なく、より関連性の高いチャンクが、より多くのチャンクよりも優れています。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">コンパクションと要約（compress）</h3><p>履歴がしきい値に近づいたら、それを要約し、要約から続行します。Anthropicは、最も軽い形態から始めることを推奨しています。すなわち、エージェントがすでに処理した古いツール結果をクリアすることです。コンパクションは情報を失うものであり、質の悪い要約は以降のすべてのステップを汚染し得るため、最近のターンは逐語的に残し、決定事項と未解決の質問を明示的に保持し、要約プロンプトを他のものと同じようにトレースに対してテストしてください。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>コンパクションの前後：75%トリガー時点では、ウィンドウは命令、ナレッジ、長い逐語の古いターン、使用済みツール結果を保持しています。消費済みツール結果のクリアと古いターンの要約後は、決定事項と未解決の質問の短い要約、クリアされた結果への参照、最近のターンの逐語、空き領域を保持します。</span>
  </span>

<em>図5. コンパクション。最初に最も軽いステップから。高さは概念図です。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">サブエージェントと分離（isolate）</h3><p>焦点を絞ったタスクを、独自のクリーンなウィンドウを持つサブエージェントに渡し、凝縮された結果だけを返させるようにします。Anthropicによると、数万トークンで探索するサブエージェントは、通常1,000〜2,000トークンをリードエージェントに返します。分離は衝突（clash）に対する最も強力な対策です。失敗した試行はサブエージェントのウィンドウに留まり、メインのウィンドウには決して到達しません。コストは総トークン数の増加と、引き継ぎ時に詳細が失われるリスクです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>リードエージェントが3つのサブエージェント（コードベースの検索、設計ドキュメントの閲覧、障害の再現）に焦点を絞ったタスクを送信します。各サブエージェントは独自のウィンドウで数万トークンを使って探索し、1,000〜2,000トークンの結果を返すため、行き止まりがリードのウィンドウに到達することはありません。</span>
  </span>

<em>図6. サブエージェントによる分離。</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">検索によるツール選択（select）</h3><p>毎回すべてのツールスキーマを送信する代わりに、ツールの説明をインデックス化し、現在のリクエストに一致するいくつかを検索します。RAG-MCP論文は、完全なツールリストをプロンプトに含めたベースラインの13.62%に対して、ツール選択精度が43.13%だったと報告し、その一方でプロンプトのトークンを半分以上削減しました（<a href="https://arxiv.org/abs/2505.03275">Gan and Sun、2025年5月</a>）。セマンティックマッチとハードフィルタ（権限、テナント、リスクレベル）を組み合わせてください。以下の設計はその方法を示しています。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">構造化ノート（write）</h3><p>エージェントが計画と作業ノートをウィンドウ外に保持し、必要なときに再読み込みできるようにします。ノートはコンパクション後も残ります。スクラッチパッドは、増え続けるトランスクリプトではなく、エージェントが書き直す小さな記録になります。セッションをまたいで保持する必要があるメモリについては、出典（誰が、いつ、どのソースから）付きで永続的な事実をストアに書き込み、誤ったノートを発見して削除できるようにします。<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">エージェントメモリに関する記事</a>では、追記専用のイベントログとオフラインで再構築されるキュレーションされたWikiというMilvus設計を示しています。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">テクニックと障害モードの対応付け</h3><table>
<thead>
<tr><th>トレース内の症状</th><th>推定される障害モード</th><th>最初に試すこと</th></tr>
</thead>
<tbody>
<tr><td>間違ったツールが選択される、または類似した名前から幻覚したツールが選択される</td><td>混乱（Confusion）</td><td>上位k件のツールを検索し、ツールの説明を厳密化する</td></tr>
<tr><td>エージェントがすでに試したアクションを繰り返す</td><td>注意散漫（Distraction）</td><td>消費済みツール結果をクリアし、より早くコンパクションする</td></tr>
<tr><td>エージェントが自分自身の過去の誤りに由来する「事実」を引用する</td><td>汚染（Poisoning）</td><td>ノートやメモリに書き込む前に検証し、クリーンな要約から再開する</td></tr>
<tr><td>最終回答が初期の誤った推測と後からのエビデンスを混在させる</td><td>衝突（Clash）</td><td>失敗した試行を刈り取り、探索をサブエージェントに委ねる</td></tr>
<tr><td>セッションが長くなるにつれて品質が低下し、単一の悪い項目がない</td><td>腐敗（Rot）</td><td>コンパクションのしきい値を下げ、より少なくより良いチャンクを検索する</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">コンテキストウィンドウ全体のトークン予算の立て方<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>各コンポーネントに明示的なトークン予算を割り当て、すべての呼び出しでそれと照合して測定し、出力とスパイク用にヘッドルームを確保してください。予算がないと、増大する部分（ツール結果と履歴）が、重要な部分（命令と検索されたエビデンス）を静かに押しのけてしまいます。</p>
<p>ここでは128Kトークンのウィンドウの実例を示します。この配分は、自身のトレースから調整するための出発点であり、測定された最適値ではありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>128Kトークンウィンドウの縮尺どおりの積み上げバー：命令2K、ツール定義4K、検索ナレッジ24K、メモリ3K、会話状態16K、スクラッチパッド3K、現在のツール結果20K、出力リザーブ16K、ヘッドルーム40K。96Kでコンパクションがトリガーされます。</span>
  </span>

<em>図7. 縮尺どおりに描いたトークン予算の例。コンパクションはウィンドウの75%でトリガーされます。</em></p>
<table>
<thead>
<tr><th>コンポーネント</th><th style="text-align:right">予算（トークン）</th><th style="text-align:right">割合</th><th>予算内に収める方法</th></tr>
</thead>
<tbody>
<tr><td>命令</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>短いシステムプロンプト。詳細はオンデマンドで読み込むファイルに</td></tr>
<tr><td>ツール定義</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>接続されたすべてのツールではなく、上位k件の検索ツール</td></tr>
<tr><td>検索ナレッジ</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>ハイブリッド検索、再ランク付けされた8〜12個のチャンク</td></tr>
<tr><td>メモリ</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>ユーザーと新しさでフィルタし、重複排除</td></tr>
<tr><td>会話状態</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>ローリング要約と直近数ターンの逐語</td></tr>
<tr><td>スクラッチパッド／計画</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>エージェントが書き直す1つのノート記録</td></tr>
<tr><td>現在のツール結果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>大きな出力を切り詰め、使用後にクリア</td></tr>
<tr><td>出力リザーブ</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>（推論を含む）</td></tr>
<tr><td>ヘッドルーム</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>スパイクを吸収。コンパクションは制限前に発動</td></tr>
<tr><td><strong>合計</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>推定ではなく、プロバイダーのトークンカウンターで数え、各トレースでコンポーネントごとの数値を記録してください。しきい値は、「コンテキストを小さく保つ」のような曖昧な表現ではなく、強制可能なルール（「75%でコンパクション」「検索チャンクは最大12個」）として記述してください。ヘッドルームは意図的なものです。コンテキストの腐敗を考慮すると、最後の30%を空けておく方が、埋まったときに何が起こるかをデバッグするよりも安上がりです。測定済みのコンポーネント別数値はまだ公開していません。ご自身で記録し、その数値から配分を調整してください。</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">コンテキストエンジニアリングにおけるベクトル検索の位置づけ<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ベクトル検索は、正確なキーで検索できないものに対する「select」ステップです。エージェントシステムでは、ベクトル検索は4つの場面で登場します。これらはすべて、上記の予算のうち動的でステップごとの部分に貢献します。</p>
<table>
<thead>
<tr><th>用途</th><th>インデックス対象</th><th>通常必要なフィルタ</th><th>備考</th></tr>
</thead>
<tbody>
<tr><td>ツール検索</td><td>ツール名＋説明</td><td>権限、リスクレベル、テナント</td><td>数十個のツールを超えると最大の効果</td></tr>
<tr><td>ナレッジ検索</td><td>ドキュメント、チケット、Wikiのチャンク</td><td>製品、バージョン、アクセスレベル</td><td>ハイブリッドの密ベクトル＋BM25が正確な識別子に有効</td></tr>
<tr><td>メモリ検索</td><td>事実、決定事項、エピソード要約</td><td>ユーザーID、時間範囲</td><td><a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">エージェントメモリに関する記事</a>を参照</td></tr>
<tr><td>コード検索</td><td>関数とファイルのチャンク</td><td>リポジトリ、ブランチ、パス</td><td><code translate="no">grep</code>を補完し、置き換えるものではない</td></tr>
</tbody>
</table>
<p>ここでは、生の速度よりも2つの特性が重要です。1つ目は<strong>フィルタ付き検索</strong>です。エージェント向けの検索にはほぼ常にスコープ（このユーザー、このテナント、読み取り専用ツール）があり、<a href="https://milvus.io/docs/filtered-search.md">Milvusのフィルタ付き検索</a>はベクトルクエリの一部としてスカラーフィルタを適用します。大規模なユーザーごとのメモリでは、<a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a>と<a href="https://milvus.io/docs/multi_tenancy.md">マルチテナンシー戦略</a>により、各テナントのデータを分離できます。2つ目は<strong>ハイブリッド検索</strong>です。Milvusは1つのリクエストで密ベクトル検索とスパース（BM25）検索を実行し、<a href="https://milvus.io/docs/multi-vector-search.md">マルチベクトルハイブリッド検索</a>で説明されているように、RRFなどのリランカーでそれらを融合できます。</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Milvus でセレクトステップを構築する方法<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>セレクトステップは、各モデル呼び出しの前に実行される小さなサービスです。どのツール、ドキュメント、メモリをウィンドウに入れるかを決定し、上記のトークン予算を適用します。以下は、Milvus を唯一のストアとして構築する方法の一例です。これは参照用の設計であり、ベンチマークされたシステムではありません。</p>
<h3 id="Architecture" class="common-anchor-header">アーキテクチャ<button data-href="#Architecture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>コンテキストアセンブラのアーキテクチャ：エージェントの各ステップに対して、ユーザーメッセージと現在のプランステップからクエリが構築されます。アセンブラは、tool_registry コレクションからポリシーフィルタでツールを取得し、knowledge_chunks コレクションからハイブリッド検索とキーワードマッチで知識を取得し、memory_wiki と memory_events の各コレクションからメモリを取得します。予算ステップは各コンポーネントをトークン制限内に保ち、安定した部分を先に並べ、組み立てられたコンテキストをモデルに送信し、コンポーネントごとのトークン数をログに記録します。</span>
  </span>

<em>図 8. Milvus 上のコンテキストアセンブラ。概念図。</em></p>
<p>各ステップで、アセンブラは次のことを行います。</p>
<ol>
<li><strong>クエリを構築する</strong>：ユーザーの最新メッセージとエージェントの現在のプランステップから（履歴全体からではなく）構築します。</li>
<li><strong>ツールを選択する</strong>：<code translate="no">tool_registry</code> から、ポリシーでフィルタリングして選択します。</li>
<li><strong>知識を選択する</strong>：<code translate="no">knowledge_chunks</code> から、意味と正確な識別子によって選択します。</li>
<li><strong>メモリを選択する</strong>：<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropic の「Dreaming」エッセイに関するエージェントメモリ</a>で説明されている2つのメモリコレクションから選択します。方向性については wiki を検索し、詳細についてはイベントログを grep します。</li>
<li><strong>予算を適用する</strong>：各コンポーネントを制限内に切り詰め、安定した部分を先に置いてプレフィックスキャッシュが機能するようにし、コンポーネントごとのトークン数をトレースとともに記録します。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">スキーマ<button data-href="#Schema" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><code translate="no">tool_registry</code>（呼び出し可能なツールごとに1行）：</p>
<table>
<thead>
<tr><th>フィールド</th><th>型</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR、主キー</td><td>サーバーとツール名を組み合わせ、サーバーを再登録したときに重複ではなく upsert として書き込まれるようにします。</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>MCP サーバーまたはツールが属する関数グループ。</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR、アナライザとマッチを有効化</td><td>名前と説明。BM25 とキーワードマッチへの入力。</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code> の埋め込み。</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvus の <a href="https://milvus.io/docs/full-text-search.md">BM25 関数</a>によって生成されます。</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> または <code translate="no">write</code>。主要なポリシーフィルタ。</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY of VARCHAR</td><td>ツールを表示できるエージェントロールまたはテナント。</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>削除せずにツールを無効化します。</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>プロンプト内で完全な定義が消費するトークン。登録時に一度だけカウントされます。</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>モデルに渡される完全なツール定義。</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>（ドキュメント、チケット、コードのチャンクごとに1行）：</p>
<table>
<thead>
<tr><th>フィールド</th><th>型</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR、主キー</td><td>ドキュメント ID とチャンク位置。</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>チャンクの出典。引用や再取り込みに使用します。</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>スコープフィルタ。古いバージョンは検索可能ですが、デフォルトの結果には含まれません。</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>誰が表示できるか。すべてのクエリでフィルタリングされます。</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR、アナライザとマッチを有効化</td><td>チャンク本文。BM25 とキーワードマッチへの入力。</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>ベクトル</td><td>ハイブリッド検索用の埋め込みと BM25。</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY of VARCHAR</td><td>取り込み時に抽出したエラーコード、チケット番号、シンボル名。正確なルックアップ用。</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>チャンクが消費するトークン。取り込み時にカウントされます。</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>鮮度。タイブレークと古いコンテンツのチェック用。</td></tr>
</tbody>
</table>
<p>ほとんどの作業を行うのは2つのフィールドです。<strong><code translate="no">token_count</code> と <code translate="no">token_cost</code></strong> により、アセンブラは毎回候補をトークン化する代わりに、保存された数値を合計して予算を満たします。<strong>ポリシーフィールド</strong>（<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）は、アクセス許可を <a href="https://milvus.io/docs/filtered-search.md">フィルタリング検索</a>に変換します。<code translate="no">risk == "read"</code> でフィルタリングする診断ステップが、たとえ説明が似ていても書き込みツールを見ることはありません。多くのテナントの場合、テナントフィールドの <a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a>と <a href="https://milvus.io/docs/multi_tenancy.md">マルチテナンシー戦略</a>によって、各テナントのデータを分離できます。</p>
<h3 id="Write-path" class="common-anchor-header">書き込みパス<button data-href="#Write-path" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><strong>ツール</strong>は、MCP サーバーが接続または変更されたときに書き込まれます。アセンブラは名前と説明を埋め込み、完全な定義のトークンをカウントし、<code translate="no">tool_id</code> で upsert します。登録はまれにしか発生しないため、この処理は軽量です。</li>
<li><strong>知識</strong>はパイプラインによって取り込まれます。チャンク化、埋め込み、トークン数のカウント、挿入です。最初の大規模な読み込みは、一括インポートの方が高速です（<a href="https://milvus.io/docs/integrate_with_spark.md">Spark コネクタ</a>が Parquet を書き込んでインポートします）。その後の更新は、<code translate="no">chunk_id</code> による挿入または upsert です。</li>
<li><strong>メモリ</strong>は、エージェントが作業中に追記専用のイベントログへ書き込み、オフラインでキュレーションします。この設計は<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">メモリに関する記事</a>で説明しています。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">読み取りパス：各ステップで行われること<button data-href="#Read-path-what-happens-on-every-step" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ol>
<li><strong>ツール。</strong><code translate="no">tool_registry</code> に対して <a href="https://milvus.io/docs/multi-vector-search.md">ハイブリッド検索</a>（dense と BM25 を RRF で融合）を実行し、<code translate="no">enabled</code>、<code translate="no">risk</code>、ロールでフィルタリングします。結果を順に確認し、<code translate="no">token_cost</code> の合計がツール予算（上記の例では4,000トークン）を下回る間ツールを追加します。上位の結果が外れた場合にエージェントがさらにツールを要求できるよう、小さな <code translate="no">search_tools</code> メタツールを常に含めます。</li>
<li><strong>知識。</strong><code translate="no">knowledge_chunks</code> に対してハイブリッド検索を実行し、製品、バージョン、アクセスレベルでフィルタリングします。リクエストに正確な識別子（エラーコード、関数名、チケット番号）が含まれている場合は、リテラルルックアップも実行します。これにより、その識別子を含むチャンクが、より高いスコアの言い換えに埋もれることがありません。単純な <a href="https://milvus.io/docs/keyword-match.md">キーワードマッチ</a>だけでは不十分です。アナライザは <code translate="no">PAY-1042</code> を <code translate="no">pay</code> と <code translate="no">1042</code> に分割し、どちらかのトークンに一致する可能性があるためです。取り込み時に識別子を <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">配列フィールド</a>に抽出してフィルタリングするか、<a href="https://milvus.io/docs/phrase-match.md">フレーズマッチ</a>または NGRAM インデックスされたテキストへの <code translate="no">LIKE</code> パターンを使用します。再ランク付けを行い、<code translate="no">token_count</code> の合計が知識予算を下回る間チャンクを追加します。</li>
<li><strong>メモリ。</strong>関連トピックについてメモリ wiki を検索し、そのページが引用するイベント内のイベントログを grep し、メモリ予算内に収めます。</li>
<li><strong>組み立て。</strong>指示とツール定義は最も変化が少ないため最初に置き、その後に知識、メモリ、会話状態、スクラッチパッドを置きます。各コンポーネントのトークン数をトレースとともに記録します。</li>
<li><strong>必要に応じてコンパクト化。</strong>合計がコンパクト化のトリガー（例ではウィンドウの75%）を超えた場合は、まず消費済みのツール結果をクリアし、次に古いターンを要約します。</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>4,000トークンのツール予算を満たす実際の例：ハイブリッド検索で読み取り専用ツールがランク付けされ、書き込みツールはフィルタで除外されます。アセンブラは保存済みのトークンコストをランク順に加算し、4,000を超えるツールの手前で停止して、合計3,850トークンの6つのツールと search_tools メタツールを送信します。</span>
  </span>

<em>図 9. 保存されたトークンコストからツール予算を埋める。説明用の数値。</em></p>
<p>同じパターンはコード検索にも適用できます。関数とファイルチャンクをリポジトリ、ブランチ、パスをフィルタとしてインデックスし、シンボル名にはキーワードマッチを使用します。構造化されたコードでは、シンボルインデックスと単純な <code translate="no">grep</code> が今でも最も安価な最初の手段です。セマンティック検索は、大規模または不慣れなリポジトリでその価値を発揮します。<a href="https://milvus.io/blog/claude-code-context-management-tools.md">Claude Code のコンテキスト管理用のオープンソースツール</a>のまとめでは、両方のアプローチを比較しています。</p>
<p>そもそもなぜツールを取得するのでしょうか？十数個のツールであれば、すべて送信することもできます。このパターンが効果を発揮するのは、接続された MCP サーバーによってツールが数十から数百に増えたときです。上記の混乱結果はそこから来ています。当社はまだ独自のツール選択ベンチマークを実行していないため、上記の RAG-MCP の数値が効果の大きさに関する最良の公開リファレンスです。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">本番環境におけるコンテキストエンジニアリングのチェックリスト<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>すべてのモデル呼び出しで、組み立てられたコンテキストを、コンポーネントごとのトークン数とともに記録する。</li>
<li>各コンポーネントに予算を設定し、ウィンドウサイズを大きく下回る時点でコンパクト化する。</li>
<li>安定したコンテンツを最初に置き、プレフィックスキャッシュが機能するようにする。</li>
<li>スコープフィルタを使って、ステップごとにツール、ドキュメント、メモリを取得する。</li>
<li>消費済みのツール結果をクリアし、大きな出力をウィンドウの外に移して参照を保持する。</li>
<li>ノートやメモリに書き込む前に検証し、来歴（プロヴェナンス）を保持する。</li>
<li>ノイズの多い探索はサブエージェントに委譲する。</li>
<li>プロンプトを変更する前に、失敗の分類（腐敗、汚染、注意散漫、混乱、衝突）を行う。</li>
</ol>
<p>セッションをまたいで実行されるエージェントには、永続的なメモリも必要です。これはコンテキストの問題であると同時に、ストレージの問題でもあります。<strong><a href="https://cloud.zilliz.com/signup">Zilliz Cloud でセレクトステップとエージェントメモリを構築する（無料ティア）</a></strong>か、<a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> を Docker でローカルに実行してください。</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">コンテキストエンジニアリングとは、簡単に言うと何ですか？<button data-href="#What-is-context-engineering-in-simple-terms" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>コンテキストエンジニアリングとは、AIモデルが呼び出されるたびに何を参照するかを選定することです。エージェントの場合、コンテキストウィンドウに含める指示、ツール定義、取得したドキュメント、メモリ、会話履歴、ノートを選択し、それ以外をすべて除外することを意味します。その目的は、次のステップを成功させるのに十分な情報をモデルに与えつつ、無関係または矛盾したトークンで埋め尽くさないことです。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">コンテキストエンジニアリングはプロンプトエンジニアリングに取って代わるのでしょうか？</h3><p>いいえ。プロンプトエンジニアリングはコンテキストエンジニアリングの一部です。明確で構造化された指示は依然として必要ですが、エージェントシステムでは、指示が占めるトークンは通常わずかな割合です。コンテキストの大部分は、ツール定義、取得したデータ、履歴であり、そのため品質問題のほとんどは、選択・保持される内容、つまりコンテキストエンジニアリングの役割に起因します。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">コンテキストロットとは？</h3><p>コンテキストロットとは、タスクが単純なままであっても、入力長が長くなるにつれてLLMの精度が低下することです。Chromaは2025年7月のテクニカルレポートでこの用語を作り、18のモデルをテストしたところ、入力が長く、気を散らすコンテンツが含まれると性能の信頼性が低下することが分かりました。実践的な教訓は、大きなコンテキストウィンドウに頼るのではなく、より少ない、より関連性の高いトークンを送ることです。この点については、<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AIエージェントのグラウンディングを維持する</a>でさらに詳しく説明しています。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">エージェントのコンテキストはどのくらいのサイズにすべきですか？</h3><p>サイズはモデルの最大値ではなく、予算に基づいて決めてください。実用的な出発点としては、コンポーネントごと（指示、ツール、取得した知識、メモリ、履歴、ノート、出力）に明示的なトークン上限を割り当て、ウィンドウの70〜80%程度でコンパクションをトリガーし、残りを予備として確保します。その後、トレースで実際のコンポーネントごとのトークン数を計測し、そこから調整します。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">ベクターデータベースはコンテキストエンジニアリングにどのように役立ちますか？</h3><p>ベクターデータベースは、正確なキーで検索できないコンテンツの「選択」ステップを担当します。現在のステップに必要な少数の関連ツール、ドキュメントチャンク、コードスニペット、またはメモリを、ユーザー、テナント、権限でフィルタリングして取得し、それらのみがモデルに到達します。これにより、コンテキストの動的な部分を小さく保ち、コンテキストの混乱とコンテキストロットに対処します。</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">長いタスクでは、サブエージェントとコンパクションのどちらを使うべきですか？</h3><p>1つのエージェントの履歴が増えるが作業が単一スレッドである場合は、コンパクションを使用します。一部の詳細を犠牲にしても連続性を維持できます。タスクに分離可能な部分（コードベースの検索や多数のドキュメントの読み取りなど）がある場合は、サブエージェントを使用します。各サブエージェントがクリーンなウィンドウ内で探索し、短い結果のみを返すためです。多くの本番エージェントは両方を使用しています。</p>
