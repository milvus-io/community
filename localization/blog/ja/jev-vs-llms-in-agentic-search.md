---
id: jev-vs-llms-in-agentic-search.md
title: Jev 対 LLMs：エージェント型検索における比較
author: Cheney Zhang
date: 2026-10-09T00:00:00.000Z
cover: assets.zilliz.com/Jev_vs_LL_Ms_in_Agentic_Search_51f49f1c28.jpg
tag: Insights
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, agentic search, LLM reranking, agent memory, multi-hop RAG'
meta_title: |
  Jev vs. LLMs in Agentic Search
desc: >-
  意思決定のレイテンシとコストを改善できるのはどこか、専用リランカーと LLM
  が依然として勝るのはどこかを見極めるため、DeepSearcher、MemSearch、Vector Graph RAG で Jev をテストしました。
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> が最近注目を集めていますが、その理由はよくわかります。</p>
<p>ほとんどのLLMはテキストを生成するように設計されています。<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> は、TypeSafe AIの最初のSystem Oneモデルであり、異なるアプローチを取ります。コンテキストと質問を与えると、選択肢、スコア、真偽判定といった決定を直接返します。長い応答を生成する必要がないため、これらの決定ははるかに高速で低コストになります。</p>
<p>最初に思い浮かんだユースケースは、エージェント型検索（agentic search）でした。</p>
<p>検索エージェントは絶えず意思決定を行います。検索を続けるべきか、それとも停止すべきか。取得したメモリのうち、どれを保持する価値があるか。答えを見つけるために、どの関係性をたどるべきか。現在、こうした意思決定の多くは汎用LLMによって処理されています。期待される出力が単なるスコアやはい/いいえであることも多いにもかかわらずです。</p>
<p>Jevがそれらの意思決定を同等に、しかもより高速かつ低コストで実行できるなら、エージェント型検索パイプラインの構築方法を変える可能性があります。</p>
<p>そこで、実際に試してみることにしました。</p>
<p>Jevを、私たちのオープンソースプロジェクトの3つ（DeepSearcher、MemSearch、Vector Graph RAG）に統合し、それぞれの検索ワークフローで既に使用されているモデルと比較しました。</p>
<p>3つの実験は、検索をいつ停止するかの判断から、メモリの再ランク付け、マルチホップ検索における関係性のフィルタリングまで、難易度が徐々に高まるタスクを対象としました。その結果、Jevがどこでうまく機能し、どこでより特化した、または高性能なモデルが依然として理にかなうのかが、より明確になりました。</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLMs in Agentic Search：同じ再現率で、Jevの意思決定は4倍高速<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>2025年、OpenAIのDeep Researchはエージェント型検索に大きな注目を集めました。情報を一度だけ取得してすぐに回答を生成するのではなく、エージェントは反復的に検索し、学んだことを使って次に何をするかを判断します。</p>
<p>私たちはこのアイデアを中心にDeepSearcherを構築し、オープンソース化しました。これにより、エージェントは複雑な質問に答えるためにプライベートデータを反復的に検索できます。このプロセスの中で特に興味深い判断が1つあります。それは、エージェントが検索を停止するのに十分な証拠を収集したかどうかです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>通常、この判断にはLLMを使用します。ただし、このモデルはユーザーの質問に答えるよう求められているわけではありません。現在の検索履歴を見て、もう1回検索ラウンドが必要かどうかを判断するだけでよいのです。</p>
<p>これはJevにぴったりの仕事だと思いました。</p>
<p>DeepSearcherの評価データから100問のマルチホップ質問を使用し、既存のワークフローで使用しているDeepSeek FlashサービスとJev 1.13.0を比較しました。両モデルには同じ記録済み検索履歴が与えられ、最大7ラウンドという同じ検索経路に対して停止判断を行いました。</p>
<p>結果は次のとおりです。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>検索結果はほぼ同一でした。両モデルとも93.25%のRecall@5を達成し、Jevが必要とした検索ラウンド数もほぼ同じでした。</p>
<p>しかし、Jevははるかに高速でした。API応答の中央値レイテンシは2.23秒から0.55秒に短縮され、約4倍の改善です。停止判断の推定コストも約7.5倍低くなりました。</p>
<p>これはかなり良いトレードオフです。</p>
<p>正確に言うと、これらはエージェント型検索パイプライン全体ではなく、停止判断ステップを測定したものです。コスト見積もりには、検索、中間回答生成、その他のモデル呼び出しは含まれていません。また、Recall@5は最終回答の正確性ではなく、証拠検索を測定しています。</p>
<p>また、2つのモデルは同じ全体再現率を達成しましたが、常に同じ停止判断を下したわけではありません。それでも、このワークロードでは、Jevは意思決定のレイテンシとコストのわずかな割合で、同じ全体的な検索品質を実現しました。</p>
<p>理由は単純だと思います。このモデルは、説明を生成したり、自由回答式の質問を推論して答えを導いたりする必要がありません。タスクは常に同じです。これまでに収集した証拠を踏まえて、答えるのに十分な情報があるかどうかを判断することです。</p>
<p>質問がそのように枠組みづけられれば、システムが必要とするのは構造化された判断だけです。</p>
<p><strong>このような検索ループ内の狭く定義された判断に対しては、汎用LLMをJevに置き換えてもよいと私は考えます。</strong></p>
<p>もちろん、検索をいつ停止するかの判断は比較的単純です。私は、判断自体がより難しくなったときにJevが同様に機能するかどうかを確認したいと考えました。</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLMs in Agent Memory Reranking：Jevは役立つが、専用リランカーが依然として優位<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>私たちは以前、公開検索ベンチマークでJevをテストし、専用リランカーと比較して驚くほどの性能を発揮し、時には上回ることさえあることを確認しました。ただし、公開ベンチマークは、特化したアプリケーション固有のデータで何が起こるかを常に反映するとは限りません。</p>
<p>2つ目の実験では、通常の文書検索とはかなり異なるワークロードを選びました。それは、コーディングエージェントのメモリを検索するタスクです。</p>
<p>オープンソースプロジェクトであるMemSearchは、Claude CodeやCodexなどのコーディングエージェントに永続メモリを提供します。開発中の会話と蓄積された経験をMarkdownファイルに保存し、エージェントがセッション終了後も関連するコンテキストを取得できるようにします。</p>
<p>このテストでは、MemSearchの既存の2,172問を使用しました。中国語クエリとその英語翻訳の両方を含みます。初期候補検索はBGE-M3のDense埋め込みを使用して固定し、再ランク付けなしの元の埋め込みランキング、Jev、Voyage rerank-3の3つのアプローチを比較しました。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jevは明らかに結果を改善しました。</p>
<p>Recall@5を74.71%から79.41%に引き上げ、4.70ポイントの改善です。つまり、単に元の埋め込み順序を再現しただけではありません。初期検索で十分に高い順位に付かなかった有用なメモリを認識できたのです。ただし、Voyage rerank-3は81.87%のRecall@5を達成し、依然として優れた結果でした。</p>
<p>その差はMRR@10でさらに顕著で、Voyageは最初の関連結果を上位に配置する点で大幅に優れていました。中国語と英語の両方で同様の傾向が見られました。</p>
<p>驚いたのはコスト比較でした。このワークロードでは、Jevの推定再ランク付けコストは約<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal" style="margin-right:0.02778em;">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal" style="margin-right:0.02691em;">h</span></span></span></span>0.120（Voyageの場合）でした。Jevも決して安くはありませんでした。</p>
<p>私の推測では、メモリの再ランク付けには、一見したよりも多くの推論が必要になることがあります。コーディングエージェントのメモリは、独立した事実の集まりではありません。多くの場合、エラー、いくつかの修正の試み、失敗したアプローチ、そして最終的に機能する解決策という一連のイベントが含まれています。これらのメモリを正しくランク付けするには、モデルがイベント同士の関係を理解する必要があるかもしれません。これは、2つのテキストが意味的に類似しているかどうかを認識するレベルを超えています。</p>
<p>この実験は、そのためにJevが劣ったことを証明するものではありませんが、もっともらしい説明ではあります。Jevは、長時間の推論プロセスを生成するのではなく、高速な意思決定を行うように設計されています。一部のランキングタスクは、その追加の推論から恩恵を受ける可能性があります。</p>
<p>現時点では、この特定のメモリ検索ワークロードには、Voyageのような専用リランカーを依然として選びます。検索品質が向上し、推定コストも低くなったからです。</p>
<p>この結果は、実際のアプリケーションデータでのテストが重要である理由を再認識させてくれました。公開ベンチマークでは優れているように見えるモデルでも、アプリケーションが実際に使用する雑然とした文脈依存度の高い情報をランク付けする際には、まったく異なる動作をする可能性があります。</p>
<p>次の実験では、Jevをさらに一歩進め、証拠間の関係性を理解することが正しい答えを得るための中心となる検索タスクに取り組みました。</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLMs in Multi-Hop Graph Retrieval：JevはGPT-4o-miniより優れているが、GPT-5-miniには及ばない<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>3つ目のプロジェクトであるVector Graph RAGは、ベクター検索とエンティティ間の関係性を組み合わせたものです。個別に取得した文書だけに依存するのではなく、複数の情報を必要とする質問に答えるために、エンティティ間のつながりをたどることができます。</p>
<p>Vector Graph RAGでは、もともと汎用LLMがこの関係性のランク付けとフィルタリングのステップを担当していました。これは、パイプラインの中でも遅い部分の1つでもあります。多くの候補関係性が返される可能性があり、入力が長くなり、モデルは選択を返す前にそれらを処理する必要があります。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>そこで、そのステップをJevに置き換え、GPT-4o-miniおよびGPT-5-miniと比較テストしました。</p>
<p>MuSiQueとHotpotQAからそれぞれ500問を評価し、比較したすべてのモデルに同じ候補関係性とパッセージ検索設定を使用しました。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jevは両データセットでGPT-4o-miniを上回りました。</p>
<p>HotpotQAでは93.50%のRecall@5を達成し、GPT-5-miniにわずか1ポイント差まで迫りました。高速で構造化された意思決定を中心に設計されたモデルとしては、立派な結果です。</p>
<p>しかし、MuSiQueではその差が広がりました。</p>
<p>Jevが68.87%を達成したのに対し、GPT-5-miniは73.00%で、差は4.13ポイントでした。公表されているHippoRAG 2の結果もさらに高いものでしたが、これらの過去の数値は異なる評価設定に基づくものであり、直接の比較ではありません。</p>
<p>MuSiQueの結果は特に興味深いものです。</p>
<p>この種の検索では、1つの関係性を単独で見るだけでは関連性を判断できないことがあります。候補が有用になるのは、それが他のいくつかの事実とどのように結びついているかを理解したときだけかもしれません。</p>
<p>生成系LLMは、何を保持するかを選択する前に、それらの依存関係を処理する柔軟性がより高くなります。Jevはそのような中間的な推論を生成しません。</p>
<p>これは、Jevが複雑な判断を処理できないことを必ずしも意味するものではありません。しかし、<strong>関係性がより複雑になるにつれて、複数の証拠にわたって推論する能力が、単純な意思決定の速度よりも重要になり得る</strong>ことを示唆しています。</p>
<p>難しいマルチホップ質問については、やはりより強力な生成系モデルを選びたいと考えます。</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Jevは品質の差をコストとレイテンシで補えるか？<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>最初の実験ほど劇的ではありません。</p><p>リレーションシップフィルタリング段階のAPIコストは、およそ <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>、GPT-4o-miniでは3.30、GPT-5-miniでは6〜9ドルと見積もりました。</p>
<p>つまり、この前提ではJevはGPT-5-miniより大幅に安価ですが、GPT-4o-miniよりわずかに安いだけです。HippoRAG 2の構成によっては、フィルタリング用プロンプトがはるかに短いため、さらに安価になる場合もあります。</p>
<p><strong>ここでのJevの主な潜在的な利点はレイテンシでした。</strong></p>
<p>レイテンシのシナリオでは、Jevは1.2〜4秒、GPT-4o-miniは4〜10秒、GPT-5-miniは10〜30秒と見積もりました。これらは厳密に管理・測定されたレイテンシベンチマークではなく、あくまでAPIレスポンスの参考値ですが、応答時間が重要な場合にJevを検討する価値がある理由を示しています。</p>
<p><strong>このワークロードにJevを使うか？それは場合によります。</strong></p>
<p>難しいマルチホップ質問で最高の検索品質が必要なら、より強力なモデルを使い続けます。より高速なリレーションシップ選択と引き換えに、エビデンス再現率が数パーセントポイント低下しても許容できるなら、Jevを試す価値があります。</p>
<p>まったく別のアプローチも検討するでしょう。より複雑なリレーションシップフィルタリングパイプラインを構築する代わりに、反復的なエージェンティック検索を使い、停止判断をJevに任せる方法です。最初の実験では、それが有望な方向性である可能性が示唆されましたが、完全なシステムを比較するには別途評価が必要です。</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">これらの実験からJevについてわかったこと<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>この3つのプロジェクトでJevをテストした結果、Jevが何に優れているのか、よりよく理解できました。私はJevをLLMの万能な代替として使うことはないでしょう。その性能は、Jevに求めている判断の種類に大きく依存します。</p>
<p>私にとって最も有力なユースケースは、<strong>短く構造化された出力を伴う高頻度の意味的判断</strong>です。これには、今回テストした検索停止判断が含まれますが、クエリルーティング、データフィルタリング、品質評価、セマンティックキャッシュ、特定のビジネス基準による再ランキングにも可能性を感じています。ツール選択、スキル呼び出し、ブラウザ操作も、興味深い可能性です。</p>
<p>もちろん、これらの応用にはそれぞれ独自の評価が必要です。</p>
<p>魅力的なのは、こうした判断の多くは、高速かつ低コストにしようとすると、これまでタスク固有のモデルを別途用意する必要があったことです。Jevなら、提供するコンテキストと基準を変えることで、1つのモデルをさまざまな判断に再利用できる可能性があります。これにより、エージェントのアーキテクチャを大幅に簡素化できるかもしれません。</p>
<p>同時に、MemSearchの実験は、汎用の判断モデルが常に専用モデルより優れているとは限らないことを思い出させてくれます。専用のリランカーがより優れていて安価なら、わざわざ置き換える理由はほとんどありません。</p>
<p><strong>Jevの最大の機会は、テキスト生成や高度な推論を必要とするからではなく、意味的判断が必要だからという理由だけでLLMを使っている、エージェントワークフローの部分にあると思います。</strong></p>
<p>そうした判断は、現代のエージェントシステムでは頻繁に発生します。それらをより高速かつ低コストにできれば、強力な生成モデルを本当に必要とする高コストな推論に、より多くの余裕を残せるようになります。</p>
<p>次はそこに注目していきます。</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">コード、ベンチマーク、関連資料<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>結果を再現したり、独自の検索ワークロードでJevを試したりしたい人のために、評価関連のコードを公開しています。</p>
<p><a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">DeepSearcherの停止判断実験</a>、<a href="https://github.com/zilliztech/memsearch/pull/758">MemSearchの再ランキング実装と評価</a>、<a href="https://github.com/zilliztech/vector-graph-rag/pull/48">Vector Graph RAGのリレーションシップ再ランキング実験</a>は、GitHubで見つけられます。</p>
<p>Jevの詳細については、<a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">TypeSafe AIの紹介</a>と<a href="https://docs.typesafe.ai/introduction">APIドキュメント</a>を参照してください。また、ブラウザエージェント向けにJevを試す興味深いコミュニティプロジェクト、<a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>もあります。</p>
<p>エージェンティック検索システムを構築しているなら、現在生成系LLMが処理している、頻繁に発生する明確に定義された判断の1つから始めることをお勧めします。それをJevに置き換えたときに何が変わるかを測定してください。APIレイテンシだけでなく、後段の処理での結果品質も確認しましょう。</p>
<p>私たちがそうだったように、一部のLLM呼び出しは、そもそもLLM呼び出しである必要がないことがわかるかもしれません。</p>
