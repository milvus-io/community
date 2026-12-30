---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS в Milvus: пересмотр компромисса между полнотой, памятью и скоростью'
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
  SVS Vamana со сжатием LeanVec превосходит HNSW SQ8 по QPS и задержке при
  полноте 95%, уверенно поднимается до полноты 98% и 99%, где HNSW SQ8 перестаёт
  справляться, и добивается этого быстрее, чем HNSW FP16, — при этом объём
  памяти позволяет держать расходы под контролем при масштабировании.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<blockquote>
<p><strong>Обновление (декабрь 2026):</strong> SVS теперь поставляется включённым по умолчанию в образах Milvus v3.0.7+ для x86-64. См. «Включение SVS» ниже.</p>
</blockquote>
<p>Каждый продакшен-векторный индекс накладывает один и тот же компромисс на время поиска: <strong>высокая полнота (recall), небольшой объём памяти и быстрые запросы</strong> — редко удаётся получить все три сразу. Поднимаешь полноту — и обычно платишь за это либо памятью (отказываешься от сжатия), либо задержкой (расширяешь окно поиска, пока пропускная способность не рухнет). И это только на этапе поиска — построение индекса само по себе стоит затрат, особенно для графовых индексов. <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">Руководство по оптимизации затрат</a> Milvus прямо описывает этот компромисс: для затрато-чувствительных нагрузок оно рекомендует <code translate="no">IVF_SQ8</code> за ~4× экономию памяти, а HNSW называет прожорливым до памяти выбором, к которому обращаются «только когда задержка важнее затрат».</p>
<p>Но многие продакшен-нагрузки <em>действительно</em> нуждаются в скорости и полноте уровня HNSW — RAG-пайплайны, агентный поиск и рекомендательные системы чувствительны к тому, чего не хватает в top-k, и всё чаще хотят поднять полноту выше ~95%, которые уверенно даёт квантованный HNSW. Обычный способ смягчить затраты HNSW на память — скалярное квантование: <code translate="no">HNSW_SQ</code> (на базе <a href="https://github.com/facebookresearch/faiss">Faiss</a>) с <code translate="no">SQ8</code> квантует каждое измерение до 8 бит, что даёт быстрый поиск с полнотой ~95% при доле памяти от полной точности. Это прагматичный высокопроизводительный базовый уровень, на котором останавливаются большинство команд, — и именно он начинает трещать, как только вам нужно больше 95% полноты.</p>
<p><strong>SVS Vamana</strong> — новый индекс в Milvus, построенный на библиотеке <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> от Intel, меняет эту расстановку. С включённым сжатием <strong>LeanVec</strong> — назовём это <strong>SVS LeanVec</strong> — его кривая зависимости полноты от QPS находится выше и HNSW SQ8, и HNSW FP16 во всём рабочем диапазоне: больше пропускная способность и ниже задержка при любой заданной полноте, причём разрыв растёт по мере повышения полноты, и всё это без затрат памяти, характерных для FP16. Он <strong>существенно сдвигает</strong> компромисс полнота/память/производительность, который большинство команд считает фиксированным.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec лидирует по пропускной способности (слева, чем выше — тем лучше) и по задержке (справа, чем ниже — тем лучше) во всём диапазоне полноты.</em></p><p>Этот пост рассказывает о том, что на самом деле делают SVS Vamana и LeanVec, почему память — это ось, которая определяет ваш счёт, а затем показывает цифры по четырём наборам данных по метрикам, которые важны в продакшене: <strong>запросы в секунду, задержка P99, время загрузки, объём памяти и то, что связывает их вместе, — пропускная способность на гигабайт.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Почему этот компромисс на самом деле — проблема стоимости<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Точность поиска, память и скорость</strong> взаимосвязаны, потому что всё сводится к стоимости. Для векторного индекса, хранящегося в памяти, именно память определяет размер счёта — то самое <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">руководство по оптимизации затрат</a> относит <strong>85–90%</strong> ваших расходов на неё, поскольку именно хранение векторов и их графа в оперативной памяти обеспечивает высокую скорость поиска. Поэтому рычаги управления просты:</p>
<ul>
<li><strong>Сильнее сжимайте</strong> → дешевле, но точность падает, если не расширять область поиска.</li>
<li><strong>Расширяйте область поиска</strong> → точность восстанавливается, но задержки и стоимость каждого запроса растут.</li>
<li><strong>Храните в полной точности</strong> → точность поиска достигается легко, но память — а вместе с ней и счёт — раздувается.</li>
</ul><p>При полноте 95% вы можете выбраться из этой ловушки с помощью HNSW SQ8. Выше 95% квантованный HNSW вынуждает вас возвращаться к хранению с полной точностью или к непрактично широким поискам. SVS LeanVec очень агрессивно сжимает <em>то, что вы перебираете</em>, сохраняя при этом <em>то, с помощью чего вы повторно ранжируете</em>, достаточно точным, чтобы восстановить точность — и делает это с квантованными векторами на всех этапах, без единой копии в полной точности. Вот как.</p><h2 id="What-Is-SVS-Vamana" class="common-anchor-header">Что такое SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>SVS Vamana строится на основе <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>графа Vamana</strong></a> — того же графа близости в памяти, который лежит в основе <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, — обрезанного так, чтобы поиск «перепрыгивал» к запросу за несколько дальних переходов, а не полз от соседа к соседу. Уже это делает его надёжным графовым индексом. А то, что делает его привлекательным для продакшена с ограниченной памятью, — это сжатие поверх него: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: снижение размерности <em>и</em> квантование вместе</h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> сжимает векторы сразу двумя способами:</p>
<ul>
<li><strong>Снижение размерности.</strong> Каждый вектор получает линейную проекцию до доли исходной размерности — половины, четверти, шестой части, какой бы вы ни задали. Граф Vamana строится и поиск выполняется по этому уменьшенному <strong>основному</strong> представлению, поэтому большинство вычислений расстояния при обходе происходят в гораздо меньшем пространстве.</li>
<li><strong>Квантование.</strong> И уменьшенные основные векторы, и полномерная <strong>вторичная</strong> копия сжимаются с помощью <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (локально-адаптивного векторного квантования) — обычно <strong>4 бита</strong> на измерение для основной структуры, которая выполняет основную работу при обходе, и <strong>8 бит</strong> на измерение для вторичной структуры, используемой для переранжирования итоговых кандидатов и восстановления точности, потерянной из-за снижения размерности. Обратите внимание: вторичная копия имеет полную размерность, но по-прежнему квантована — LeanVec никогда не хранит полноточную копию float32. Эта вторичная копия с 8 битами на измерение уже примерно в 4 раза меньше исходного эмбеддинга float32; она «высокого качества» лишь относительно агрессивно сжатой основной копии, а не полной точности.</li>
</ul>
<p>Вот ключевая идея и механизм, стоящий за каждой цифрой ниже. SQ8 сжимает каждое измерение до 8 бит, но по-прежнему ищет по <em>полномерному</em> вектору на <em>каждом шаге</em>. LeanVec ищет <em>гораздо меньший, низкоразмерный</em> вектор на каждом шаге и переранжирует небольшой набор выживших кандидатов с помощью вторичной копии полной размерности (но по-прежнему 8-битной). Меньше данных проходит через память по горячему пути, и даже этап переранжирования никогда не работает с полноточным вектором — именно поэтому он одновременно быстрее, компактнее <em>и</em> показывает высокую полноту.</p>
<p>По умолчанию LeanVec использует режим <strong>вне распределения (OOD)</strong>, который обучает <em>две</em> проекции — одну для базовых векторов, другую для запросов, — вместо единой общей проекции в более простом варианте сборки внутри распределения (ID). Эта дополнительная гибкость особенно полезна, когда запросы и индексируемые векторы имеют разные распределения (кросс-модальный случай «текст-в-изображение» — канонический пример), и она помогает и в случае одного распределения. OOD требует дополнительного времени на построение, поэтому можно переключиться на ID-сборку, когда важнее скорость построения; мы тестируем оба варианта.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Попробуйте в Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Это механизм — вот как применить его на практике. Создание индекса выглядит так же, как и любого другого индекса Milvus:</p><pre><code translate="no"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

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
<p>Во время поиска <code translate="no">search_window_size</code> управляет компромиссом между полнотой и задержкой — точно так же, как <code translate="no">ef</code> для HNSW. Кроме того, <code translate="no">search_buffer_capacity</code> должен быть не меньше <code translate="no">search_window_size</code>.</p>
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
<p>Полный справочник параметров — настройка построения графа, OOD и другие типы хранилищ (FP32, FP16, SQ8 для несжатого SVS Vamana; LVQ4x0/LVQ4x4/LVQ4x8 для LVQ-квантования без снижения размерности) — см. в <a href="https://milvus.io/docs/search_with_svs_vamana.md">документации по индексу SVS Vamana</a>.</p>
<p><strong>Включение SVS.</strong> Начиная с Milvus v3.0.7, SVS включён по умолчанию в официальных образах Milvus для Linux x86-64 (например, <code translate="no">milvusdb/milvus:v3.0.7</code>). Просто загрузите образ и создайте индекс, как показано выше. SVS не включён в образы ARM64. В более ранних версиях соберите Milvus из исходного кода с <code translate="no">make milvus USE_SVS=ON</code>.</p>
<p><strong>Выбор типа хранилища.</strong> <code translate="no">LeanVec4x8</code> — хороший выбор по умолчанию: снижение размерности плюс 4-битное/8-битное LVQ. Именно его мы тестируем в этом бенчмарке. Далее:</p>
<ul>
<li>Нужна <strong>более высокая полнота / точность</strong> (ценой некоторого увеличения памяти)? Используйте LVQ <em>без</em> снижения размерности (<code translate="no">LVQ4x8</code>) или увеличьте размерность LeanVec (суффикс <code translate="no">_N</code> в строке фабрики).</li>
<li>Нужен <strong>меньший объём памяти</strong> (ценой некоторой полноты)? Выберите более агрессивный вариант — меньшую размерность LeanVec, 4-битную вторичную (<code translate="no">LeanVec4x4</code>) или 4-битное LVQ без вторичной (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Не на Intel?</strong> Используйте <code translate="no">FP16</code> или <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">Стенд<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы протестировали SVS LeanVec (хранилище <code translate="no">LeanVec4x8</code> — 4-битное первичное и 8-битное вторичное — как с OOD, так и без него, при нескольких размерах окна поиска) в сравнении с индексом <code translate="no">HNSW_SQ</code> на основе Faiss из Milvus в обоих режимах скалярного квантования — <code translate="no">FP16</code> и <code translate="no">SQ8</code> — на четырёх комбинациях наборов данных и масштабов:</p>
<table>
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
<p>Для каждого набора данных мы перебирали параметры поиска каждого индекса в диапазоне значений полноты, получая полные кривые зависимости полноты от QPS, при <strong>k=10 и k=100</strong>. Мы измеряли <strong>время загрузки индекса</strong>, <strong>количество запросов в секунду (QPS)</strong> и <strong>задержку P99</strong> при фиксированной конкурентности — 100 клиентских потоков.</p><p>В качестве «тяжеловесного» базового варианта мы используем режим HNSW <strong>16-бит FP16</strong>, а не несжатый 32-битный FP32. FP32 хранит вдвое больше байт на вектор (≈2× памяти FP16) без выигрыша в пропускной способности поиска и с практически идентичным recall, поэтому FP16 — более сильный и экономически конкурентоспособный HNSW для сравнения — отрыв SVS по памяти от обычного FP32 HNSW был бы только больше.</p>
<p><strong>Детали настройки.</strong> В сборках SVS использовался граф Vamana с максимальной степенью 64 (окно построения 200) и размерностью LeanVec 256 (Cohere, OpenAI) / 512 (Bioasq); HNSW использовал M=32 (до <code translate="no">2M = 64</code> соседей на узел в базовом слое) и efConstruction=200 — таким образом, однослойный граф Vamana в SVS с максимальной степенью 64 соответствует связности базового слоя HNSW. Во всех индексах использовалась метрика <strong>COSINE</strong>. Мы запускали все с помощью <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus на сервере AWS <code translate="no">r8id.4xlarge</code> (16 vCPU, Intel Xeon 6, 128 ГиБ RAM, 950 ГБ NVMe SSD), под управлением клиента <code translate="no">c8i.4xlarge</code> (16 vCPU, Intel Xeon 6). Milvus 3.0 (предрелизная версия, коммит <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">Полная картина зависимости Recall–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>На рисунке во введении показан Cohere; та же закономерность сохраняется на всех четырех наборах данных и во всем диапазоне recall. Таблицы и рисунки далее приведены для k=10; мы также оценивали k=100, и это дает ту же картину — SVS LeanVec на вершине во всем диапазоне recall. Цифры SVS получены с LeanVec при включенном OOD. OOD повышает пропускную способность запросов по сравнению с более быстро строящимся внутрираспределительным (ID) вариантом — небольшое преимущество при ~95% recall, которое растет при более высоких целевых значениях (и еще сильнее на кросс-модальных данных) — в обмен на дополнительное время построения (см. Load Time). Общее сравнение сохраняется в любом случае; здесь приведены показатели с включенным OOD. Начнем с распространенной рабочей точки — около 95% recall, — на которой SVS LeanVec уже обходит HNSW SQ8, самую дешевую конфигурацию HNSW, по <strong>каждому набору данных</strong> и по <strong>обоим</strong> показателям — QPS и задержке P99:</p>
<table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th><th><strong>Выигрыш по QPS</strong></th><th><strong>Снижение задержки</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td><td>×1.40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3,637</td><td>42.93 ms</td><td><strong>6,691</strong></td><td><strong>26.54 ms</strong></td><td>×1.84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7,367</td><td>23.95 ms</td><td><strong>10,828</strong></td><td><strong>17.83 ms</strong></td><td>×1.47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3,610</td><td>42.50 ms</td><td><strong>6,595</strong></td><td><strong>26.65 ms</strong></td><td>×1.83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Все значения recall откалиброваны до 95% при k=10; число параллельных запросов = 100.</em></p>
<p><strong>Ключевые выводы:</strong></p>
<ul>
<li>До <strong>×1.84 больше QPS</strong> и <strong>до −38% задержки P99</strong> по сравнению с HNSW SQ8 при том же уровне recall 95%.</li>
<li>Наибольший выигрыш наблюдается на наборах данных с большей размерностью и большим масштабом (Bioasq 1024D, OpenAI 5M) — именно там, где стоимость перемещения полноразмерных векторов через память ощущается сильнее всего и где сокращение размерности LeanVec окупается больше всего.</li>
<li>SVS LeanVec также <strong>превосходит HNSW FP16</strong> на каждом из приведенных здесь наборов данных — несмотря на то, что FP16 хранит каждую размерность в 16 битах и не сокращает размерность вообще.</li>
</ul>
<p>Но 95% — это лишь одна точка на кривой, и <strong>преимущество SVS растет по мере повышения требований к recall.</strong> Как показывает рисунок во введении, пропускная способность SVS LeanVec плавно снижается с ростом recall, в то время как у квантованного HNSW SQ8 она резко обрывается. Цифры на Cohere-1M делают это расхождение наглядным:</p>
<table>
<thead>
<tr><th><strong>Целевой recall</strong></th><th><strong>HNSW SQ8 QPS</strong></th><th><strong>HNSW SQ8 P99</strong></th><th><strong>SVS LeanVec QPS</strong></th><th><strong>SVS LeanVec P99</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8,723</td><td>21.15 ms</td><td><strong>12,233</strong></td><td><strong>16.08 ms</strong></td></tr>
<tr><td>98%</td><td>5,266</td><td>32.44 ms</td><td><strong>10,167</strong></td><td><strong>18.45 ms</strong></td></tr>
<tr><td>99%</td><td>1,590</td><td>86.23 ms</td><td><strong>7,252</strong></td><td><strong>24.59 ms</strong></td></tr>
</tbody>
</table>
<p>Преимущество SVS <strong>вырастает с ×1.4 при 95% recall до ×1.9 при 98% и ×4.6 при 99%.</strong> При 99% пропускная способность HNSW SQ8 падает примерно до <strong>пятой части</strong> значения, которое было при 95%, а задержка P99 увеличивается более чем в <strong>четыре раза</strong> — настолько широкое окно поиска требуется для квантованных векторов, — в то время как SVS LeanVec теряет гораздо меньше.</p><p>Та же закономерность сохраняется и на других наборах данных, а на более крупных и многомерных она проявляется ещё ярче: <strong>при использованных здесь настройках поиска пропускная способность HNSW SQ8 резко падает по мере приближения к верхней границе диапазона полноты</strong>, не достигая максимальных целевых значений на OpenAI-500K, OpenAI-5M и Bioasq. OpenAI-5M демонстрирует это наглядно:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: SVS LeanVec лидирует по пропускной способности (слева) и задержке (справа) во всём диапазоне полноты; HNSW SQ8 отстаёт на всём протяжении, и HNSW FP16 сокращает разрыв только при самых высоких значениях полноты (подробнее об этом ниже).</em></p>
<p>Таким образом, <strong>HNSW FP16</strong> остаётся альтернативой с более высокой точностью — но он несёт полную стоимость памяти HNSW в 16 бит на измерение, и SVS не уступает ему или даже превосходит его и здесь:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> SVS LeanVec удерживает 7 252 QPS против 4 873 у FP16 — <strong>преимущество 49% по QPS и на 28% ниже P99 задержка</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4 523 QPS / 35,95 мс P99 против 3 868 QPS / 42,14 мс у FP16 — впереди по обоим показателям.</li>
<li><strong>OpenAI 5M, 99%:</strong> единственный случай, где FP16 выигрывает (1 186 QPS / 114,28 мс против 1 011 QPS / 131,44 мс). Агрессивное снижение размерности в 6 раз, которое мы использовали, требует широкого окна поиска при таком масштабе. SVS LeanVec предоставляет параметр LeanVec dim именно для этого — более мягкое сокращение (÷3 или ÷4 вместо ÷6) возвращает часть памяти в обмен на скорость, и это первая ручка настройки, за которую мы бы взялись здесь.</li>
</ul>
<p>Мы намеренно отмечаем это исключение: на OpenAI-5M в самой верхней части диапазона FP16 выходит вперёд — это настраиваемый параметр LeanVec dim, а не фундаментальное ограничение. Во всех остальных случаях, во всём диапазоне полноты, <strong>кривая SVS LeanVec остаётся наверху.</strong></p>
<p><strong>Bioasq — просто сложный набор данных:</strong> при использованной здесь максимальной степени графа ни один индекс не достигает полноты 0,99 — даже HNSW FP16 — но в диапазоне, который он поддерживает, SVS LeanVec по-прежнему лидирует по пропускной способности и превосходит HNSW SQ8 по полноте.</p>
<p>Эти цифры — сквозной результат всего стека SVS LeanVec — графа Vamana, снижения размерности LeanVec и встроенного уточнения с LVQ-квантованием в реализации, оптимизированной для x86, — а не попытка выделить вклад каждого компонента по отдельности. На практике важнее всего совокупный эффект, и эти цифры его отражают.</p><h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">Общая картина TCO: память и пропускная способность на ГиБ<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Скорость — лишь половина истории; вторая половина — это цена поддержания этой скорости в рабочем состоянии — и, как мы отмечали в начале, основная часть затрат приходится на память. Грубый объём памяти на вектор легко оценить (при размерности <em>d</em>): HNSW FP16 хранит ~2·<em>d</em> байт, HNSW SQ8 — ~<em>d</em>, а <code translate="no">LeanVec4x8</code> — ~<em>d</em>/4 + <em>d</em> — так что SVS должен оказаться значительно ниже FP16 и близко к SQ8. Кроме того, каждый графовый индекс хранит списки соседей для каждого узла (≈ исходящая степень × 4 байта на узел — степень Vamana, или 2·M для HNSW): затрата, не зависящая от размерности, которая важнее при малых <em>d</em> и сходит на нет при высокой размерности с умеренным M.</p><p>Вот что мы фактически измерили: <strong>резидентная память загруженного индекса при обслуживании запросов</strong> — показатель, который определяет ваши текущие затраты в Milvus, поскольку именно её каждый QueryNode удерживает в оперативной памяти, определяя, сколько векторов помещается на узел, и умножается с каждой загружаемой репликой.</p><table>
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
<p><em>Резидентная память векторного индекса, загруженного и обслуживаемого на QueryNode (метрика <code translate="no">_vector_index_</code>, сообщаемая Milvus), измеренная на тестовом хосте. Конфигурация SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, размерность LeanVec = 256 (Cohere / OpenAI) и 512 (Bioasq).</em></p><p>Одно замечание о переходном процессе: загрузка индекса в QueryNode на короткое время требует больше, чем его резидентный объём памяти, пока сегмент подгружается в память, — но эти накладные расходы пропорционально сопоставимы для всех трёх индексов, поэтому ранжирование не меняется: пиковое значение SVS LeanVec при загрузке остаётся значительно ниже, чем у HNSW FP16, что соответствует его преимуществу по объёму памяти в установившемся режиме.</p><p>На каждом наборе данных <strong>объём памяти SVS LeanVec при обслуживании составляет 57–68% от HNSW FP16</strong> — при этом пропускная способность соответствует FP16 или превосходит его на каждом уровне recall — и находится в том же диапазоне низкого потребления памяти, что и HNSW SQ8 (в пределах ~10–20% от него), самого дешёвого варианта. В этом вся суть: скорость уровня FP16 или выше при памяти, близкой к SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Пропускная способность на ГиБ: где встречаются скорость и стоимость</h3><p>Что именно даёт вам такой объём памяти, яснее всего видно, если разделить пропускную способность на него: <strong>запросов в секунду на ГиБ индекса</strong> — сколько пропускной способности даёт каждый ГиБ ОЗУ. Чем выше, тем дешевле. Вот эти показатели при 99% recall, где параметры памяти и скорости складываются:</p><table>
<thead>
<tr><th><strong>Набор данных</strong></th><th><strong>HNSW FP16 (QPS/ГиБ)</strong></th><th><strong>HNSW SQ8 (QPS/ГиБ)</strong></th><th><strong>SVS LeanVec (QPS/ГиБ)</strong></th><th><strong>SVS против FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2,866</td><td>1,639</td><td><strong>6,593</strong></td><td>×2.3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2,418</td><td><em>не достигает 99%</em></td><td><strong>4,970</strong></td><td>×2.1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>не достигает 99%</em></td><td><strong>112</strong></td><td>×1.5</td></tr>
</tbody>
</table>
<p><em>QPS/ГиБ = (QPS при полноте 99% и 100 одновременных запросах) ÷ (объем резидентной памяти индекса в ГиБ). Bioasq здесь опущен — ни один индекс не достигает на нем полноты 99% (см. примечание выше). На обоих наборах данных OpenAI SQ8 не достигает 99%.</em></p><p><strong>SVS LeanVec обеспечивает в 1.5–2.3 раза больше запросов в секунду на ГиБ, чем HNSW FP16 при полноте 99%.</strong> Этот показатель льстит SVS не из-за арифметики, а потому что SVS — единственный индекс здесь, который одновременно является <em>быстрым</em> (числитель) и <em>компактным</em> (знаменатель) при высокой полноте: FP16 быстр, но требователен к памяти; SQ8 компактен, но не достигает 99% на большинстве наборов данных. Наиболее наглядный пример — OpenAI-5M: хотя FP16 показывает там немного <em>более высокую</em> сырую производительность (QPS) (1,186 против 1,011), SVS всё равно обеспечивает примерно в 1.5 раза больше пропускной способности на ГиБ, потому что делает это в 9.0 ГиБ вместо 15.6 ГиБ.</p><h2 id="Load-Time" class="common-anchor-header">Время загрузки<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Ещё одно практическое измерение: <strong>время построения и загрузки.</strong> Поскольку LeanVec строит более компактную и сильнее сжатую структуру, SVS LeanVec также загружается быстрее, чем HNSW. А благодаря опциональному режиму OOD часть скорости построения можно обменять на более высокую производительность запросов, поэтому мы измерили оба варианта. Подробнее об отключении режима OOD для ускорения построения, когда пропускная способность запросов менее критична, см. в <a href="https://milvus.io/docs/search_with_svs_vamana.md">документации SVS Vamana</a>.</p>
<table>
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
<p><em>Общее время построения/загрузки; значения × указаны относительно HNSW FP16. Результаты запросов в остальной части этой статьи получены на сборке с OOD.</em></p>
<p>Две явные закономерности:</p>
<ul>
<li><strong>При выключенном OOD SVS LeanVec загружается на 22–39% быстрее, чем HNSW, на всех протестированных наборах данных</strong> — это прямой результат построения более компактной структуры с меньшей размерностью и более агрессивным квантованием.</li>
<li><strong>При включённом OOD картина неоднородна</strong> — от примерно паритета с HNSW (OpenAI-5M) до заметно большего времени на Bioasq (примерно 1,9× времени построения HNSW FP16). OOD добавляет дополнительную работу на этапе построения, чтобы улучшить представление и ускорить запросы, — это реальный компромисс.</li>
</ul><p>Итог — выбор между двумя сборками LeanVec: <strong>LeanVec ID строится значительно быстрее HNSW и обеспечивает пропускную способность запросов, близкую к OOD, при стандартном (~95%) recall</strong>, тогда как <strong>OOD тратит больше времени на построение, чтобы вырваться вперёд по запросам — особенно на самых высоких целевых значениях recall.</strong> Выбирайте ID, когда важна скорость построения или целевой recall умеренный; выбирайте OOD, когда хотите максимальную пропускную способность запросов при высоком recall.</p><h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Какой индекс вам на самом деле стоит использовать?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Ваша ситуация</strong></th><th><strong>Используйте это</strong></th><th><strong>Почему</strong></th></tr>
</thead>
<tbody>
<tr><td>Достаточно ~95% recall, самый жёсткий бюджет памяти</td><td>SVS LeanVec <em>или</em> HNSW SQ8</td><td>Оба дешёвые; SVS даёт больше QPS и меньшую задержку при том же recall и оставляет возможность повысить recall позже без изменения архитектуры.</td></tr>
<tr><td>Вам нужен recall 98–99%</td><td>SVS LeanVec</td><td>HNSW SQ8 либо резко теряет пропускную способность, либо вообще не может откалиброваться под целевое значение; SVS остаётся быстрым и достигает его.</td></tr>
<tr><td>Вы сейчас используете HNSW FP16 для высокого recall</td><td>SVS LeanVec</td><td>Соответствует или превосходит FP16 по QPS/задержке при доле памяти — самый очевидный выигрыш по совокупной стоимости владения (TCO) в наших данных.</td></tr>
<tr><td>Кросс-модальные / запросы со смещённым распределением</td><td>SVS LeanVec (OOD, по умолчанию)</td><td>Отдельные проекции базы и запросов в OOD особенно полезны, когда запросы и индексируемые векторы следуют разным распределениям.</td></tr>
<tr><td>Самые быстрые построения индекса или recall около ~95%</td><td>SVS LeanVec с выключенным OOD (ID)</td><td>Строится быстрее, чем по умолчанию, с производительностью запросов, близкой к OOD, при обычном recall.</td></tr>
<tr><td>Очень высокий recall при очень большом масштабе (multi-M, high-D)</td><td>SVS LeanVec, настройте размерность LeanVec</td><td>Более мягкое снижение размерности немного возвращает памяти ради пропускной способности; единственное место, где исходный FP16 всё ещё может вырваться вперёд.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Заключение<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Обычная история со сжатием векторных индексов звучит так: «жертвуйте либо recall, либо задержкой ради меньшего объёма памяти — выбирайте два из трёх». SVS LeanVec заметно меняет эту картину на большинстве протестированных нами нагрузок: он превосходит HNSW SQ8 при 95% recall и уходит всё дальше вперёд по мере повышения recall, где пропускная способность квантованного HNSW резко падает — при этом он остаётся быстрее HNSW FP16 при объёме памяти, близком к нижней границе шкалы, а именно это определяет, насколько далеко и дёшево вы можете масштабироваться.</p>
<p>Если вы сегодня используете HNSW — квантованный или нет — и вам важен recall, SVS LeanVec стоит проверить бок о бок на собственных данных. Начните с <a href="https://milvus.io/docs/search_with_svs_vamana.md">документации SVS Vamana</a> и расскажите нам о результатах в <a href="https://milvus.io/community">сообществе Milvus</a> — мы читаем каждый ваш бенчмарк.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Благодарности<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Мы хотели бы поблагодарить всех в Intel и Zilliz, кто совместно работал над интеграцией библиотеки Intel SVS в Milvus. Со стороны Intel это Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev и Yue Jiao; со стороны Zilliz — Li Liu, Alexandr Guzhva и все команды Knowhere и Milvus, которые интегрировали и проверили SVS в Knowhere и Milvus.</p>
