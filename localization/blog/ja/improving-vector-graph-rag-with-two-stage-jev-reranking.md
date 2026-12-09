---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: 二段階JevリランキングによるベクターグラフRAGの改善
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  Vector Graph RAG は、Milvus におけるマルチホップ検索と2段階の Jev
  リランキングを組み合わせて、証拠の再現率と観察された品質とレイテンシーのトレードオフを改善します。
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>「<a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">エージェント検索におけるJev vs. LLM</a>」では、検索エージェントが停止すべきタイミングの決定やメモリの再ランク付けといったタスクで、構造化された決定を返すモデルであるJevをテストしました。こうした判断は検索ワークフローで頻繁に発生し、アプリケーションは多くの場合、スコアまたははい/いいえの回答だけを必要とします。</p>
<p>今回は、Milvusを使用したマルチホップ検索のためのオープンソースプロジェクトである<a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>で、その作業を続けました。エンティティ、リレーションシップ、ソースパッセージはIDでリンクされ、Milvusに保存されます。ベクトル検索が開始点を見つけ、IDルックアップが接続されたグラフを展開するため、別途グラフデータベースは必要ありません。</p>
<p>元の設計は、単一のLLMリレーションシップ選択パスで強力なマルチホップ再現率をすでに達成していました。私たちは、その検索品質を維持しながら再ランク付けの時間を短縮したいと考えました。最初のJev統合では、Milvusの検索とグラフ展開をそのまま維持し、最新版はそれらのリレーションシップが返すソースパッセージも評価します。</p>
<p>現在、2段階のJevパイプラインをプロジェクトに統合しました。Jevは最初にリレーションシップを選択し、次に直接ベクトル検索の候補と一緒に、そのソースパッセージをランク付けします。MuSiQueと2Wikiでは、更新されたパイプラインによりJev 1.13の平均Recall@5が6.03パーセントポイント向上しました。2段階のJev 1.14は86.61%に達し、比較した構成の中で最高となりました。</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">2段階Jev再ランク付けで変わること<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>更新されたパイプラインは、同じエンティティ検索、リレーションシップ検索、グラフ展開を維持します。次にJevが2セットの判断を行います。</p>
<p><strong>ステージ1はリレーションシップを選択します。</strong>Jevは、展開されたリレーションシップを質問に対してスコアリングします。それ自体では質問に答えられない中間リレーションシップを含め、証拠につながる接続を保持する必要があります。それらのリレーションシップのソースを取得し、直接ベクトル検索で見つかったパッセージとマージします。重複排除後、両方の検索パスがパッセージ候補プールに寄与します。</p>
<p><strong>ステージ2はパッセージをランク付けします。</strong>Jevは完全な候補パッセージを評価し、質問に答えるのにどの程度役立つかをスコアリングします。そのスコアを使用して、最終的な検索結果を順序付けます。</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">2つのJevステージがVector Graph RAGにどう組み込まれるか<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>マルチホップ検索は、複数のパッセージに分散し、異なる名前で表現されている可能性のある事実を接続する必要があります。質問が答えに結びつけるエンティティを省略している場合、関連するパッセージを見つけるのは困難なことがあります。Vector Graph RAGは、セマンティック検索とエンティティリレーションシップを組み合わせることで、検索がそれらの接続をたどれるようにします。</p>
<p>インデックス作成時には、ソーステキストからエンティティとリレーションシップを抽出します。エンティティ、リレーションシップ、パッセージはMilvusに別々に保存され、IDでリンクされます。エンティティとリレーションシップの埋め込みが初期の類似性検索をサポートし、IDルックアップがグラフの接続をたどってソーステキストを取得します。</p>
<p>これにより、プロジェクトには実用的なアーキテクチャ上の利点がもたらされます。ベクトルデータベースが論理グラフも保持します。マルチホップ証拠検索は、類似性検索と接続データのルックアップの両方にMilvusを使用し、別途グラフデータベースを追加する必要はありません。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAGは論理グラフをMilvusに保存し、ベクトル検索とIDベースの展開を組み合わせて、接続された証拠を取得します。</p>
<p>次のような質問を考えてみましょう。</p>
<p><em>2型糖尿病の第一選択治療で考慮すべき副作用は何ですか？</em></p>
<p>コーパスがあるパッセージではメトホルミンを第一選択治療として特定し、別のパッセージではその副作用を説明しているとします。質問はメトホルミンという名前を決して挙げていません。検索は薬剤を特定し、その接続をたどって副作用の証拠を見つける必要があります。</p>
<p>以下の最初の4つのステップは、元の検索パスを説明しています。Jevの変更点が該当する箇所に示され、その後に追加されたパッセージランク付けステップが続きます。</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 開始エンティティとリレーションシップの取得</h3><p>システムは質問からエンティティを抽出し、一致するエンティティを検索します。並行して、完全な質問を使用して関連するリレーションシップを検索します。両方の検索はベクトル類似性を使用します。この例では、「2型糖尿病」と「副作用」というエンティティが、「糖尿病は血糖値に影響する」などのリレーションシップとともに、展開の開始点になります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>エンティティとリレーションシップの検索は、グラフ展開のための相補的な開始点を確立します。</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 サブグラフを展開</h3><p>IDルックアップは、取得したエンティティとリレーションシップに記録された接続をたどります。糖尿病と副作用のエンティティから、展開はメトホルミンと、その薬剤を病状およびその副作用に結びつけるリレーションシップに到達できます。もう1ホップで開発履歴を取り込むこともできます。名前のない薬剤は、フィルタリングが必要なブランチとともに、検索範囲に入ります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>グラフ展開は、IDルックアップを通じて名前のない薬剤と追加の接続リレーションシップを発見します。</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 質問に答えるのに役立つリレーションシップを選択</h3><p>元のパイプラインは、質問と展開された候補リレーションシップを1回の選択パスでLLMに送信します。治療リレーションシップR1と副作用リレーションシップR2を保持し、薬剤開発履歴や血糖値への影響などのブランチをフィルタリングします。有用な中間接続は、検索を証拠に導くために引き続き利用可能です。メトホルミンを特定するリンクはそのような接続の1つです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>1回のリレーションシップ選択パスで、質問に必要な治療と副作用の接続が保持されます。</p>
<p>2段階構成では、最初のJevステージがこの同じリレーションシップ選択タスクを引き受けます。</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 ソースパッセージを取得</h3><p>システムは選択されたリレーションシップをたどって、そのソースパッセージに戻ります。この例では、R1はP01とP03を指し、R2はP02を指します。これらのIDは元のテキストにつながり、それが回答生成の証拠になります。グラフのリレーションシップは、検索をそれらをサポートするパッセージまでずっと導きます。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>選択されたリレーションシップは、Milvusに保存されたパッセージIDを通じて元のソーステキストに戻ります。</p>
<p>検索パス全体で、エンティティ、リレーションシップ、パッセージにMilvusを使用します。単一のリレーションシップ選択パスを行う前に、複数ホップにわたって証拠を接続するため、反復的なエージェント検索ループなしでリンクされた事実を取得できます。</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 ソースパッセージをJevでマージして再ランク付け</h3><p>また、リレーションシップ選択後に機会を見つけました。R1は治療の概要であるP01と、開発履歴に焦点を当てたパッセージであるP03の両方を取得する可能性があります。両方とも選択されたリレーションシップをサポートしますが、副作用の質問に答えるための価値は異なります。</p>
<p>開発履歴のリレーションシップをフィルタリングしても、P03が必ずしも削除されるとは限りません。P03は保持された治療リレーションシップR1のソースであり続けることができます。パッセージ自体を評価することで、パイプラインは最終的な証拠ランキングを改善する別の手段を得られます。</p>
<p>固定ベンチマークレシピでは、最大64のリレーションシップを保持し、ラウンドロビン順にソースを展開します。それらのパッセージを直接検索の上位10件の結果とインターリーブし、全文で重複排除し、プールを16パッセージに制限します。Jevは完全なパッセージをスコアリングし、同点の場合は既存の順序を維持します。</p>
<p>例では、グラフ検索はP01、P02、P03を返します。直接ベクトル検索はP02を再び見つけ、P04を追加します。重複排除後、次の4つのパッセージが残ります。</p>
<table>
<thead>
<tr><th><strong>パッセージ</strong></th><th><strong>取得経路</strong></th><th><strong>パッセージ内の証拠</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>選択されたリレーションシップ</td><td>第一選択治療を特定</td></tr>
<tr><td>P02</td><td>リレーションシップと直接検索</td><td>副作用を説明</td></tr>
<tr><td>P03</td><td>選択されたリレーションシップ</td><td>開発履歴を論じる</td></tr>
<tr><td>P04</td><td>直接ベクトル検索</td><td>投薬上の注意を提供</td></tr>
</tbody>
</table>
<p>Jevは現在、4つのパッセージを質問に対してスコアリングします。P02は質問に直接対応しているため、高くランク付けされるはずです。P01は質問が言及している薬剤を確立し、P04は関連する注意事項を追加します。P03は治療リレーションシップの正当なソースであり続けても、ランキングで下がる可能性があります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>2番目のステージは、マージされたパッセージをその内容に基づいてランク付けします。ここに示すスコアは例示です。</p>
<p>ここでのJevの役割は再ランク付けです。取り込み時のドキュメントトリプル抽出、クエリエンティティ抽出、最終回答生成には、引き続きLLMを使用します。</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">元のパイプラインから2段階Jevまでの評価<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">元のパイプラインはすでに高い再現率を達成していた</h3><p>プロジェクトの元の3データセット評価では、Vector Graph RAGは比較した手法の中で最高の平均である<strong>平均Recall@5 87.8%</strong>に達しました。過去の比較には、NV-Embed-v2の80.2%、HippoRAG 2の87.1%が含まれていました。</p>
<table>
<thead>
<tr><th><strong>過去の構成</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>平均</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>これらの<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">過去の結果</a>は、元の設計の検索品質を確立しています。この記事の後半の2段階Jevの結果はMuSiQueと2Wikiを対象としており、独自の2データセット平均を持ちます。</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">最初のJev統合は検索アーキテクチャをそのまま維持した</h3><p>マルチホップ検索パスが整ったところで、リレーションシップ選択にかかる時間に注目しました。ベクトル検索とIDルックアップは比較的高速でした。LLMは、選択を返す前に、数百または数千の候補を含む可能性のある展開されたリレーションシップセットを読み取って評価する必要がありました。</p>
<p>最初のJev実験では、検索、グラフ展開、パッセージルックアップを維持しました。リレーションシップの再ランク付けのみを変更し、Jevに質問と候補リレーションシップを送信し、その構造化された判断を使用してランク付けとフィルタリングを行いました。これにより、同じMilvusベースの検索アーキテクチャ内で意思決定モデルをテストできました。</p>
<p>その以前のMuSiQueとHotpotQAの評価では、JevはGPT-4o-miniを上回りましたが、GPT-5-miniには及びませんでした。特にMuSiQueのより難しいマルチホップ質問でその差は大きくなりました。より強力なLLM構成は効果的な検索オプションであり続けました。次のタスクは、グラフベースの証拠発見を維持しながらJev構成を改善することでした。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>以前のMuSiQueとHotpotQAの比較は、最初のJev実験で使用されたVector Graph RAG構成を示しています。</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">2段階の再現率と追加のモデルAPI時間</h3><p>現在の比較は、MuSiQueと2Wikiからそれぞれ1,000問を対象とし、2つのデータセットに等しい重みを与えています。Recall@5は、取得された上位5件の結果に含まれる正解の支持証拠の割合を測定します。これは回答生成とは独立に、証拠検索を測定します。</p>
<p>これは、以前の投稿のMuSiQueとHotpotQAの実験とは別の評価です。表には、Vector Graph RAG構成のプロジェクト実行結果と、NV-Embed-v2およびHippoRAG 2の公開済みベースライン集計が含まれています。</p><table>
<thead>
<tr><th><strong>検索構成</strong></th><th><strong>平均Recall@5</strong></th><th><strong>追加モデルAPI時間</strong></th><th><strong>計測基準</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2によるプレーンベクトル検索</td><td>73.10%</td><td>0 s</td><td>追加呼び出しなし</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 s</td><td>参考</td></tr>
<tr><td>Vector Graph RAG（GPT-6 Luna使用）</td><td>82.70%</td><td>5.35 s</td><td>実測</td></tr>
<tr><td>Vector Graph RAG（DeepSeek V4.1 Flash使用）</td><td>83.34%</td><td>10.97 s</td><td>実測</td></tr>
<tr><td>Vector Graph RAG（Jev 1.13シングルステージ）</td><td>80.04%</td><td>2.28 s</td><td>実測</td></tr>
<tr><td>Vector Graph RAG（Jev 1.13ツーステージ）</td><td>86.07%</td><td>3.13 s</td><td>実測</td></tr>
<tr><td>Vector Graph RAG（Jev 1.14ツーステージ）</td><td>86.61%</td><td>≈4.9 s</td><td>直接APIによる推定</td></tr>
</tbody>
</table>
<p>LLM構成では、推論レベルを中に設定したGPT-6 Lunaと、推論レベルを低に設定したDeepSeek V4.1 Flashを使用しています。Lunaのxhigh設定は遅く、再現率は同程度でした。Flashのhigh設定は一部の質問で出力上限に達しました。</p>
<p>モデルをJev 1.13に固定したまま、リレーションシップのみのスコアリングから更新されたツーステージパイプラインへ移行すると、平均Recall@5は<strong>6.03パーセントポイント</strong>向上し、記録された追加モデル時間は2.28秒から3.13秒に増加しました。この比較には、パッセージのリランキングと、変更されたパッセージ候補プールの両方が含まれており、いずれかの変更の寄与を切り分けるものではありません。</p>
<p>ツーステージのJev 1.13構成は、これらの実行では、追加モデル時間が少なく記録された一方で、Recall@5において2つのLLMリランカーの両方を上回りました。これはこの検索設計にとって有用な結果ですが、後述のタイミング差に左右されます。</p>
<p>Jev 1.14は平均Recall@5を<strong>86.61%</strong>に引き上げました。これはこの比較で最も高い再現率のオプションであり、Jev 1.13は記録されたモデル時間がより短いままです。表示されたタイミングを用いると、両方のツーステージ構成は品質とレイテンシのパレートフロンティア上に位置します。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>ツーステージのJev構成は、観測された再現率/API時間のフロンティアを拡張します。Jev 1.14とHippoRAG 2には推定タイミングが含まれます。</p>
<p>これらのタイミングには、埋め込み、検索、回答生成は含まれていません。ゼロは追加のモデル呼び出しがないことを意味します。Jev 1.14の約4.9秒はキャリブレーションされた直接API推定値であり、HippoRAG 2の時間は参考推定値です。プロバイダーの状況、並行性、テスト日は実行ごとに異なります。このプロットは観測されたトレードオフを示すものであり、管理されたエンドツーエンドのレイテンシベンチマークではありません。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">評価レポート</a>に測定の詳細が記録されています。</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">ツーステージの決定スコアリングによるVector Graph RAGの拡張<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAGは、Milvusにおいて、高い再現率を備え、独立したグラフデータベースを必要としないマルチホップエビデンス検索をすでに提供していました。ツーステージのJevパイプラインはこの基盤の上に構築されています。グラフのリレーションシップが接続を見つけ、パッセージのスコアリングがソースエビデンスのランキングを改善します。Jev 1.13での向上は、既存の検索アーキテクチャ内でこれらの決定を最適化する価値を示しています。</p>
<p>Vector Graph RAGのセットアップを選択する際、私はツーステージのJev構成をLLMリレーションシップリランキングと並べて評価します。今回の比較では、記録された追加モデル時間が短いJev 1.13と、テストした構成の中で最も高い再現率を誇るJev 1.14という2つの有用な選択肢が示されています。</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">ツーステージのJevリランキングでVector Graph RAGを試す<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAGリポジトリ</a>と<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">リランキングガイド</a>で構成を説明しています。<a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">評価レポート</a>には、固定レシピ、タイミング方法論、保存済みスコアのリプレイまたは独自インデックスの評価手順が含まれています。質問や結果は、<a href="https://github.com/zilliztech/vector-graph-rag/issues">プロジェクトのGitHub issues</a>で共有できます。</p>
<p>追加の背景情報については、<a href="https://docs.typesafe.ai/introduction">Jevドキュメント</a>と<a href="https://arxiv.org/abs/2502.14802">HippoRAG 2論文</a>を参照してください。</p>
