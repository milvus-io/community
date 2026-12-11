---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: >-
  SVS в Milvus: изменение компромисса между точностью поиска, памятью и
  скоростью
author: 'Cecilia Aguerrebere, Mihai Capotă, Suleyman Sair, Alexandr Guzhva, Li Liu'
date: 2026-10-23T00:00:00.000Z
cover: assets.zilliz.com/cms-cn/SVS_in_Milvus_cover_image_531edb574c.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database, SVS, LeanVec'
meta_keywords: >-
  Milvus SVS Vamana, LeanVec compression, vector search memory optimization,
  HNSW vs SVS, Vamana graph index, vector database TCO
meta_title: |
  SVS in Milvus: Reshaping the Recall–Memory–Speed Trade-off
desc: >-
  SVS Vamana со сжатием LeanVec превосходит HNSW SQ8 по QPS и задержке при 95%
  recall, продолжает расти до 98% и 99% recall, где HNSW SQ8 «падает», и
  достигает этого быстрее, чем HNSW FP16 — с объёмом памяти, который держит ваш
  счёт под контролем при масштабировании.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Каждый производственный векторный индекс заставляет выбирать одно и то же в момент поиска: <strong>высокий recall, небольшой объём памяти и быстрые запросы</strong> — редко когда можно получить все три сразу. Поднимите recall — и обычно приходится платить: памятью (отказ от сжатия) или задержкой (расширение окна поиска вплоть до обвала пропускной способности). И это только на этапе поиска — построение индекса само по себе стоит отдельно, особенно для графовых индексов. <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Гайд по оптимизации затрат Milvus</a> прямо описывает этот компромисс: для чувствительных к стоимости нагрузок он рекомендует <code translate="no">IVF_SQ8</code> за сэкономленные ~4× памяти и называет HNSW «прожорливым» выбором, к которому стоит прибегать «только когда задержка важнее стоимости».</p>
<p>Но многим производственным нагрузкам <em>действительно</em> нужны скорость и recall уровня HNSW — RAG-конвейеры, агентный поиск и рекомендательные системы чувствительны к тому, что теряется в top-k, и всё чаще хотят поднять recall выше тех ~95%, которые уверенно даёт квантованный HNSW. Обычный способ смягчить расходы HNSW на память — скалярное квантование: <code translate="no">HNSW_SQ</code> (на базе <a href="https://github.com/facebookresearch/faiss">Faiss</a>) с <code translate="no">SQ8</code> квантует каждое измерение до 8 бит, что даёт быстрый поиск с recall ~95% при небольшой доле памяти от полной точности. Это прагматичный высокопроизводительный базовый уровень, на котором останавливается большинство команд, — и именно он начинает трещать, как только нужно больше 95% recall.</p>
<p><strong>SVS Vamana</strong>, новый индекс в Milvus на основе библиотеки Intel <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a>, меняет расклад. Со включённым сжатием <strong>LeanVec</strong> — назовём это <strong>SVS LeanVec</strong> — его кривая «recall против QPS» лежит выше и HNSW SQ8, и HNSW FP16 во всём рабочем диапазоне: больше пропускная способность и ниже задержка при любом уровне recall, причём разрыв растёт по мере увеличения recall, и всё это — значительно дешевле по памяти, чем FP16. Это <strong>существенно сдвигает</strong> компромисс между recall, памятью и скоростью, который большинство команд считает неизменным.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec лидирует по пропускной способности (слева — чем выше, тем лучше) и задержке (справа — чем ниже, тем лучше) во всём диапазоне recall.</em></p>
<p>В этом посте разберём, что на самом деле делают SVS Vamana и LeanVec, почему память — это та ось, которая определяет ваш счёт, а затем покажем цифры на четырёх датасетах по метрикам, которые важны в продакшене: <strong>запросы в секунду, P99-задержка, время загрузки, объём памяти и — то, что связывает их вместе, — пропускная способность на гигабайт.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Почему этот компромисс — на самом деле проблема стоимости<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Recall, память и скорость</strong> связаны между собой, потому что всё сводится к деньгам. Для in-memory векторного индекса память — это то, на что уходит счёт: тот же <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">гайд по оптимизации затрат</a> относит на неё <strong>85–90%</strong> расходов, ведь именно хранение векторов и графа в RAM делает поиск быстрым. Так что рычаги простые:</p>
<ul>
<li><strong>Сильнее сжимайте</strong> → дешевле, но recall падает, если не расширять поиск.</li>
<li><strong>Расширяйте поиск</strong> → recall восстанавливается, но растут задержка и стоимость каждого запроса.</li>
<li><strong>Храните в полной точности</strong> → с recall всё просто, но память — а значит, и счёт — раздувается.</li>
</ul>
<p>На уровне 95% recall из этой ловушки можно выбраться с HNSW SQ8. Выше 95% квантованный HNSW снова толкает вас либо к хранению в полной точности, либо к непрактично широкому поиску. SVS LeanVec очень агрессивно сжимает <em>то, по чему вы перемещаетесь</em>, и при этом сохраняет <em>то, чем вы переранжируете</em>, достаточно точным, чтобы восстановить accuracy, — и делает это на квантованных векторах на всём пути, ни разу не используя копию в полной точности. Вот как.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Что такое SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana строится на <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>графе Vamana</strong></a> — том же in-memory графе близости, который лежит в основе <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, обрезанном так, чтобы поиск «перепрыгивал» к запросу за несколько длинных переходов, а не полз от соседа к соседу. Уже этого достаточно, чтобы быть полноценным графовым индексом. Но по-настоящему привлекательным для продакшена с ограниченной памятью его делает сжатие поверх графа: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: снижение размерности <em>и</em> квантование вместе<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> сжимает векторы сразу двумя способами:</p>
<ul>
<li><strong>Снижение размерности.</strong> Каждый вектор линейно проецируется в пространство в несколько раз меньшей размерности, чем исходное, — в два, в четыре, в шесть раз меньше, как настроите. Граф Vamana строится и обходится по этому ужатому <strong>основному</strong> (primary) представлению, поэтому большинство вычислений расстояния при обходе выполняется в гораздо более компактном пространстве.</li>
<li><strong>Квантование.</strong> И ужатые основные векторы, и полномерная <strong>вторичная</strong> (secondary) копия сжимаются с помощью <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Locally-adaptive Vector Quantization — локально-адаптивное векторное квантование), обычно — <strong>4 бита на измерение</strong> для основной структуры, которая выполняет основную работу при обходе, и <strong>8 бит на измерение</strong> для вторичной структуры, используемой для переранжирования финальных кандидатов и восстановления точности, потерянной при снижении размерности. Обратите внимание: вторичная копия — <em>полномерная, но всё равно квантованная</em>. LeanVec никогда не хранит копию в полной точности float32. Эта вторичная копия по 8 бит на измерение уже примерно в ~4× меньше исходного float32-эмбеддинга; она «высокой точности» лишь относительно агрессивно сжатой основной структуры, а не полной точности.</li>
</ul>
<p>Вот ключевая интуиция и механизм, стоящий за каждой цифрой ниже. SQ8 сжимает каждое измерение до 8 бит, но по-прежнему ищет по <em>полномерному</em> вектору на <em>каждом шаге</em>. LeanVec на каждом шаге ищет по гораздо меньшему вектору меньшей размерности, а затем переранжирует небольшое число выживших кандидатов по полномерной (но всё ещё 8-битной) вторичной копии. Меньше данных проходит через память на горячем пути, и даже этап переранжирования никогда не касается вектора полной точности — именно поэтому индекс одновременно быстрее, компактнее и находится выше на кривой recall.</p>
<p>По умолчанию LeanVec использует режим <strong>out-of-distribution (OOD)</strong>, который обучает <em>две</em> проекции — одну для базовых векторов и одну для запросов, — а не одну общую проекцию, как в более простом варианте in-distribution (ID). Такая дополнительная гибкость особенно полезна, когда запросы и индексируемые векторы следуют разным распределениям (канонический случай — кросс-модальный поиск «текст—изображение»), и помогает также в in-distribution. OOD стоит некоторого дополнительного времени на построение, поэтому вы можете переключиться на ID-вариант, когда скорость построения важнее; мы бенчмаркаем оба.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Попробовать в Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Вот и весь механизм — а теперь как применить его на практике. Создание индекса выглядит так же, как для любого другого индекса Milvus:</p>
<pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

index_params = MilvusClient.prepare_index_params()

index_params.add_index(
    field_name=<span class="hljs-string">"your_vector_field_name"</span>,
    index_type=<span class="hljs-string">"FAISS"</span>,
    index_name=<span class="hljs-string">"vector_index"</span>,
    metric_type=<span class="hljs-string">"L2"</span>,
    params={
        <span class="hljs-comment"># SVSVamana64 -&gt; Vamana graph degree 64</span>
        <span class="hljs-comment"># LeanVec4x8  -&gt; 4-bit primary, 8-bit secondary</span>
        <span class="hljs-comment"># _128        -&gt; LeanVec dim 128 (omit the suffix for dim / 2)</span>
        <span class="hljs-string">"faiss_index_name"</span>: <span class="hljs-string">"SVSVamana64,LeanVec4x8_128"</span>,
        <span class="hljs-string">"construction_window_size"</span>: <span class="hljs-number">200</span>,  <span class="hljs-comment"># build-time search width</span>
        <span class="hljs-string">"ood_training"</span>: <span class="hljs-literal">True</span>,             <span class="hljs-comment"># OOD on (default); set False for faster builds</span>
    }
)
<button class="copy-code-btn"></button></code></pre>
<p>В момент поиска <code translate="no">search_window_size</code> управляет компромиссом между recall и задержкой точно так же, как <code translate="no">ef</code> для HNSW. Кроме того, <code translate="no">search_buffer_capacity</code> должен быть не меньше <code translate="no">search_window_size</code>.</p>
<pre><code translate="no">search_params = {
    <span class="hljs-string">"params"</span>: {
        <span class="hljs-string">"search_window_size"</span>: 100,      <span class="hljs-comment"># wider = higher recall, lower QPS</span>
        <span class="hljs-string">"search_buffer_capacity"</span>: 100,  <span class="hljs-comment"># must be at least search_window_size</span>
    }
}

res = MilvusClient.search(
    collection_name=<span class="hljs-string">"your_collection_name"</span>,
    anns_field=<span class="hljs-string">"vector_field"</span>,
    data=[[0.1, 0.2, 0.3, 0.4, 0.5]],
    <span class="hljs-built_in">limit</span>=10,
    search_params=search_params,
)
<button class="copy-code-btn"></button></code></pre>
<p>Полный справочник параметров — настройка построения графа, OOD и другие виды хранения (FP32, FP16, SQ8 для несжатого SVS Vamana; LVQ4x0/LVQ4x4/LVQ4x8 для квантования LVQ без снижения размерности) — см. в <a href="https://milvus.io/docs/search_with_svs_vamana.md">документации индекса SVS Vamana</a>.</p>
<p><strong>Включение SVS.</strong> Поддержка SVS не включена в стандартные образы Milvus, поэтому соберите Milvus из исходников с <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code>, чтобы попробовать.</p>
<p><strong>Выбор типа хранения.</strong> <code translate="no">LeanVec4x8</code> — хороший выбор по умолчанию: снижение размерности плюс 4-битный/8-битный LVQ, и именно его мы бенчмаркаем здесь. Дальше:</p>
<ul>
<li>Нужен <strong>выше recall / выше точность</strong> (ценой памяти)? Используйте LVQ <em>без</em> снижения размерности (<code translate="no">LVQ4x8</code>) или увеличьте размерность LeanVec (суффикс <code translate="no">_N</code> в строке фабрики).</li>
<li>Нужен <strong>меньший объём</strong> (ценой recall)? Действуйте агрессивнее — ниже размерность LeanVec, 4-битная вторичная копия (<code translate="no">LeanVec4x4</code>) или 4-битный LVQ без вторичной копии (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Не на Intel?</strong> Используйте <code translate="no">FP16</code> или <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Условия тестирования<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы сравнивали SVS LeanVec (хранение <code translate="no">LeanVec4x8</code> — 4-битная основная, 8-битная вторичная копия — и с OOD, и без, при нескольких размерах окна поиска) с индексом Milvus <code translate="no">HNSW_SQ</code> на базе Faiss в обоих его режимах хранения — <code translate="no">FP16</code> и <code translate="no">SQ8</code> (скалярное квантование), — на четырёх комбинациях датасетов и масштабов:</p><table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>Размерность</strong></th><th><strong>Векторы</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Для каждого набора данных мы перебрали параметры поиска каждого индекса в диапазоне значений полноты, построив полные кривые зависимости полноты от QPS, при <strong>k=10 и k=100</strong>. Мы измеряли <strong>время загрузки индекса</strong>, <strong>количество запросов в секунду (QPS)</strong> и <strong>задержку P99</strong> при фиксированном уровне параллелизма в 100 клиентских потоков.</p>
<p>В качестве «тяжеловесного» базового варианта мы используем режим HNSW с <strong>16-битным FP16</strong>, а не несжатый 32-битный FP32. FP32 хранит вдвое больше байтов на вектор (≈2× памяти FP16), не давая выигрыша в пропускной способности поиска и обеспечивая практически ту же полноту, поэтому FP16 — более сильный и более конкурентоспособный по стоимости HNSW для сравнения; преимущество SVS по памяти над обычным FP32 HNSW было бы только больше.</p>
<p><strong>Детали настройки.</strong> Для сборок SVS использовался граф Vamana с максимальной степенью 64 (окно построения 200) и размерностью LeanVec 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW использовал M=32 (до <code translate="no">2M = 64</code> соседей на узел в его базовом слое) и efConstruction=200 — то есть однослойный граф Vamana в SVS с максимальной степенью 64 соответствует связности базового слоя HNSW. Все индексы использовали метрику <strong>COSINE</strong>. Всё запускалось с помощью <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus на сервере AWS <code translate="no">r8id.4xlarge</code> (16 vCPU, Intel Xeon 6, 128 ГиБ ОЗУ, 950 ГБ NVMe SSD) под управлением клиента <code translate="no">c8i.4xlarge</code> (16 vCPU, Intel Xeon 6). Milvus 3.0 (предрелиз, коммит <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Полная картина: полнота–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Рисунок во введении — это Cohere; та же закономерность сохраняется для всех четырёх наборов данных и во всём диапазоне полноты. Таблицы и рисунки ниже приведены для k=10; мы также оценивали k=100, и результат тот же: SVS LeanVec на вершине во всём диапазоне полноты. Показатели SVS получены с LeanVec и включённым OOD. OOD повышает пропускную способность запросов по сравнению с более быстро строящимся внутрираспределённым (ID) вариантом — небольшое преимущество при ~95% полноты, которое растёт при более высоких целевых значениях (и ещё больше на кросс-модальных данных) — в обмен на дополнительное время построения (см. «Время загрузки»). Общее сравнение остаётся в силе в любом случае; приведённые здесь показатели получены с включённым OOD. Начнём со стандартной рабочей точки — около 95% полноты, — где SVS LeanVec уже превосходит HNSW SQ8, самую дешёвую конфигурацию HNSW, на <strong>каждом наборе данных</strong> и по <strong>QPS</strong>, и по <strong>задержке P99</strong>:</p>
<table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Прирост QPS</strong></th><th><strong>Снижение задержки</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Все значения полноты откалиброваны до 95% при k=10; параллелизм = 100.</em></p>
<p><strong>Ключевые результаты:</strong></p>
<ul>
<li>До <strong>×1.84 больше QPS</strong> и <strong>до −38% задержки P99</strong> по сравнению с HNSW SQ8 при той же полноте 95%.</li>
<li>Выигрыш максимален на наборах данных большей размерности и большего масштаба (Bioasq 1024D, OpenAI 5M) — именно там, где затраты на перемещение полномерных векторов через память наиболее ощутимы и где снижение размерности LeanVec окупается сильнее всего.</li>
<li>SVS LeanVec также <strong>превосходит HNSW FP16</strong> на каждом из этих наборов данных — несмотря на то, что FP16 хранит каждую размерность в 16 битах без какого-либо снижения размерности.</li>
</ul>
<p>Но 95% — лишь одна точка на кривой, и <strong>преимущество SVS растёт по мере того, как вы требуете более высокой полноты.</strong> Как показано на рисунке во введении, пропускная способность SVS LeanVec плавно снижается с ростом полноты, тогда как у квантованного HNSW SQ8 она резко обрывается. Цифры для Cohere-1M делают расхождение наглядным:</p>
<table>
<thead>
<tr><th><strong>Целевая полнота</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>Преимущество SVS <strong>растёт с ×1.4 при 95% полноты до ×1.9 при 98% и ×4.6 при 99%.</strong> К 99% пропускная способность HNSW SQ8 падает примерно до <strong>пятой части</strong> значения при 95%, а задержка P99 увеличивается более чем <strong>вчетверо</strong> — настолько широкое окно поиска требуется ему на квантованных векторах, — тогда как SVS LeanVec теряет гораздо меньше.</p>
<p>Та же закономерность сохраняется во всех наборах данных, а на более крупных и многомерных она ещё заметнее: <strong>при использованных здесь настройках поиска пропускная способность HNSW SQ8 резко падает по мере приближения к верхней части диапазона полноты</strong>, не дотягивая до самых высоких целевых значений на OpenAI-500K, OpenAI-5M и Bioasq. OpenAI-5M демонстрирует это наглядно:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec лидирует по пропускной способности (слева) и задержке (справа) во всём диапазоне полноты; HNSW SQ8 отстаёт повсюду, а HNSW FP16 сокращает разрыв только при самой высокой полноте (подробнее ниже).</em></p>
<p>Таким образом, <strong>HNSW FP16</strong> остаётся альтернативой с более высокой точностью, но он несёт полные затраты памяти HNSW в 16 бит на размерность, и SVS сравнивается с ним или превосходит его даже здесь:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec показывает 7 252 QPS против 4 873 у FP16 — <strong>преимущество по QPS 49% и задержка P99 на 28% ниже</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4 523 QPS / 35.95 мс P99 против 3 868 QPS / 42.14 мс у FP16 — опережает по обоим показателям.</li>
<li><strong>OpenAI 5M, 99%:</strong> единственный случай, где выигрывает FP16 (1 186 QPS / 114.28 мс против 1 011 QPS / 131.44 мс). Агрессивное снижение размерности в 6 раз, которое мы использовали, требует широкого окна поиска в таком масштабе. SVS LeanVec предоставляет параметр размерности LeanVec как раз для этого: более мягкое снижение (÷3 или ÷4 вместо ÷6) обменивает часть памяти на скорость, и это первая ручка настройки, к которой мы бы обратились здесь.</li>
</ul>
<p>Мы намеренно отмечаем это единственное исключение: на OpenAI-5M в самой верхней части диапазона FP16 выходит вперёд — это настраиваемый параметр размерности LeanVec, а не фундаментальное ограничение. Во всех остальных случаях на всём диапазоне полноты <strong>кривая SVS LeanVec остаётся выше.</strong></p>
<p><strong>Bioasq — просто сложный набор данных:</strong> при использованной здесь максимальной степени графа ни один индекс не достигает полноты 0.99 — даже HNSW FP16, — но во всём диапазоне, который он поддерживает, SVS LeanVec по-прежнему лидирует по пропускной способности и превосходит HNSW SQ8 по достигаемой полноте.</p>
<p>Эти цифры — сквозной результат всего стека SVS LeanVec — графа Vamana, снижения размерности LeanVec и встроенного уточнения с LVQ-квантованием в реализации, оптимизированной для x86, — а не попытка изолировать вклад каждой части по отдельности. На практике важен совокупный эффект, и эти цифры его отражают.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Картина совокупной стоимости владения (TCO): память и пропускная способность на ГиБ<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Скорость — лишь половина истории; вторая половина — это цена поддержания такой скорости в эксплуатации, и, как мы уже отметили в начале, основная часть счёта приходится на память. Грубый объём на вектор легко прикинуть (для размерности <em>d</em>): HNSW FP16 хранит ~2·<em>d</em> байт, HNSW SQ8 ~<em>d</em>, а <code translate="no">LeanVec4x8</code> ~<em>d</em>/4 + <em>d</em> — так что SVS должен оказаться заметно ниже FP16 и близко к SQ8. Кроме того, каждый графовый индекс хранит списки соседей для каждого узла (≈ степень исхода × 4 байта на узел — степень Vamana, или 2·M для HNSW): затрата, не зависящая от размерности, которая сильнее сказывается при малых <em>d</em> и сходит на нет при большой размерности и умеренном M.</p>
<p>Вот что мы измерили на самом деле: <strong>резидентная память загруженного индекса во время обслуживания запросов</strong> — показатель, определяющий ваши текущие затраты в Milvus, поскольку именно её каждый QueryNode держит в ОЗУ: от неё зависит, сколько векторов помещается на узел, и она умножается с каждой загружаемой репликой.</p>
<table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS против FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1.7 ГиБ</td><td>0.97 ГиБ</td><td><strong>1.1 ГиБ</strong></td><td>×0.65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2.2 ГиБ</td><td>1.2 ГиБ</td><td><strong>1.5 ГиБ</strong></td><td>×0.68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1.6 ГиБ</td><td>0.84 ГиБ</td><td><strong>0.91 ГиБ</strong></td><td>×0.57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15.6 ГиБ</td><td>8.4 ГиБ</td><td><strong>9.0 ГиБ</strong></td><td>×0.58</td></tr>
</tbody>
</table>
<p><em>Резидентная память индекса векторов, загруженного и обслуживающего запросы на QueryNode (метрика, сообщаемая Milvus</em> <code translate="no">_vector_index_</code><em>), измеренная на хост-машине бенчмарка. Конфигурация SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, размерность LeanVec = 256 (Cohere / OpenAI) и 512 (Bioasq).</em></p>
<p>Одно замечание о переходном процессе: при загрузке индекса в QueryNode кратковременно требуется больше памяти, чем его резидентный объём, пока сегмент переносится в память, — но эти накладные расходы пропорционально одинаковы для всех трёх индексов, так что ранжирование не меняется: пиковое значение SVS LeanVec при загрузке остаётся значительно ниже, чем у HNSW FP16, сохраняя его преимущество по занимаемой памяти в установившемся режиме.</p>
<p>На всех наборах данных <strong>объём памяти SVS LeanVec при обслуживании запросов составляет 57–68% от объёма HNSW FP16</strong> — при этом SVS соответствует или превосходит FP16 по пропускной способности на каждом уровне полноты — и находится в том же низком диапазоне памяти, что и HNSW SQ8 (в пределах ~10–20% от него), самый дешёвый вариант. В этом вся суть: скорость уровня FP16 или выше при памяти, близкой к SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Пропускная способность на ГиБ: где встречаются скорость и цена</h3><p>Что реально даёт такой объём памяти, понятнее всего, если разделить пропускную способность на него: <strong>запросов в секунду на ГиБ индекса</strong> — сколько пропускной способности даёт каждый ГиБ ОЗУ. Больше — дешевле. Вот эти значения при 99% полноты, где истории памяти и скорости складываются:</p>
<table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW FP16 (QPS/ГиБ)</strong></th><th><strong>HNSW SQ8 (QPS/ГиБ)</strong></th><th><strong>SVS LeanVec (QPS/ГиБ)</strong></th><th><strong>SVS против FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>не достигает 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>не достигает 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/ГиБ = (QPS при полноте 99%, параллелизм 100) ÷ (резидентная память индекса в ГиБ). Bioasq здесь опущен — ни один индекс не достигает на нём полноты 99% (см. примечание выше). SQ8 не достигает 99% на обоих наборах данных OpenAI.</em></p>
<p>SVS LeanVec обеспечивает в 1.5–2.3 раза больше запросов в секунду на ГиБ, чем HNSW FP16, при полноте 99%. Этот показатель льстит SVS не из-за арифметики, а потому что SVS — единственный индекс здесь, который одновременно быстрый (числитель) и компактный (знаменатель) при высокой полноте: FP16 быстр, но прожорлив к памяти; SQ8 компактен, но не может достичь 99% на большинстве наборов данных. Наиболее наглядный пример — OpenAI-5M: хотя FP16 показывает там немного более высокий сырой QPS (1 186 против 1 011), SVS всё равно обеспечивает примерно в 1.5 раза большую пропускную способность на ГиБ, потому что делает это в 9.0 ГиБ вместо 15.6 ГиБ.</p>
<h2 id="Load-Time" class="common-anchor-header">Время загрузки<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ещё одно практическое измерение — <strong>время построения и загрузки.</strong> Поскольку LeanVec строит меньшую и более сжатую структуру, SVS LeanVec также загружается быстрее, чем HNSW, а его опциональный режим OOD позволяет обменять часть скорости построения на более высокую производительность запросов, поэтому мы измерили оба варианта настроек. Обратитесь к <a href="https://milvus.io/docs/search_with_svs_vamana.md">документации SVS Vamana</a> за подробностями об отключении режима OOD для ускорения построения, когда пропускная способность запросов менее критична.</p><table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (без OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Общее время построения/загрузки; значения × указаны относительно HNSW FP16. Результаты запросов в остальной части статьи получены на сборке OOD.</em></p>
<p>Прослеживаются две чёткие закономерности:</p>
<ul>
<li><strong>При выключенном OOD SVS LeanVec загружается на 22–39% быстрее, чем HNSW, на всех протестированных нами наборах данных</strong> — это прямое преимущество построения более компактной структуры с меньшей размерностью и более агрессивным квантованием.</li>
<li><strong>При включённом OOD картина неоднородна</strong> — от примерно паритета с HNSW (OpenAI-5M) до существенного превышения над ним на Bioasq (~1.9× времени построения HNSW FP16). OOD добавляет работу на этапе построения, чтобы улучшить представление для более быстрых запросов, — это реальный компромисс.</li>
</ul>
<p>Итог — выбор между двумя сборками LeanVec: <strong>LeanVec ID строится намного быстрее, чем HNSW, и обеспечивает пропускную способность запросов, близкую к OOD, при типичной (~95%) полноте</strong>, тогда как <strong>OOD тратит больше времени на построение, чтобы ещё сильнее оторваться на запросах, — и тем заметнее, чем выше целевая полнота.</strong> Выбирайте ID, когда важнее время построения или целевая полнота умеренная; выбирайте OOD, когда нужна максимальная пропускная способность запросов при высокой полноте.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Какой индекс вам действительно стоит использовать?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Ваша ситуация</strong></th><th><strong>Что выбрать</strong></th><th><strong>Почему</strong></th></tr>
</thead>
<tbody>
<tr><td>Достаточно ~95% полноты, самый жёсткий бюджет памяти</td><td>SVS LeanVec <em>или</em> HNSW SQ8</td><td>Оба варианта дёшевы; SVS даёт больше QPS и меньшую задержку при той же полноте и оставляет возможность повысить полноту позже без изменения архитектуры.</td></tr>
<tr><td>Нужна полнота 98–99%</td><td>SVS LeanVec</td><td>HNSW SQ8 либо резко теряет в пропускной способности, либо вообще не может откалиброваться до нужного уровня; SVS остаётся быстрым и достигает цели.</td></tr>
<tr><td>Вы сейчас используете HNSW FP16 для высокой полноты</td><td>SVS LeanVec</td><td>Сравняться с FP16 по QPS/задержке или превзойти их при доле памяти — самый очевидный выигрыш по совокупной стоимости владения в наших данных.</td></tr>
<tr><td>Кросс-модальные запросы / запросы со смещённым распределением</td><td>SVS LeanVec (OOD, по умолчанию)</td><td>Раздельные проекции базы и запросов в OOD особенно полезны, когда запросы и индексируемые векторы подчиняются разным распределениям.</td></tr>
<tr><td>Максимально быстрое построение или полнота около ~95%</td><td>SVS LeanVec с выключенным OOD (ID)</td><td>Строится быстрее, чем вариант по умолчанию, с производительностью запросов, близкой к OOD, при типичной полноте.</td></tr>
<tr><td>Очень высокая полнота при очень большом масштабе (миллионы векторов, высокая размерность)</td><td>SVS LeanVec, настройте размерность LeanVec</td><td>Более щадящее снижение размерности обменивает немного памяти на пропускную способность; это единственный случай, где обычный FP16 ещё может немного выиграть.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Итоги<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Обычная история со сжатием векторных индексов такова: «жертвуйте полнотой или задержкой ради меньшего объёма памяти — выбирайте одно из двух». SVS LeanVec заметно меняет эту картину на большинстве протестированных нами нагрузок: он превосходит HNSW SQ8 при полноте 95% и ещё сильнее отрывается при повышении полноты, где пропускная способность квантованного HNSW обрывается резко вниз; при этом он остаётся быстрее HNSW FP16 при объёме памяти, близком к дешёвому концу шкалы, — а именно это определяет, насколько далеко и насколько доступно вы можете масштабироваться.</p>
<p>Если вы сегодня используете HNSW — квантованный или нет — и полнота для вас важна, SVS LeanVec заслуживает сравнительного теста на ваших собственных данных. Загляните в <a href="https://milvus.io/docs/search_with_svs_vamana.md">документацию по SVS Vamana</a>, чтобы начать, и приходите рассказать нам о результатах в <a href="https://milvus.io/community">сообщество Milvus</a> — мы читаем каждый бенчмарк, который вы нам присылаете.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Благодарности<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы хотели бы поблагодарить всех в Intel и Zilliz, кто совместно работал над интеграцией библиотеки Intel SVS в Milvus. Со стороны Intel это Андреас Хубер, Дмитрий Раздобурдин, Этан Глейзер, Игорь Конопко, Рафик Салиев и Юэ Цзяо; со стороны Zilliz — Ли Лю, Александр Гужва и все команды Knowhere и Milvus, которые интегрировали и валидировали SVS в Knowhere и Milvus.</p>
