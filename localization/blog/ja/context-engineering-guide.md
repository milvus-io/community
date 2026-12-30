---
id: context-engineering-guide.md
title: AIエージェントのためのコンテキストエンジニアリング：実践ガイド
author: James Luan
date: 2026-11-27T00:00:00.000Z
cover: assets.zilliz.com/context_engineering_for_AI_agents_c32dd78f2e.png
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
  コンテキストエンジニアリングの解説：プロンプトエンジニアリングとの違い、エージェントコンテキストが失敗する理由、トークンバジェット、そしてMilvus上でセレクトステップを構築する方法
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>コンテキストエンジニアリングとは、LLMが各呼び出しで参照するトークンを決定する作業です。具体的には、指示、ツール定義、取得した知識、メモリ、会話状態、メモなどが含まれます。プロンプトエンジニアリングは1つの指示の文言を調整するものですが、コンテキストエンジニアリングは、固定されたトークン予算内で、その周囲にあるすべての要素をステップごとに組み立て、トリミングし、更新するシステムを構築します。</strong></p>
<p><em>最終更新日：2026年11月</em></p>
<p>50ステップ実行するエージェントは、毎回異なるコンテキストで50回のモデル呼び出しを行います。エージェントの失敗の多くは「モデルが十分に賢くない」からではなく、「モデルに誤った情報が表示された」からです。不要な40個のツールスキーマ、ステップ3からの古いエラー、重要だった唯一の制約が欠落した要約などです。このガイドでは、エージェントのコンテキストに何が含まれるか、その失敗の仕組み、修正方法、具体的なトークン予算の例、そして<a href="https://milvus.io/docs/quickstart.md">Milvus</a>での選択ステップの構築方法（スキーマ、書き込みパス、ステップごとの読み取りパス）について説明します。</p>
<p><strong>主な要点</strong></p>
<ul>
<li>コンテキストエンジニアリングは<em>モデルが参照する内容</em>を決定し、プロンプトエンジニアリングは<em>1つの指示の文言</em>を決定します。前者は後者を含みます。</li>
<li>長いコンテキストは無料ではありません。Chromaは、単純なタスクでも入力が増えるにつれて精度が低下することを18のモデルで測定しました（<a href="https://www.trychroma.com/research/context-rot">Chroma、2025年7月</a>）。</li>
<li>悪いコンテキストには名前付きの失敗パターンがあります。劣化、汚染、注意散漫、混乱、衝突です。それぞれに異なる修正方法があります。</li>
<li>ほとんどのテクニックは4つの操作に分類されます。コンテキストを書き出す、選択して読み戻す、圧縮する、または別ウィンドウに隔離する、の4つです。</li>
<li>すべてのコンポーネントにトークン予算を割り当て、余裕を残してください。検索（ツール、ドキュメント、メモリ、コード）によって、動的な部分を小さく保つことができます。</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">コンテキストエンジニアリングとは何か？<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>コンテキストエンジニアリングとは、次のステップが成功する可能性を高めるために、推論時にLLMが受け取るトークンの完全なセットをキュレーションする実践です。Anthropicはこれを、推論中に「最適なトークンセットをキュレーションし維持する」ための戦略と説明しています（<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic、2025年9月29日</a>）。</p>
<p>この用語は2025年6月に広まりました。ShopifyのCEOであるTobi Lütke氏は、タスクが合理的に解決可能であるためにモデルに必要なものをすべて与えるという中核スキルをより適切に表現しているとして、プロンプトエンジニアリングよりも「コンテキストエンジニアリング」を好むと<a href="https://x.com/tobi/status/1935533422589399127">投稿</a>しました。Andrej Karpathy氏も<a href="https://x.com/karpathy/status/1937902205765607626">1週間後に同意</a>し、産業用LLMアプリケーションは次のステップにちょうど良い情報でコンテキストウィンドウを満たすことだと説明しました。</p>
<p>エージェントにとってはチャットボットよりも重要です。ループがあるためです。エージェントはツール呼び出しのたびにコンテキストを組み立て、各ツールの結果が次の呼び出しへの入力になります。受け入れたものはすべて累積していきます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="比較：プロンプトエンジニアリングは単一の呼び出し（指示、モデル、回答）を調整します。コンテキストエンジニアリングはエージェントループの各ステップでコンテキストを再構築し、指示は固定されたまま、ツール、知識、メモリは各ステップで再選択され、各ツールの結果は次のステップの状態に追加されます" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>比較：プロンプトエンジニアリングは単一の呼び出し（指示、モデル、回答）を調整します。コンテキストエンジニアリングはエージェントループの各ステップでコンテキストを再構築し、指示は固定されたまま、ツール、知識、メモリは各ステップで再選択され、各ツールの結果は次のステップの状態に追加されます。</span>
  </span>

<em>図1：単一のプロンプトと各ステップで再構築されるコンテキストの比較。概念図。</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">コンテキストエンジニアリングとプロンプトエンジニアリングの違いとは？<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>プロンプトエンジニアリングは指示テキストを最適化します。コンテキストエンジニアリングは入力全体とそれを生成するシステムを最適化します。コンテキストエンジニアリングされたシステム内でも良いプロンプトは作成しますが、プロンプトが保持できない情報を運ぶことを期待しなくなるだけです。</p><table>
<thead>
<tr><th></th><th>プロンプトエンジニアリング</th><th>コンテキストエンジニアリング</th></tr>
</thead>
<tbody>
<tr><td>核心となる問い</td><td>どう表現すればよいのか？</td><td>このステップでモデルに何を見せるべきか？</td></tr>
<tr><td>作業単位</td><td>単一のプロンプトまたはテンプレート</td><td>マルチステップ実行における各モデル呼び出し</td></tr>
<tr><td>主な入力</td><td>指示、例、出力形式</td><td>指示＋ツール＋取得データ＋メモリ＋履歴＋メモ</td></tr>
<tr><td>典型的な失敗</td><td>あいまいまたは仕様不足の指示</td><td>事実の欠落、無関係なトークン、古いまたは矛盾した状態</td></tr>
<tr><td>使用するツール</td><td>プロンプトテンプレート、フューショット例、評価</td><td>検索、ベクトル検索、要約器、メモリストア、サブエージェント、トークンカウンター、トレース</td></tr>
<tr><td>デバッグ方法</td><td>プロンプトを書き直して再実行する</td><td>トレース内で組み立てられたコンテキストを検査し、それを構築したパイプラインを修正する</td></tr>
</tbody>
</table>
<p>経験則として、単一のプロンプトに貼り付けられる情報でタスクを解決できるのであれば、プロンプトエンジニアリングで十分です。エージェントが外部知識、ターン間の継続性、または快適に収まる数を超えるツールを必要とすると、ボトルネックはコンテキストへと移ります。</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">エージェントのコンテキストウィンドウには何が含まれるのか？<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>エージェントのコンテキストウィンドウは、回答用に確保されたスペースに加えて、6つの部分で構成されます。一部は静的でほとんど変化しませんが、残りは各ステップごとにコードによって組み立てられます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>エージェントのコンテキストウィンドウの図：プロンプトファイル、ツールレジストリ、ナレッジインデックス、メモリストア、セッションログ、メモストアが、ウィンドウ内の6つの積み重ねられたブロック（指示、ツール定義、取得した知識、メモリ、会話状態、スクラッチパッド）に供給され、下部に出力スペースが確保されています。</span>
  </span>

<em>図2. エージェントコンテキストの6つの部分と、それぞれの提供元。ティール色の部分は通常、ベクトルインデックスによって提供されます。</em></p>
<ol>
<li><strong>指示。</strong>システムプロンプト、役割、ルール、出力形式、および <code translate="no">AGENTS.md</code> や <code translate="no">CLAUDE.md</code> などのプロジェクトファイル。セッション中は安定しているため、最初に配置しましょう。プロンプトキャッシュをサポートするプロバイダーは、変更されていないプレフィックスを再利用します。</li>
<li><strong>ツール定義。</strong>呼び出し可能な各ツールの名前、説明、JSONスキーマ。これらは過小評価されがちです。いくつかのMCPサーバーを接続するだけで、毎回の呼び出しで数十のスキーマを送ることになります。</li>
<li><strong>取得した知識。</strong>このステップのために取得したドキュメント、チケット、コードチャンク、データベース行。</li>
<li><strong>メモリ。</strong>セッションを超えて存続する事実と好み：先週ユーザーが決定したこと、すでに失敗したアプローチなど。ストレージ側については、<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropicの「Dreaming」エッセイ後のエージェントメモリ</a>で解説しています。</li>
<li><strong>会話状態。</strong>ユーザーターン、エージェント自身のメッセージ、ツール呼び出し、ツール結果。毎ターン増えていく部分です。</li>
<li><strong>スクラッチパッド。</strong>エージェントの計画、TODOリスト、作業メモ。履歴全体に散らばるのではなく、書き換え可能な単一の記録として保持するのが理想的です。</li>
</ol>
<p>残りのスペースは、推論トークンを含むモデルの出力用です。ウィンドウを100%埋めるつもりで計画してはいけません。</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">なぜ長いコンテキストは失敗するのか？<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>長いコンテキストが失敗するのは、モデルがすべてのトークンを均等に使用するわけではなく、一度ウィンドウに入った悪いトークンが後続のステップに影響を与え続けるためです。発生する問題のほとんどは、5つの代表的な失敗モードで説明できます。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="コンテキストの失敗モードを説明する5枚のカード：コンテキストロット（入力が増えると精度が低下）、ポイズニング、注意散漫、混乱、衝突。それぞれに例と修正方法が示されています。" class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>コンテキストの失敗モードを説明する5枚のカード：コンテキストロット（入力が増えると精度が低下）、ポイズニング、注意散漫、混乱、衝突。それぞれに例と修正方法が示されています。</span>
  </span>

<em>図3: コンテキストロットは長さによる一般的な影響であり、他の4つはどの種類の悪いトークンが混入したかを表しています。</em></p>
<p><strong>コンテキストロット。</strong> この用語は、Chromaのテクニカルレポート<a href="https://www.trychroma.com/research/context-rot"><em>コンテキストロット：入力トークンの増加がLLMパフォーマンスに与える影響</em></a>（Hong、Troynikov、Huber、2025年7月14日）に由来します。18のモデルすべてで、入力長が長くなるにつれて性能の信頼性が低下し、単純な検索タスクでも例外ではありませんでした。妨害要素があるとさらに悪化し、LongMemEvalでは、すべてのモデルが約113kトークンの完全なプロンプトよりも、約300トークンに絞ったプロンプトで高いスコアを獲得しました。以前の結果も同じ方向を示しています。モデルは長い入力の先頭と末尾の情報を、中間の情報よりもよく取得できます（Liuら、「中間で迷子」、2023年）。ロットが発生する理由と、それに対する検索戦略について詳しくは、<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AIエージェントのグラウンディングを維持する：コンテキストロットを防ぐコンテキストエンジニアリング戦略</a>を参照してください。</p>
<p>他の4つの名前は、Drew Breunigの投稿<a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>長いコンテキストはどのように失敗するのか</em></a>（2025年6月22日）に由来します。この投稿は、DeepMindのGemini 2.5レポートがポイズニングを指摘したことを挙げています：</p><ul>
<li><strong>コンテキストポイズニング。</strong>幻覚や誤った事実がコンテキストに入り込み、繰り返し参照されます。Gemini 2.5 の Pokemon エージェントは、ゲーム状態に関する誤情報がメモに入り込んだ後、不可能な目標を追い続けました。</li>
<li><strong>コンテキストの注意散漫。</strong>履歴が長くなりすぎると、モデルは学習内容ではなく履歴に依存して、過去の行動を繰り返してしまいます。Breunig 氏は、約10万トークンを超えたGeminiエージェント（逸話的な報告）と、Llama 3.1 405b の正答率が約32kトークン付近で低下し始めたDatabricksの研究を挙げています。</li>
<li><strong>コンテキストの混乱。</strong>余分なコンテンツ、多くの場合ツールが多すぎると、回答の品質が低下します。彼が引用するある研究では、量子化されたLlama 3.1 8b は、利用可能なツールが46個のタスクで失敗し、19個では成功しました。</li>
<li><strong>コンテキストの衝突。</strong>コンテキストの一部が互いに矛盾している状態で、典型的には初期の誤った試みと後からの正しい情報が隣り合わせになっています。Microsoft と Salesforce の研究者がベンチマークのプロンプトを複数のターンに分割したところ、パフォーマンスは平均39%低下しました(<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>)。</li>
</ul>
<p>これらをデバッグ用の語彙として扱いましょう。トレースを開き、失敗したステップの正確なコンテキストを読み、今見ているのがその5つのうちのどれかを特定してください。</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">有効なコンテキストエンジニアリング手法<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ほぼすべてのテクニックは、次の4つのいずれかを行います。コンテキストをウィンドウ外に書き出す、それを選択して呼び戻す、圧縮する、または別のウィンドウに隔離する。このグループ分けはLangChainの<a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>エージェントのためのコンテキストエンジニアリング</em></a>（2025年7月2日）に由来しています。Anthropicのガイドでは、同じセットをcompaction（圧縮）、note-taking（メモ取り）、sub-agents（サブエージェント）、just-in-time retrieval（ジャストインタイム検索）として説明しています。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>4列の技術マップ: write(構造化ノート、メモリ書き込み、オフロードされたツール出力、ルールファイル)、select(ジャストインタイムローディング、知識・ツール・メモリ・コードの検索)、compress(コンパクション、ツール結果のクリア、トリミング、出力フィルター)、isolate(サブエージェント、サンドボックス、状態フィールド、テナント単位のスコーピング)。各技術が対処する障害モードも示しています。</span>
  </span>

<em>図4: コンテキストウィンドウに対する作用ごとにグループ化された技術。ティール色の項目はベクターデータベースのワークロードです。</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">検索とジャストインタイムローディング(select)</h3><p>ファイルパス、ID、検索クエリなどの軽量な参照をコンテキストに保持し、エージェントが必要になったときにのみコンテンツをロードします。コーディングエージェントはこれを<code translate="no">grep</code>とファイル読み取りで実現します。正確な名前ではアドレス指定できないもの(検索語を使わずに「レート制限」について論じている設計ドキュメント、3週間前のメモリ、200個の中から選ぶべき正しいツール)には、セマンティック検索が必要です。クエリをエンベディングし、インデックスを検索して、上位の結果をいくつかコンテキストに取り込みます。密ベクトルと<a href="https://milvus.io/docs/full-text-search.md">BM25フルテキスト検索</a>を組み合わせたハイブリッド検索は、言い換え表現と正確な識別子の両方を捉えます。</p>
<p>検索はまた、混乱に対する主な修正策でもあります。数は少なくても関連性の高いチャンクは、数が多いだけのチャンクより優れています。</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">コンパクションと要約(compress)</h3><p>履歴がしきい値に近づいたら、それを要約し、その要約から続行します。Anthropicは、最も軽量な形式、つまりエージェントがすでに処理した古いツール結果をクリアすることから始めることを推奨しています。コンパクションは非可逆であり、悪い要約は後続のすべてのステップを台無しにする可能性があります。そのため、最近のターンは逐語的に保持し、決定事項と未解決の質問を明示的に保持し、他の何かと同じように、トレースに対して要約プロンプトをテストしてください。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="コンパクション前後: 75%トリガー時点では、ウィンドウには指示、知識、過去の長いターンの逐語、および使用済みのツール結果が保持されています。消費済みツール結果のクリアと過去ターンの要約後には、決定事項と未解決の質問の短い要約、クリア済み結果への参照、最近のターンの逐語、そして空きスペースが保持されます。" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>コンパクション前後: 75%トリガー時点では、ウィンドウには指示、知識、過去の長いターンの逐語、および使用済みのツール結果が保持されています。消費済みツール結果のクリアと過去ターンの要約後には、決定事項と未解決の質問の短い要約、クリア済み結果への参照、最近のターンの逐語、そして空きスペースが保持されます。</span>
  </span>

<em>図5. コンパクション。最も軽いステップから順に。高さは例示です。</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">サブエージェントと分離(isolate)</h3><p>サブエージェントに専用のクリーンなウィンドウを与えて特定のタスクを任せ、凝縮された結果だけを返させます。Anthropicの報告によると、数万トークンを探索するサブエージェントは、通常リードエージェントに1,000〜2,000トークンを返します。分離は衝突に対する最も強力な対策です。失敗した試行はサブエージェントのウィンドウ内に留まり、メインのウィンドウに到達することはありません。コストは、総トークン数が増えることと、引き継ぎの際に詳細が失われるリスクです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="リードエージェントが3つのサブエージェントに特定のタスクを送ります(コードベースの検索、設計ドキュメントの閲覧、障害の再現)。各サブエージェントは自身のウィンドウで数万トークンを探索し、1,000〜2,000トークンの結果を返すため、行き詰まりがリードのウィンドウに届くことはありません。" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>リードエージェントが3つのサブエージェントに特定のタスクを送ります(コードベースの検索、設計ドキュメントの閲覧、障害の再現)。各サブエージェントは自身のウィンドウで数万トークンを探索し、1,000〜2,000トークンの結果を返すため、行き詰まりがリードのウィンドウに届くことはありません。</span>
  </span>

<em>図6. サブエージェントによる分離。</em></p><h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">検索によるツール選択（select）</h3><p>毎回すべてのツールスキーマを送信する代わりに、ツールの説明をインデックス化し、現在のリクエストに一致するいくつかを取得します。RAG-MCP論文では、完全なツールリストをプロンプトに含めた場合のベースライン13.62%に対して、ツール選択精度が43.13%と報告され、プロンプトトークンを半分以上削減しました(<a href="https://arxiv.org/abs/2505.03275">Gan and Sun, May 2025</a>)。セマンティックマッチを権限、テナント、リスクレベルといったハードフィルターと組み合わせます。以下の設計はその方法を示しています。</p>
<h3 id="Structured-notes-write" class="common-anchor-header">構造化メモ(書き込み)</h3><p>エージェントが計画や作業メモをウィンドウの外に保持し、必要に応じて再読できるようにします。メモは圧縮を乗り越え、スクラッチパッドは無限に増え続けるトランスクリプトではなく、エージェントが書き換える小さな記録になります。セッションをまたいで永続化する必要があるメモには、来歴(誰が、いつ、どのソースから)を付けて永続的な事実をストアに書き込むことで、誤ったメモを発見して削除できます。私たちの<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">エージェントメモリに関する記事</a>では、このためのMilvusデザインとして、追記専用のイベントログとオフラインで再構築されたキュレーション済みWikiを示しています。</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">障害とテクニックの対応付け</h3><table>
<thead>
<tr><th>トレース内の症状</th><th>推定される障害モード</th><th>最初に試すこと</th></tr>
</thead>
<tbody>
<tr><td>間違ったツールが選択された、または類似した名前からツールが幻覚された</td><td>混乱</td><td>上位k件のツールを取得し、ツールの説明を厳密にする</td></tr>
<tr><td>エージェントがすでに試したアクションを繰り返す</td><td>注意散漫</td><td>消費済みツール結果をクリアし、より早く圧縮する</td></tr>
<tr><td>エージェントが自身の以前の誤りから来た「事実」を引用する</td><td>汚染</td><td>メモやメモリを書き込む前に検証し、クリーンなサマリーから再開する</td></tr>
<tr><td>最終回答が初期の誤った推測と後の証拠を混在させている</td><td>衝突</td><td>失敗した試行を刈り込み、探索をサブエージェントに委ねる</td></tr>
<tr><td>セッションが長くなるにつれて品質が低下し、単一の悪い項目がない</td><td>劣化</td><td>圧縮のしきい値を下げ、より少なく、より良いチャンクを取得する</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">コンテキストウィンドウ全体でのトークン予算の立て方<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>各コンポーネントに明示的なトークン予算を与え、呼び出しのたびにそれに照らして測定し、出力とスパイクのためにヘッドルームを確保します。予算がないと、成長を続ける部分(ツール結果と履歴)が、重要な部分(指示と取得されたエビデンス)を静かに締め出してしまいます。</p>
<p>以下は128Kトークンウィンドウでの具体例です。割り当ては、ご自身のトレースから調整するための出発点であり、測定された最適値ではありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>128Kトークンウィンドウのスケール通りの積み上げバー: 指示2K、ツール定義4K、取得済みナレッジ24K、メモリ3K、会話状態16K、スクラッチパッド3K、現在のツール結果20K、出力リザーブ16K、ヘッドルーム40K、96Kで圧縮トリガー。</span>
  </span>

<em>図7: スケールで描いたトークン予算の例。圧縮はウィンドウの75%でトリガーされます。</em></p><table>
<thead>
<tr><th>コンポーネント</th><th style="text-align:right">予算（トークン）</th><th style="text-align:right">割合</th><th>予算内に収める方法</th></tr>
</thead>
<tbody>
<tr><td>指示</td><td style="text-align:right">2,000</td><td style="text-align:right">1.6%</td><td>短いシステムプロンプト。詳細はオンデマンドで読み込まれるファイルに</td></tr>
<tr><td>ツール定義</td><td style="text-align:right">4,000</td><td style="text-align:right">3.1%</td><td>接続されているすべてのツールではなく、取得した上位k件のツール</td></tr>
<tr><td>取得済み知識</td><td style="text-align:right">24,000</td><td style="text-align:right">18.8%</td><td>ハイブリッド検索、再ランク付けされた8〜12個のチャンク</td></tr>
<tr><td>メモリ</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>ユーザーと最近の情報でフィルタリングし、重複排除</td></tr>
<tr><td>会話状態</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td>ロールアップサマリーと直近数ターンの逐語的記録</td></tr>
<tr><td>スクラッチパッド/プラン</td><td style="text-align:right">3,000</td><td style="text-align:right">2.3%</td><td>エージェントが書き換えるノートレコードは1つだけ</td></tr>
<tr><td>現在のツール結果</td><td style="text-align:right">20,000</td><td style="text-align:right">15.6%</td><td>大きな出力は切り詰める。使用後はクリア</td></tr>
<tr><td>出力予備</td><td style="text-align:right">16,000</td><td style="text-align:right">12.5%</td><td><code translate="no">max_tokens</code>（推論を含む）</td></tr>
<tr><td>余裕</td><td style="text-align:right">40,000</td><td style="text-align:right">31.3%</td><td>スパイクを吸収。制限前に圧縮が作動</td></tr>
<tr><td><strong>合計</strong></td><td style="text-align:right"><strong>128,000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>プロバイダーのトークンカウンターでカウントし、推定ではなく、各トレースでコンポーネントごとの数値を記録してください。しきい値は「コンテキストを小さく保つ」ではなく、「75%で圧縮」「取得チャンクは最大12件」のような実行可能なルールとして記述してください。余裕は意図的です。コンテキストの劣化を考えると、末尾30%が空であるほうが、埋まったときに何が起こるかをデバッグするよりも安価です。測定済みのコンポーネントごとの数値はまだ公開していません。自分で記録し、それに基づいて割り当てを調整してください。</p><h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">ベクトル検索はコンテキストエンジニアリングのどこに位置づけられるのか？<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>ベクトル検索は、正確なキーでは検索できないもののための「選択」ステップです。エージェントシステムでは、これは4つの場所に登場します。そのすべてが、上記の予算のうち動的でステップごとの部分を担います。</p>
<table>
<thead>
<tr><th>用途</th><th>インデックス対象</th><th>通常必要なフィルター</th><th>備考</th></tr>
</thead>
<tbody>
<tr><td>ツール検索</td><td>ツール名 + 説明</td><td>権限、リスクレベル、テナント</td><td>数十個のツールを超えると最も効果的</td></tr>
<tr><td>ナレッジ検索</td><td>ドキュメント、チケット、Wikiのチャンク</td><td>製品、バージョン、アクセスレベル</td><td>dense + BM25のハイブリッドは、正確な識別子の検索に役立ちます</td></tr>
<tr><td>メモリ検索</td><td>事実、決定、エピソードの要約</td><td>ユーザーID、時間範囲</td><td><a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">エージェントメモリの記事</a>を参照してください</td></tr>
<tr><td>コード検索</td><td>関数とファイルのチャンク</td><td>リポジトリ、ブランチ、パス</td><td><code translate="no">grep</code>を補完するものであり、置き換えるものではありません</td></tr>
</tbody>
</table>
<p>ここでは、生の速度よりも重要な2つの特性があります。第一に、フィルター検索です。エージェント向けの検索は、ほぼ常にスコープ（このユーザー、このテナント、読み取り専用ツールなど）を伴います。<a href="https://milvus.io/docs/filtered-search.md">Milvusのフィルター検索</a>は、ベクトルクエリの一部としてスカラーフィルターを適用します。大規模なユーザーごとのメモリの場合、<a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a>と<a href="https://milvus.io/docs/multi_tenancy.md">マルチテナンシー戦略</a>により、各テナントのデータを分離できます。第二に、ハイブリッド検索です。Milvusは、dense検索とスパース（BM25）検索を1つのリクエストで実行し、RRFなどのリランカーでそれらを融合できます。これについては、<a href="https://milvus.io/docs/multi-vector-search.md">マルチベクトルハイブリッド検索</a>で説明されています。</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Milvus で select ステップを構築する方法<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>セレクトステップは、すべてのモデル呼び出しの前に実行される小さなサービスです。どのツール、ドキュメント、メモリをウィンドウに取り込むかを決定し、上記のトークン予算を強制します。以下は、Milvusを唯一のストアとして構築する方法の一例です。これは参考設計であり、ベンチマークされたシステムではありません。</p>
<h3 id="Architecture" class="common-anchor-header">アーキテクチャ</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>コンテキストアセンブラのアーキテクチャ:エージェントの各ステップで、ユーザーメッセージと現在のプランステップからクエリが構築されます。アセンブラは、ポリシーフィルタ付きのtool_registryコレクションからツールを取得し、ハイブリッド検索とキーワードマッチによるknowledge_chunksコレクションから知識を取得し、memory_wikiとmemory_eventsコレクションからメモリを取得します。バジェットステップでは、各コンポーネントをトークン制限内に収め、安定した部分を先に並べ、組み立てたコンテキストをモデルに送信するとともに、コンポーネントごとのトークン数をログに記録します。</span>
  </span>

<em>図8:Milvus上のコンテキストアセンブラ(概念図)。</em></p>
<p>アセンブラは各ステップで次の処理を行います:</p>
<ol>
<li><strong>クエリを構築</strong>:ユーザーの最新メッセージとエージェントの現在のプランステップから作成します(履歴全体からではありません)。</li>
<li><strong>ツールを選択</strong>:<code translate="no">tool_registry</code>から取得し、ポリシーでフィルタリングします。</li>
<li><strong>知識を選択</strong>:<code translate="no">knowledge_chunks</code>から、意味と正確な識別子の両方で取得します。</li>
<li><strong>メモリを選択</strong>:<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Anthropicの「Dreaming」エッセイ後のエージェントメモリ</a>で説明されている2つのメモリコレクションから取得します。wikiを検索して方向性を把握し、イベントログをgrepして詳細を確認します。</li>
<li><strong>バジェットを適用</strong>:各コンポーネントを制限内に切り詰め、安定した部分を先に配置してプレフィックスキャッシュが機能するようにし、コンポーネントごとのトークン数をトレースとともにログに記録します。</li>
</ol>
<h3 id="Schema" class="common-anchor-header">スキーマ</h3><p><code translate="no">tool_registry</code>:呼び出し可能なツールごとに1行:</p>
<table>
<thead>
<tr><th>フィールド</th><th>型</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR、主キー</td><td>サーバーとツール名を組み合わせたもの。サーバーを再登録すると、重複ではなくアップサートになります。</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>ツールが属するMCPサーバーまたは関数グループ</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR、アナライザとマッチングが有効</td><td>名前と説明。BM25およびキーワードマッチへの入力</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td><code translate="no">description</code>の埋め込み</td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Milvusの<a href="https://milvus.io/docs/full-text-search.md">BM25関数</a>によって生成</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code>または<code translate="no">write</code>。主要なポリシーフィルタ</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>VARCHARのARRAY</td><td>ツールを参照できるエージェントロールまたはテナント</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>削除せずにツールを無効化する</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>プロンプト内で完全な定義が消費するトークン。登録時に一度だけカウント</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>モデルに渡される完全なツール定義</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>:ドキュメント、チケット、コードのチャンクごとに1行:</p><table>
<thead>
<tr><th>フィールド</th><th>タイプ</th><th>目的</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR、主キー</td><td>ドキュメントIDとチャンク位置</td></tr>
<tr><td><code translate="no">doc_id</code>、<code translate="no">source</code></td><td>VARCHAR</td><td>チャンクの出所。引用と再取り込みに使用</td></tr>
<tr><td><code translate="no">product</code>、<code translate="no">version</code></td><td>VARCHAR</td><td>スコープフィルター。古いバージョンも検索可能だが、デフォルトの結果には含まれない</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>閲覧可能なユーザー。すべてのクエリでフィルタリングされる</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR、アナライザーとマッチが有効</td><td>チャンク本体。BM25とキーワード一致への入力</td></tr>
<tr><td><code translate="no">dense</code>、<code translate="no">sparse</code></td><td>ベクター</td><td>ハイブリッド検索用のEmbeddingとBM25</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>VARCHARのARRAY</td><td>取り込み時に抽出されたエラーコード、チケット番号、シンボル名。正確なルックアップ用</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>チャンクが消費するトークン数。取り込み時にカウント</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>鮮度。タイブレークと古いコンテンツのチェック用</td></tr>
</tbody>
</table>
<p>2つのフィールドがほとんどの作業を行います。<strong><code translate="no">token_count</code>と<code translate="no">token_cost</code></strong>により、アセンブラは毎回候補をトークン化する代わりに、保存された数値を合計して予算を満たすことができます。<strong>ポリシーフィールド</strong>（<code translate="no">risk</code>、<code translate="no">allowed_roles</code>、<code translate="no">access_level</code>）は、権限を<a href="https://milvus.io/docs/filtered-search.md">フィルタード検索</a>に変換します：<code translate="no">risk == "read"</code> でフィルタリングする診断ステップは、説明がどれほど似ていても、書き込みツールを見ることはありません。多くのテナントにとって、テナントフィールドの<a href="https://milvus.io/docs/use-partition-key.md">パーティションキー</a>と<a href="https://milvus.io/docs/multi_tenancy.md">マルチテナンシー戦略</a>により、各テナントのデータは分離されます。</p>
<h3 id="Write-path" class="common-anchor-header">書き込みパス</h3><ul>
<li><strong>ツール</strong>は、MCPサーバーが接続または変更されたときに書き込まれます。アセンブラが名前と説明を埋め込み、完全な定義のトークン数をカウントし、<code translate="no">tool_id</code>でアップサートします。登録はまれにしか発生しないため、低コストです。</li>
<li><strong>ナレッジ</strong>は、パイプライン（チャンク化、エンベディング、トークン数のカウント、挿入）によって取り込まれます。大規模な初回ロードは、一括インポートとして行うと高速です（<a href="https://milvus.io/docs/integrate_with_spark.md">Sparkコネクタ</a>がParquetを書き出してインポートします）。その後の更新は、<code translate="no">chunk_id</code>による挿入またはアップサートです。</li>
<li><strong>メモリ</strong>は、エージェントが作業中に追記専用のイベントログへ書き込まれ、オフラインでキュレーションされます。この設計については、<a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">メモリに関する記事</a>で説明しています。</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">読み取りパス：各ステップで何が起こるか</h3><ol>
<li><strong>ツール。</strong> <code translate="no">tool_registry</code> に対して<a href="https://milvus.io/docs/multi-vector-search.md">ハイブリッド検索</a>（dense + BM25、RRFで融合）を実行し、<code translate="no">enabled</code>、<code translate="no">risk</code>、ロールでフィルタリングします。結果を順に走査し、<code translate="no">token_cost</code> の合計がツール予算（上記の例では4,000トークン）を下回る間、ツールを追加します。常に小さな <code translate="no">search_tools</code> メタツールを1つ含め、トップの結果が外れた場合にエージェントが追加のツールを要求できるようにします。</li>
<li><strong>ナレッジ。</strong> <code translate="no">knowledge_chunks</code> に対してハイブリッド検索を実行し、製品、バージョン、アクセスレベルでフィルタリングします。リクエストに正確な識別子（エラーコード、関数名、チケット番号）が含まれる場合は、リテラル検索も実行し、その識別子を含むチャンクが、より高いスコアの言い換えによって失われないようにします。単純な<a href="https://milvus.io/docs/keyword-match.md">キーワードマッチ</a>だけでは不十分です。アナライザーが <code translate="no">PAY-1042</code> を <code translate="no">pay</code> と <code translate="no">1042</code> に分割し、どちらかのトークンにマッチする可能性があるためです。取り込み時に識別子を <code translate="no">identifiers</code> <a href="https://milvus.io/docs/array_data_type.md">配列フィールド</a>に抽出してフィルタリングするか、<a href="https://milvus.io/docs/phrase-match.md">フレーズマッチ</a>またはNGRAMインデックス付きテキストに対する <code translate="no">LIKE</code> パターンを使用します。再ランク付けしてから、<code translate="no">token_count</code> の合計がナレッジ予算を下回る間、チャンクを追加します。</li>
<li><strong>メモリ。</strong> 関連トピックについてメモリwikiを検索し、そのページが引用しているイベント内のイベントログをgrepします（メモリ予算内で）。</li>
<li><strong>組み立て。</strong> 命令とツール定義を最初に置きます（最も変更が少ないため）。次にナレッジ、メモリ、会話状態、スクラッチパッドの順に置きます。各コンポーネントのトークン数をトレースとともに記録します。</li>
<li><strong>必要に応じて圧縮。</strong> 合計が圧縮トリガー（例ではウィンドウの75%）を超えた場合、まず消費済みのツール結果をクリアし、次に古いターンを要約します。</li>
</ol><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>4,000トークンのツール予算を埋める実例: ハイブリッド検索が読み取り専用ツールをランク付けし、書き込みツールはフィルターで除外され、アセンブラが保存済みトークンコストをランク順に追加して4,000を超える手前で停止し、合計3,850トークンの6つのツールにsearch_toolsメタツールを加えて送信する</span>
  </span>

<em>図9. 保存されたトークンコストからツール予算を埋める。説明用の数値です。</em></p>
<p>同じパターンはコード検索にも適用されます。関数とファイルチャンクをリポジトリ、ブランチ、パスをフィルターとしてインデックスし、シンボル名にはキーワードマッチを使用します。構造化コードでは、シンボルインデックスとプレーンな<code translate="no">grep</code>が依然として最も安価な最初の手段です。セマンティック検索は、大規模または不慣れなリポジトリでその価値を発揮します。Claude Codeのコンテキスト管理用オープンソースツールのまとめでは、両方のアプローチを比較しています。</p>
<p><strong>そもそもなぜツールを取得するのか？</strong> 十数個のツールなら、すべて送信できます。このパターンが効果を発揮するのは、接続されたMCPサーバーによってツールが数十個から数百個に増えたときです。上記の混乱した結果はそこから来ています。私たちはまだ独自のツール選択ベンチマークを実行していないため、上記のRAG-MCPの数値は、その効果の大きさに関する最良の公開リファレンスです。</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">本番環境におけるコンテキストエンジニアリングのチェックリスト<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>すべてのモデル呼び出しについて、コンポーネントごとのトークン数を記録し、組み立てられたコンテキストをログに残す。</li>
<li>各コンポーネントに予算を割り当て、ウィンドウサイズを大幅に下回るよう圧縮する。</li>
<li>プレフィックスキャッシュが機能するように、安定したコンテンツを先頭に置く。</li>
<li>ツール、ドキュメント、メモリをステップごとにスコープフィルター付きで取得する。</li>
<li>消費済みのツール結果をクリアし、大きな出力はウィンドウの外に移動して参照を残す。</li>
<li>メモやメモリに書き込む前に検証し、来歴を保持する。</li>
<li>ノイズの多い探索はサブエージェントに委ねる。</li>
<li>プロンプトを変更する前に、失敗を分類する（腐敗、毒物注入、注意散漫、混乱、衝突）。</li>
</ol>
<p>セッションをまたいで実行されるエージェントには、永続的なメモリも必要です。これは、コンテキストの問題であると同時にストレージの問題でもあります。<strong><a href="https://cloud.zilliz.com/signup">Zilliz Cloud（無料ティア）で選択ステップとエージェントメモリを構築する</a></strong>か、<a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a>をDockerでローカルに実行してください。</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">簡単に言うと、コンテキストエンジニアリングとは何ですか？<button data-href="#What-is-context-engineering-in-simple-terms" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>コンテキストエンジニアリングとは、AIモデルが呼び出されるたびに何を見るかを選択することです。エージェントの場合、それはコンテキストウィンドウに入る指示、ツール定義、取得ドキュメント、メモリ、会話履歴、メモを選び、それ以外のすべてを除外することを意味します。目標は、モデルが次のステップを成功させるために十分な情報を提供しながら、無関係または矛盾するトークンに埋もれさせないことです。</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">コンテキストエンジニアリングはプロンプトエンジニアリングに取って代わるものですか？<button data-href="#Is-context-engineering-replacing-prompt-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>いいえ。プロンプトエンジニアリングはコンテキストエンジニアリングの一部です。明確で構造化された指示は依然として必要ですが、エージェントシステムでは指示がトークンの大部分を占めることは通常ありません。コンテキストの大部分はツール定義、取得データ、履歴です。そのため、品質の問題のほとんどは、何が選択され保持されるか、つまりコンテキストエンジニアリングの部分から発生します。</p>
<h3 id="What-is-context-rot" class="common-anchor-header">コンテキスト腐敗とは何ですか？<button data-href="#What-is-context-rot" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>コンテキスト腐敗とは、時間の経過や新しい情報の追加によって、コンテキスト内の情報が無関係になったり、互いに矛盾したり、誤解を招くようになったりする現象です。エージェントが作業を進めるにつれて、以前は正しかった詳細が古くなったり、後の情報と衝突したりして、モデルの判断を誤らせる可能性があります。</p><p>コンテキストロット（Context rot）は、入力長が長くなるにつれてLLMの精度が低下する現象で、タスクが単純なままでも発生します。Chromaは2025年7月の技術レポートでこの用語を作り出し、18のモデルをテストしたところ、入力が長くなったり、気を散らすコンテンツが含まれると、パフォーマンスの信頼性が低下することがわかりました。実用的な教訓は、大きなコンテキストウィンドウに頼るのではなく、より少なく、より関連性の高いトークンを送信することです。詳細は<a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">AIエージェントのグラウンディングを維持する</a>で説明しています。</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">エージェントのコンテキストはどのくらいの大きさにすべきですか？</h3><p>サイズはモデルの最大値ではなく、予算で決めます。実用的な出発点は、コンポーネントごと（指示、ツール、取得した知識、メモリ、履歴、メモ、出力）に明示的なトークン制限を割り当て、ウィンドウの70〜80％あたりでコンパクションをトリガーし、残りをヘッドルームとして残すことです。そのうえで、トレース内の実際のコンポーネントごとのトークン数を測定し、そこから調整します。</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">ベクターデータベースはコンテキストエンジニアリングにどのように役立ちますか？</h3><p>ベクターデータベースは、正確なキーで検索できないコンテンツの「選択」ステップを処理します。現在のステップに必要な少数の関連ツール、ドキュメントのチャンク、コードスニペット、またはメモリを、ユーザー、テナント、権限でフィルタリングして取得し、それらのみがモデルに届くようにします。これにより、コンテキストの動的な部分が小さく保たれ、コンテキストの混乱とコンテキストロットに対処できます。</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">長いタスクではサブエージェントとコンパクションのどちらを使うべきですか？</h3><p>1つのエージェントの履歴が長くなるが作業が単一のスレッドである場合は、コンパクションを使用します。多少の詳細を犠牲にして継続性を維持します。タスクに分離可能な部分がある場合（コードベースの検索や多くのドキュメントの読み取りなど）は、サブエージェントを使用します。各サブエージェントはクリーンなウィンドウで探索し、短い結果のみを返すためです。多くの本番環境のエージェントは両方を使用します。</p>
