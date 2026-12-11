---
id: blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
title: 'SVS no Milvus: Redefinindo o Trade-off entre Recall, Memória e Velocidade'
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
  SVS Vamana com compressão LeanVec supera HNSW SQ8 em QPS e latência com 95% de
  recall, continua subindo para 98% e 99% de recall onde HNSW SQ8 desaba, e
  chega lá mais rápido que HNSW FP16 — com um footprint de memória que mantém
  sua conta sob controle em escala.
origin: >-
  https://milvus.io/blog/blog-svs-in-milvus-reshaping-the-recallmemoryspeed-trade-off.md
---
<p>Todo índice vetorial de produção impõe o mesmo trade-off no momento da busca: <strong>alta revocação (recall), baixo consumo de memória e consultas rápidas</strong> — raramente você consegue os três ao mesmo tempo. Se você aumentar a revocação, normalmente paga por isso, em memória (abrindo mão da compressão) ou em latência (alargando a janela de busca até a taxa de transferência colapsar). E isso é só no momento da busca — construir o índice é um custo à parte, especialmente para índices de grafo. O <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guia de otimização de custos</a> da Milvus expõe o trade-off claramente: para cargas de trabalho sensíveis a custo, ele recomenda <code translate="no">IVF_SQ8</code> por suas economias de memória de ~4×, e aponta HNSW como a opção que consome muita memória e que você escolhe “apenas quando a latência importa mais que o custo”.</p>
<p>Mas muitas cargas de trabalho de produção <em>realmente</em> precisam de velocidade e revocação da classe HNSW — pipelines de RAG, retrieval agêntico e sistemas de recomendação são todos sensíveis ao que falta no top-k, e cada vez mais querem empurrar a revocação além dos ~95% que o HNSW quantizado entrega confortavelmente. A maneira usual de amenizar o custo de memória do HNSW é a quantização escalar: <code translate="no">HNSW_SQ</code> (baseado no <a href="https://github.com/facebookresearch/faiss">Faiss</a>) com <code translate="no">SQ8</code> quantiza cada dimensão para 8 bits, o que proporciona uma busca rápida com revocação de ~95% usando uma fração da memória de precisão total. Essa é a base pragmática de alto desempenho que a maioria dos times adota — e é justamente a que começa a rachar quando você precisa de mais de 95% de revocação.</p>
<p><strong>SVS Vamana</strong>, um novo índice no Milvus construído sobre a biblioteca <a href="https://github.com/intel/ScalableVectorSearch">Scalable Vector Search (SVS)</a> da Intel, muda esse cálculo. Com a compressão <strong>LeanVec</strong> habilitada — vamos chamá-la de <strong>SVS LeanVec</strong> — sua curva de revocação versus QPS fica acima tanto do HNSW SQ8 quanto do HNSW FP16 em toda a faixa operacional — maior taxa de transferência e menor latência em qualquer nível de revocação, com a vantagem aumentando conforme você eleva a revocação, tudo isso mantendo distância do custo de memória do FP16. Isso <strong>muda significativamente</strong> o trade-off entre revocação, memória e desempenho que a maioria dos times trata como fixo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_1_a8fdb2d877.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Cohere-1M, k=10: SVS LeanVec lidera em taxa de transferência (à esquerda, quanto maior melhor) e em latência (à direita, quanto menor melhor) em toda a faixa de revocação.</em></p>
<p>Este post explica o que SVS Vamana e LeanVec realmente fazem, por que a memória é o eixo que decide sua conta, e mostra os números em quatro conjuntos de dados nas métricas que importam em produção: <strong>consultas por segundo, latência P99, tempo de carregamento, pegada de memória e a métrica que une tudo isso, taxa de transferência por gigabyte.</strong></p>
<h2 id="Why-This-Trade-off-Is-Really-a-Cost-Problem" class="common-anchor-header">Por que esse trade-off é realmente um problema de custo<button data-href="#Why-This-Trade-off-Is-Really-a-Cost-Problem" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Revocação, memória e velocidade</strong> estão entrelaçadas porque tudo se resume a custo. Para um índice vetorial em memória, é na memória que a conta pesa — o mesmo <a href="https://milvus.io/blog/how-to-cut-vector-database-costs-by-up-to-80-a-practical-milvus-optimization-guide.md">guia de otimização de custos</a> atribui <strong>85–90%</strong> do seu gasto a ela, já que manter os vetores e seus grafos residentes na RAM é o que torna a busca rápida. Então as alavancas são simples:</p>
<ul>
<li><strong>Comprimir mais</strong> → mais barato, mas a revocação cai a menos que você alargue a busca.</li>
<li><strong>Alargar a busca</strong> → a revocação se recupera, mas a latência e o custo por consulta sobem.</li>
<li><strong>Armazenar em precisão total</strong> → a revocação fica fácil, mas a memória — e a conta — dispara.</li>
</ul>
<p>Com 95% de revocação, você consegue escapar dessa armadilha com HNSW SQ8. Acima de 95%, o HNSW quantizado empurra você de volta para o armazenamento em precisão total ou para buscas impraticavelmente largas. O SVS LeanVec comprime <em>aquilo que você percorre</em> de forma muito agressiva, mantendo <em>aquilo que você reordena</em> fiel o suficiente para recuperar a precisão — e faz isso com vetores quantizados do início ao fim, nunca com uma cópia em precisão total. Veja como.</p>
<h2 id="What-Is-SVS-Vamana" class="common-anchor-header">O que é o SVS Vamana?<button data-href="#What-Is-SVS-Vamana" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O SVS Vamana é construído sobre um <a href="https://papers.nips.cc/paper_files/paper/2019/file/09853c7fb1d3f8ee67a61b6bf4a7f8e6-Paper.pdf"><strong>grafo Vamana</strong></a> — o mesmo grafo de proximidade em memória por trás do <a href="https://milvus.io/docs/diskann.md">DiskANN</a>, podado para que a busca “salte” em direção à consulta em poucos saltos de longo alcance, em vez de rastejar de vizinho a vizinho. Isso por si só já o torna um índice de grafo sólido. O que o torna atraente para produção com restrição de memória é a compressão aplicada por cima: <strong>LeanVec</strong>.</p>
<h3 id="LeanVec-dimensionality-reduction-and-quantization-together" class="common-anchor-header">LeanVec: redução de dimensionalidade <em>e</em> quantização, juntas<button data-href="#LeanVec-dimensionality-reduction-and-quantization-together" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><a href="https://openreview.net/forum?id=wczqrpOrIc">LeanVec</a> comprime vetores de duas maneiras ao mesmo tempo:</p>
<ul>
<li><strong>Redução de dimensionalidade.</strong> Cada vetor passa por uma projeção linear que reduz sua dimensionalidade original a uma fração — metade, um quarto, um sexto, o que você configurar. O grafo Vamana é construído e pesquisado sobre essa representação <strong>primária</strong> reduzida, então a maioria dos cálculos de distância durante o percurso acontece em um espaço muito menor.</li>
<li><strong>Quantização.</strong> Tanto os vetores primários reduzidos quanto uma cópia <strong>secundária</strong> em dimensionalidade completa são comprimidos com <a href="https://vldb.org/pvldb/volumes/16/paper/Similarity%20search%20in%20the%20blink%20of%20an%20eye%20with%20compressed%20indices">LVQ</a> (Locally-adaptive Vector Quantization — Quantização Vetorial Localmente Adaptativa) — tipicamente <strong>4 bits</strong> por dimensão para a estrutura primária que faz o trabalho pesado durante o percurso, e <strong>8 bits</strong> por dimensão para a estrutura secundária usada para reordenar os candidatos finais e recuperar a precisão perdida com a redução de dimensionalidade. Observe que a cópia secundária é <em>de dimensionalidade completa mas ainda quantizada</em> — o LeanVec nunca mantém uma cópia float32 em precisão total. Essa cópia secundária de 8 bits por dimensão já é ~4× menor que o embedding float32 original; ela é “de alta fidelidade” apenas em relação à primária agressivamente comprimida, não à precisão total.</li>
</ul>
<p>Esta é a intuição central, o mecanismo por trás de cada número abaixo. O SQ8 reduz cada dimensão para 8 bits, mas ainda busca o vetor <em>em dimensionalidade completa</em> em <em>cada salto</em>. O LeanVec busca um vetor <em>muito menor, de dimensionalidade mais baixa</em> em cada salto, e reordena o pequeno conjunto de candidatos sobreviventes contra a cópia secundária de dimensionalidade completa (mas ainda com 8 bits). Menos dados passando pela memória no caminho crítico, e até mesmo a etapa de reordenação nunca toca um vetor em precisão total — é assim que ele é simultaneamente mais rápido, menor <em>e</em> alto na curva de revocação.</p>
<p>Por padrão, o LeanVec usa um modo <strong>fora da distribuição (OOD)</strong> que aprende <em>duas</em> projeções — uma para os vetores base, outra para as consultas — em vez da única projeção compartilhada do modo mais simples dentro da distribuição (ID). Essa flexibilidade extra brilha quando consultas e vetores indexados seguem distribuições diferentes (o caso canônico é texto-para-imagem multimodal), e também ajuda no caso dentro da distribuição. O OOD custa um tempo extra de construção, então você pode alternar para o modo ID quando a velocidade de construção for mais importante; nós avaliamos ambos.</p>
<pre><code translate="no">Hardware note: LVQ <span class="hljs-keyword">and</span> LeanVec compression run <span class="hljs-keyword">on</span> any Intel CPU, <span class="hljs-keyword">and</span> are much faster <span class="hljs-keyword">with</span> AVX<span class="hljs-number">-512</span> — recommended <span class="hljs-keyword">for</span> best performance, which currently requires a <span class="hljs-number">2</span>nd-<span class="hljs-function">gen Xeon <span class="hljs-keyword">or</span> <span class="hljs-title">newer</span> (<span class="hljs-params">we used Xeon <span class="hljs-number">6</span></span>). SVS Vamana itself isn't Intel-only: its FP32, FP16, <span class="hljs-keyword">and</span> SQ8 storage kinds run <span class="hljs-title">anywhere</span> (<span class="hljs-params">SQ8 here <span class="hljs-keyword">is</span> plain <span class="hljs-number">8</span>-bit scalar quantization</span>), so you can build the Vamana graph <span class="hljs-keyword">on</span> any platform <span class="hljs-keyword">and</span> <span class="hljs-keyword">add</span> LVQ/LeanVec <span class="hljs-keyword">on</span> Intel. All results here use SVS LeanVec.
</span><button class="copy-code-btn"></button></code></pre>
<h2 id="Trying-It-in-Milvus" class="common-anchor-header">Testando no Milvus<button data-href="#Trying-It-in-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Esse é o mecanismo — veja como colocá-lo em prática. A criação do índice é igual a qualquer outro índice do Milvus:</p>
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
<p>No momento da busca, <code translate="no">search_window_size</code> controla o trade-off entre revocação e latência, exatamente como <code translate="no">ef</code> faz para HNSW. Além disso, <code translate="no">search_buffer_capacity</code> deve ser pelo menos <code translate="no">search_window_size</code>.</p>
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
<p>Consulte a <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentação do índice SVS Vamana</a> para a referência completa de parâmetros — ajuste de construção do grafo, OOD e os outros tipos de armazenamento (FP32, FP16, SQ8 para SVS Vamana sem compressão; LVQ4x0/LVQ4x4/LVQ4x8 para quantização LVQ sem redução de dimensionalidade).</p>
<p><strong>Habilitando o SVS.</strong> O suporte a SVS não está habilitado nas imagens padrão do Milvus, então compile o Milvus a partir do código-fonte com <code translate="no">make</code> <code translate="no">milvus USE_SVS=ON</code> para testá-lo.</p>
<p><strong>Escolhendo um tipo de armazenamento.</strong> <code translate="no">LeanVec4x8</code> é uma boa opção padrão — redução de dimensionalidade mais LVQ de 4 bits/8 bits — e é o que avaliamos aqui. A partir daí:</p>
<ul>
<li>Quer <strong>mais revocação / maior fidelidade</strong> (com algum custo de memória)? Use LVQ <em>sem</em> redução de dimensionalidade (<code translate="no">LVQ4x8</code>), ou aumente a dimensão do LeanVec (o sufixo <code translate="no">_N</code> na string da factory).</li>
<li>Quer uma <strong>pegada menor</strong> (com algum custo de revocação)? Seja mais agressivo — uma dimensão LeanVec menor, um secundário de 4 bits (<code translate="no">LeanVec4x4</code>), ou um LVQ de 4 bits sem secundário (<code translate="no">LVQ4x0</code>).</li>
<li><strong>Não está na Intel?</strong> Use <code translate="no">FP16</code> ou <code translate="no">SQ8</code>.</li>
</ul>
<h2 id="The-Setup" class="common-anchor-header">A Configuração<button data-href="#The-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Avaliamos o SVS LeanVec (armazenamento <code translate="no">LeanVec4x8</code> — primário de 4 bits, secundário de 8 bits — com e sem OOD, em vários tamanhos de janela de busca) contra o índice <code translate="no">HNSW_SQ</code> do Milvus baseado no Faiss, em seus dois modos de armazenamento com quantização escalar, <code translate="no">FP16</code> e <code translate="no">SQ8</code>, em quatro combinações de conjunto de dados/escala:</p><table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>Dimensões</strong></th><th><strong>Vetores</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere</td><td>768</td><td>1M</td></tr>
<tr><td>Bioasq</td><td>1024</td><td>1M</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>500K</td></tr>
<tr><td>OpenAI</td><td>1536</td><td>5M</td></tr>
</tbody>
</table>
<p>Para cada dataset, percorremos os parâmetros de busca de cada índice em uma faixa de valores de recall — traçando as curvas completas de recall versus QPS — tanto para k=10 quanto para k=100. Medimos o tempo de carregamento do índice, as consultas por segundo (QPS) e a latência P99, com uma concorrência fixa de 100 threads de cliente.</p>
<p>Usamos o modo FP16 de 16 bits do HNSW como a linha de base mais pesada, em vez do FP32 de 32 bits sem compressão. O FP32 armazena o dobro de bytes por vetor (≈2× a memória do FP16), sem benefício de throughput de busca e com recall essencialmente idêntico. Portanto, o FP16 é a opção de HNSW mais forte e mais competitiva em custo para comparação — a vantagem de memória do SVS sobre o HNSW FP32 puro seria ainda maior.</p>
<p><strong>Detalhes da configuração.</strong> As construções do SVS usaram um grafo Vamana com grau máximo de 64 (janela de construção 200) e uma dimensão LeanVec de 256 (Cohere, OpenAI) / 512 (Bioasq); o HNSW usou M=32 (até <code translate="no">2M = 64</code> vizinhos por nó em sua camada base) e efConstruction=200 — portanto, o grafo Vamana de camada única do SVS com grau máximo 64 corresponde à conectividade da camada base do HNSW. Todos os índices usaram a métrica <strong>COSINE</strong>. Executamos tudo com o <a href="https://github.com/zilliztech/VectorDBBench">VectorDBBench</a>: Milvus em um servidor AWS <code translate="no">r8id.4xlarge</code> (16 vCPUs, Intel Xeon 6, 128 GiB de RAM, 950 GB NVMe SSD), dirigido por um cliente <code translate="no">c8i.4xlarge</code> (16 vCPUs, Intel Xeon 6). Milvus 3.0 (pré-lançamento, commit <code translate="no">67c0a23f5a</code>).</p>
<h2 id="The-Full-Recall–QPS-Picture" class="common-anchor-header">O Quadro Completo de Recall–QPS<button data-href="#The-Full-Recall–QPS-Picture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A figura na introdução é a do Cohere; o mesmo padrão se mantém em todos os quatro datasets e em toda a faixa de recall. As tabelas e figuras a seguir são para k=10; também avaliamos k=100, que conta a mesma história — SVS LeanVec no topo em toda a faixa de recall. Os números do SVS usam LeanVec com OOD ativado. O OOD melhora o throughput de consultas em comparação com a variante mais rápida de construir, in-distribution (ID) — uma pequena vantagem em ~95% de recall que aumenta em alvos mais altos (e ainda mais em dados cross-modais) — em troca de mais tempo de construção (veja Tempo de Carregamento). A comparação geral se mantém de qualquer forma; as margens aqui são com OOD ativado. Comece em um ponto operacional comum — cerca de 95% de recall — onde o SVS LeanVec já supera o HNSW SQ8, a configuração mais barata do HNSW, em <strong>todos os datasets</strong>, tanto em QPS quanto em latência P99:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>QPS do HNSW SQ8</strong></th><th><strong>P99 do HNSW SQ8</strong></th><th><strong>QPS do SVS LeanVec</strong></th><th><strong>P99 do SVS LeanVec</strong></th><th><strong>Ganho de QPS</strong></th><th><strong>Redução de latência</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>8.723</td><td>21,15 ms</td><td><strong>12.233</strong></td><td><strong>16,08 ms</strong></td><td>×1,40</td><td>−24%</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>3.637</td><td>42,93 ms</td><td><strong>6.691</strong></td><td><strong>26,54 ms</strong></td><td>×1,84</td><td>−38%</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>7.367</td><td>23,95 ms</td><td><strong>10.828</strong></td><td><strong>17,83 ms</strong></td><td>×1,47</td><td>−26%</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>3.610</td><td>42,50 ms</td><td><strong>6.595</strong></td><td><strong>26,65 ms</strong></td><td>×1,83</td><td>−37%</td></tr>
</tbody>
</table>
<p><em>Todos os valores de recall foram calibrados para 95% em k=10; concorrência = 100.</em></p>
<p><strong>Principais descobertas:</strong></p>
<ul>
<li>Até <strong>×1,84 mais QPS</strong> e <strong>até −38% de latência P99</strong> em relação ao HNSW SQ8, com o mesmo recall de 95%.</li>
<li>Os ganhos são maiores nos datasets de maior dimensionalidade e maior escala (Bioasq 1024D, OpenAI 5M) — exatamente onde o custo de mover vetores de dimensionalidade completa pela memória pesa mais, e exatamente onde a redução de dimensionalidade do LeanVec mais compensa.</li>
<li>O SVS LeanVec também <strong>superou o HNSW FP16</strong> em todos os datasets aqui — apesar de o FP16 armazenar cada dimensão com 16 bits e nenhuma redução de dimensionalidade.</li>
</ul>
<p>Mas 95% é apenas um ponto na curva — e <strong>a vantagem do SVS cresce à medida que você exige recall mais alto.</strong> Como mostra a figura da introdução, o throughput do SVS LeanVec diminui suavemente conforme o recall aumenta, enquanto o do HNSW SQ8 quantizado despenca. Os números do Cohere-1M tornam a divergência concreta:</p>
<table>
<thead>
<tr><th><strong>Alvo de recall</strong></th><th><strong>QPS do HNSW SQ8</strong></th><th><strong>P99 do HNSW SQ8</strong></th><th><strong>QPS do SVS LeanVec</strong></th><th><strong>P99 do SVS LeanVec</strong></th></tr>
</thead>
<tbody>
<tr><td>95%</td><td>8.723</td><td>21,15 ms</td><td><strong>12.233</strong></td><td><strong>16,08 ms</strong></td></tr>
<tr><td>98%</td><td>5.266</td><td>32,44 ms</td><td><strong>10.167</strong></td><td><strong>18,45 ms</strong></td></tr>
<tr><td>99%</td><td>1.590</td><td>86,23 ms</td><td><strong>7.252</strong></td><td><strong>24,59 ms</strong></td></tr>
</tbody>
</table>
<p>A vantagem do SVS <strong>cresce de ×1,4 com 95% de recall para ×1,9 com 98% e ×4,6 com 99%.</strong> A 99%, o throughput do HNSW SQ8 caiu para cerca de um <strong>quinto</strong> do valor a 95%, e sua latência P99 mais do que <strong>quadruplicou</strong> — a janela de busca que ele precisa em vetores quantizados é tão ampla assim — enquanto o SVS LeanVec perdeu muito menos.</p>
<p>O mesmo padrão se mantém em todos os datasets, e nos maiores e com maior dimensionalidade é ainda mais acentuado: <strong>com as configurações de busca usadas aqui, o throughput do HNSW SQ8 colapsa ao se aproximar do topo da faixa de recall</strong>, estagnando abaixo dos alvos mais altos em OpenAI-500K, OpenAI-5M e Bioasq. O OpenAI-5M mostra isso claramente:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/blog_svs_in_milvus_reshaping_the_recallmemoryspeed_trade_off_md_2_eecf1e3583.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>OpenAI-5M (1536D, 5M), k=10: o SVS LeanVec lidera em throughput (esquerda) e latência (direita) em toda a faixa de recall; o HNSW SQ8 fica atrás ao longo de toda a faixa, e o HNSW FP16 só fecha a lacuna nos recalls mais altos (mais sobre isso abaixo).</em></p>
<p>Isso deixa o <strong>HNSW FP16</strong> como a alternativa de maior fidelidade — mas ele carrega o custo de memória completo de 16 bits por dimensão do HNSW, e o SVS o iguala ou o supera mesmo nesse cenário:</p>
<ul>
<li><strong>Cohere 1M, 99%:</strong> o SVS LeanVec registra 7.252 QPS contra 4.873 do FP16 — uma <strong>vantagem de 49% em QPS e 28% menor latência P99</strong>.</li>
<li><strong>OpenAI 500K, 99%:</strong> SVS LeanVec 4.523 QPS / 35,95 ms de P99 contra FP16 3.868 QPS / 42,14 ms — à frente em ambos.</li>
<li><strong>OpenAI 5M, 99%:</strong> o único caso em que o FP16 vence (1.186 QPS / 114,28 ms contra 1.011 QPS / 131,44 ms). A agressiva redução de dimensionalidade de 6× que usamos exige uma janela de busca ampla nessa escala. O SVS LeanVec expõe a dimensão LeanVec exatamente para isso — uma redução mais suave (÷3 ou ÷4 em vez de ÷6) troca um pouco de memória por velocidade, e é o primeiro ajuste que usaríamos aqui.</li>
</ul>
<p>Sinalizamos essa única exceção deliberadamente: no OpenAI-5M, no topo da faixa, o FP16 fica um pouco à frente — um controle ajustável da dimensão LeanVec, não um limite fundamental. Em todos os outros lugares, em toda a faixa de recall, <strong>a curva do SVS LeanVec permanece no topo.</strong></p>
<p><strong>Bioasq é simplesmente um dataset difícil:</strong> com o grau máximo de grafo usado aqui, nenhum índice atinge recall 0,99 — nem mesmo o HNSW FP16 — mas em toda a faixa que ele suporta, o SVS LeanVec ainda lidera em throughput e alcança um recall mais alto que o HNSW SQ8.</p>
<p>Esses números são o resultado de ponta a ponta da stack completa do SVS LeanVec — o grafo Vamana, a redução de dimensionalidade LeanVec e o refinamento integrado com quantização LVQ, em uma implementação otimizada para x86 — não uma tentativa de isolar o quanto cada parte contribui. O que importa na prática é o efeito combinado, e esses números refletem isso.</p>
<h2 id="The-TCO-Picture-Memory-and-Throughput-per-GiB" class="common-anchor-header">O Panorama do TCO: Memória e Throughput por GiB<button data-href="#The-TCO-Picture-Memory-and-Throughput-per-GiB" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Velocidade é metade da história; a outra metade é o custo para manter essa velocidade online — e, como observamos no início, é na memória que vai a maior parte da conta. O footprint aproximado por vetor é fácil de calcular (com dimensionalidade <em>d</em>): o HNSW FP16 armazena cerca de 2·<em>d</em> bytes, o HNSW SQ8 cerca de <em>d</em>, e o <code translate="no">LeanVec4x8</code> cerca de <em>d</em>/4 + <em>d</em> — portanto, o SVS deve ficar bem abaixo do FP16 e perto do SQ8. Além disso, cada índice de grafo armazena listas de vizinhos por nó (≈ grau de saída × 4 bytes/nó — o grau do Vamana, ou 2·M para HNSW): um custo independente de dimensionalidade que importa mais para <em>d</em> baixo e desaparece em dimensionalidade alta com M modesto.</p>
<p>Aqui está o que realmente medimos: a <strong>memória residente do índice carregado durante o atendimento de consultas</strong> — o número que define seu custo contínuo no Milvus, pois é o que cada QueryNode mantém na RAM, determinando quantos vetores cabem por nó e multiplicando a cada réplica que você carrega.</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (LeanVec4x8)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>1,7 GiB</td><td>0,97 GiB</td><td><strong>1,1 GiB</strong></td><td>×0,65</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>2,2 GiB</td><td>1,2 GiB</td><td><strong>1,5 GiB</strong></td><td>×0,68</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>1,6 GiB</td><td>0,84 GiB</td><td><strong>0,91 GiB</strong></td><td>×0,57</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>15,6 GiB</td><td>8,4 GiB</td><td><strong>9,0 GiB</strong></td><td>×0,58</td></tr>
</tbody>
</table>
<p><em>Memória residente do índice vetorial carregado e em serviço no QueryNode (métrica</em> <code translate="no">_vector_index_</code> <em>relatada pelo Milvus), medida no host do benchmark. Configuração do SVS:</em> <code translate="no">_LeanVec4x8_</code><em>, dimensão LeanVec = 256 (Cohere / OpenAI) e 512 (Bioasq).</em></p>
<p>Uma nota sobre o transitório: carregar um índice em um QueryNode exige brevemente mais do que seu footprint residente enquanto o segmento é trazido para a memória — mas essa sobrecarga é proporcionalmente semelhante entre os três índices, então a classificação não muda: o pico do SVS LeanVec durante o carregamento permanece bem abaixo do pico do HNSW FP16, mantendo sua vantagem de footprint em regime estável.</p>
<p>Em todos os datasets, <strong>o footprint em serviço do SVS LeanVec é 57–68% do footprint do HNSW FP16</strong> — enquanto iguala ou supera o FP16 em throughput em todos os níveis de recall — e fica no mesmo regime de baixa memória que o HNSW SQ8 (dentro de ~10–20% dele), a opção mais barata. Esse é o ponto central: velocidade de classe FP16 ou melhor com memória próxima à do SQ8.</p>
<h3 id="Throughput-per-GiB-where-speed-and-cost-meet" class="common-anchor-header">Throughput por GiB: onde velocidade e custo se encontram</h3><p>O que esse footprint realmente compra fica mais claro quando você divide o throughput por ele: <strong>consultas por segundo por GiB de índice</strong> — quanto throughput cada GiB de RAM compra para você. Quanto maior, mais barato. Aqui está a 99% de recall, onde memória e velocidade se somam:</p>
<table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16 (QPS/GiB)</strong></th><th><strong>HNSW SQ8 (QPS/GiB)</strong></th><th><strong>SVS LeanVec (QPS/GiB)</strong></th><th><strong>SVS vs. FP16</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>2.866</td><td>1.639</td><td><strong>6.593</strong></td><td>×2,3</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>2.418</td><td><em>estagna abaixo de 99%</em></td><td><strong>4.970</strong></td><td>×2,1</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>76</td><td><em>estagna abaixo de 99%</em></td><td><strong>112</strong></td><td>×1,5</td></tr>
</tbody>
</table>
<p><em>QPS/GiB = (QPS com 99% de recall, concorrência 100) ÷ (memória residente do índice em GiB). Bioasq foi omitido aqui — nenhum índice atinge 99% de recall nele (veja a nota acima). O SQ8 estagna abaixo de 99% nos dois datasets da OpenAI.</em></p>
<p><strong>O SVS LeanVec entrega 1,5–2,3× mais consultas por segundo por GiB do que o HNSW FP16 com 99% de recall.</strong> A métrica favorece o SVS não por aritmética, mas porque o SVS é o único índice aqui que é simultaneamente <em>rápido</em> (numerador) e <em>compacto</em> (denominador) em recall alto — o FP16 é rápido, mas consome muita memória; o SQ8 é compacto, mas não alcança 99% na maioria dos datasets. A ilustração mais clara é o OpenAI-5M: embora o FP16 registre QPS bruto ligeiramente <em>maior</em> lá (1.186 vs 1.011), o SVS ainda entrega cerca de 1,5× mais throughput por GiB, porque o faz em 9,0 GiB em vez de 15,6 GiB.</p>
<h2 id="Load-Time" class="common-anchor-header">Tempo de Carregamento<button data-href="#Load-Time" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Mais uma dimensão prática: <strong>tempo de construção e carregamento.</strong> Como o LeanVec constrói uma estrutura menor e mais comprimida, o SVS LeanVec também carrega mais rápido que o HNSW — e seu modo opcional OOD permite trocar parte dessa velocidade de construção por melhor desempenho de consultas, então medimos ambas as configurações. Confira a <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentação do SVS Vamana</a> para obter detalhes sobre como desativar o modo OOD para acelerar a construção quando o throughput de consultas for menos crítico.</p><table>
<thead>
<tr><th><strong>Dataset</strong></th><th><strong>HNSW FP16</strong></th><th><strong>HNSW SQ8</strong></th><th><strong>SVS LeanVec (no OOD)</strong></th><th><strong>SVS LeanVec OOD</strong></th></tr>
</thead>
<tbody>
<tr><td>Cohere 1M (768D)</td><td>740 s</td><td>740 s</td><td><strong>521 s</strong> (×0.70)</td><td>716 s (×0.97)</td></tr>
<tr><td>Bioasq 1M (1024D)</td><td>791 s</td><td>831 s</td><td><strong>620 s</strong> (×0.78)</td><td>1,532 s (×1.94)</td></tr>
<tr><td>OpenAI 500K (1536D)</td><td>621 s</td><td>621 s</td><td><strong>390 s</strong> (×0.63)</td><td>658 s (×1.06)</td></tr>
<tr><td>OpenAI 5M (1536D)</td><td>6,270 s</td><td>7,650 s</td><td><strong>3,811 s</strong> (×0.61)</td><td>6,326 s (×1.01)</td></tr>
</tbody>
</table>
<p><em>Tempo total de construção/carga; os valores × são relativos ao HNSW FP16. Os resultados de consulta apresentados nas demais partes deste artigo usam a build OOD.</em></p>
<p>Dois padrões claros:</p>
<ul>
<li><strong>Com o OOD desativado, o SVS LeanVec carrega 22–39% mais rápido que o HNSW em todos os datasets que testamos</strong> — o benefício direto de construir uma estrutura menor, de menor dimensionalidade e com quantização mais agressiva.</li>
<li><strong>Com o OOD ativado, o cenário é variado</strong> — desde aproximadamente empatado com o HNSW (OpenAI-5M) até bem acima dele no Bioasq (~1,9× o tempo de construção do HNSW FP16). O OOD adiciona trabalho no momento da construção para melhorar a representação e acelerar as consultas — uma troca real.</li>
</ul>
<p>A conclusão é que há uma escolha entre as duas builds do LeanVec: <strong>a LeanVec ID constrói muito mais rápido que o HNSW e entrega uma vazão de consultas próxima à do OOD com recall convencional (~95%)</strong>, enquanto <strong>o OOD gasta mais tempo de construção para se destacar ainda mais nas consultas — cada vez mais conforme os alvos de recall aumentam.</strong> Recorra à ID quando o tempo de construção importa ou os alvos de recall são moderados; recorra ao OOD quando você quer a máxima vazão de consultas com recall alto.</p>
<h2 id="Which-Index-Should-You-Actually-Use" class="common-anchor-header">Qual Índice Você Deve Usar Na Prática?<button data-href="#Which-Index-Should-You-Actually-Use" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Sua situação</strong></th><th><strong>Use este</strong></th><th><strong>Por quê</strong></th></tr>
</thead>
<tbody>
<tr><td>Recall de ~95% é suficiente, orçamento de memória mais restrito</td><td>SVS LeanVec <em>ou</em> HNSW SQ8</td><td>Ambos são econômicos; o SVS oferece mais QPS e menor latência com o mesmo recall e deixa espaço para aumentar o recall depois sem reestruturar a arquitetura.</td></tr>
<tr><td>Você precisa de recall de 98–99%</td><td>SVS LeanVec</td><td>O HNSW SQ8 ou colapsa em vazão ou não consegue calibrar para o alvo; o SVS continua rápido e chega lá.</td></tr>
<tr><td>Você usa HNSW FP16 hoje para recall alto</td><td>SVS LeanVec</td><td>Iguala ou supera o QPS/latência do FP16 com uma fração da memória — a vitória de TCO mais clara nos nossos dados.</td></tr>
<tr><td>Consultas multimodais / com distribuição deslocada</td><td>SVS LeanVec (OOD, o padrão)</td><td>As projeções separadas de base/consulta do OOD ajudam mais quando as consultas e os vetores indexados seguem distribuições diferentes.</td></tr>
<tr><td>Builds mais rápidas, ou recall em torno de ~95%</td><td>SVS LeanVec com OOD desativado (ID)</td><td>Constrói mais rápido que o padrão, com desempenho de consulta próximo ao OOD em recall convencional.</td></tr>
<tr><td>Recall muito alto em escala muito grande (multi-M, alta dimensionalidade)</td><td>SVS LeanVec, ajuste a dimensão do LeanVec</td><td>Uma redução de dimensionalidade mais suave troca um pouco de memória por vazão; o único caso em que o FP16 puro ainda pode levar vantagem.</td></tr>
</tbody>
</table>
<h2 id="Wrapping-Up" class="common-anchor-header">Concluindo<button data-href="#Wrapping-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A história usual com compressão de índice vetorial é “troque recall ou latência por menos memória — escolha dois.” O SVS LeanVec muda significativamente essa equação na maioria das cargas de trabalho que testamos: ele supera o HNSW SQ8 com recall de 95% e se distancia ainda mais conforme você busca recalls mais altos, onde a vazão do HNSW quantizado despenca — e ele continua mais rápido que o HNSW FP16, com um consumo de memória próximo à extremidade mais barata da escala, que é o que determina o quão longe e a que custo você pode crescer.</p>
<p>Se você usa HNSW hoje — quantizado ou não — e recall é importante para você, vale a pena testar o SVS LeanVec lado a lado com seus próprios dados. Acesse a <a href="https://milvus.io/docs/search_with_svs_vamana.md">documentação do SVS Vamana</a> para começar e conte para nós como foi na <a href="https://milvus.io/community">comunidade Milvus</a> — lemos todos os benchmarks que você nos enviar.</p>
<h2 id="Acknowledgements" class="common-anchor-header">Agradecimentos<button data-href="#Acknowledgements" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Gostaríamos de agradecer a todos na Intel e na Zilliz que trabalharam juntos para trazer a biblioteca Intel SVS para o Milvus. Pela Intel, isso inclui Andreas Huber, Dmitry Razdoburdin, Ethan Glaser, Igor Konopko, Rafik Saliev e Yue Jiao; pela Zilliz, Li Liu, Alexandr Guzhva e todas as equipes de Knowhere e Milvus, que integraram e validaram o SVS no Knowhere e no Milvus.</p>
