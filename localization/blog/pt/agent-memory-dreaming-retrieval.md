---
id: agent-memory-dreaming-retrieval.md
title: >-
  Memória de Agente Após o Ensaio "Dreaming" da Anthropic: O Que Muda para a
  Recuperação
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
  O ensaio da Anthropic sobre memória de agentes divide a memória em quatro
  camadas e mostra que wikis curados mais busca superam a busca isolada. O que
  isso significa para stacks de recuperação.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Memória do agente</strong> é o que um agente aprende com o próprio trabalho e mantém entre sessões. O ensaio da Anthropic de 6 de novembro de 2026 a divide em quatro camadas (transcrições, notas, representações, contexto injetado) mais uma passagem offline de "sonho" que as organiza. Seu principal resultado para quem constrói sistemas de recuperação: memória organizada combinada com busca obteve pontuação maior do que busca sozinha.</p>
<p><em>Última atualização: novembro de 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Principais conclusões<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>O ensaio da Anthropic "<a href="https://www.anthropic.com/research/components-of-agent-memory">Os componentes da memória do agente</a>" (6 de nov. de 2026) define uma hierarquia de memória em quatro camadas e exclui atualizações de pesos, aprendizado em contexto e compactação da "memória do agente".</li>
<li>Em um corpus de documentação com ~350.000 arquivos, uma wiki "sonhada" mais busca atendeu 61% dos critérios avaliados, contra 53% apenas com busca, e usou cerca de 20.000 tokens a menos por pergunta (Anthropic, 6 de nov. de 2026).</li>
<li>A busca não desapareceu. A melhor configuração no ensaio manteve uma camada de busca sob as camadas organizadas.</li>
<li>Dreaming é uma API real: um trabalho assíncrono sobre um armazenamento de memória e de 1 a 100 sessões passadas, em prévia de pesquisa na API Claude (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentação da Anthropic</a>, acessada em 19 de nov. de 2026).</li>
<li>Se você construir a sua própria, o Milvus pode ser o único armazenamento: uma coleção de eventos somente em anexo para buscar detalhes, uma coleção de wiki para buscar direcionamento, e um job Spark que reconstrói a wiki offline. O design está abaixo.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">O que a Anthropic realmente publicou?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A Anthropic publicou um ensaio de engenharia, não um novo modelo. Escrito por Lance Martin e datado de 6 de novembro de 2026, ele explica como os recursos de memória do Claude se encaixam e relata experimentos em vários benchmarks. O recurso de dreaming em si foi anunciado antes, no Code with Claude em maio de 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 de maio de 2026</a>); o ensaio de novembro foi o que tornou públicos o design e os números.</p>
<p>Sua definição é intencionalmente restrita: não é fine-tuning, não é aprendizado em contexto e não é compactação (resumos que substituem turnos mais antigos em uma janela de contexto nova).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="Uma pirâmide de quatro camadas: transcrições na base, depois notas de memória, representações de memória como uma wiki, e contexto injetado no topo, com um processo de sonho que lê as transcrições e reescreve as camadas superiores" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Uma pirâmide de quatro camadas: transcrições na base, depois notas de memória, representações de memória como uma wiki, e contexto injetado no topo, com um processo de sonho que lê as transcrições e reescreve as camadas superiores</span>
  </span>

<em>Figura 1. A hierarquia de memória descrita no ensaio da Anthropic. As larguras das camadas são ilustrativas.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Quais são as quatro camadas da memória do agente?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>As quatro camadas vão do bruto e grande ao organizado e pequeno. De baixo para cima:</p>
<ol>
<li><strong>Transcrições.</strong> Um log de eventos pesquisável do que o agente fez.</li>
<li><strong>Notas de memória.</strong> Observações relevantes que o agente escreve durante uma sessão, geralmente arquivos em uma pasta ou armazenamento de memória.</li>
<li><strong>Representações de memória.</strong> Formas estruturadas construídas a partir das notas, como uma wiki de páginas interligadas.</li>
<li><strong>Contexto injetado.</strong> Uma pequena camada carregada em toda nova sessão para que o agente nunca precise procurá-la. O ensaio observa que a memória automática do Claude Code carrega apenas as primeiras 200 linhas ou 25 KB de <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Dreaming</strong> é o processo que conecta as camadas. Entre sessões, o Claude relê transcrições e notas existentes, corrige notas que se revelaram erradas, constrói representações e promove o que importa para o contexto injetado. O ensaio credita a ideia à pesquisa de computação durante o sono da Letta e da UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">A memória organizada vence a busca?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nas próprias tarefas do ensaio, memória organizada mais busca venceu a busca sozinha, e a memória organizada sozinha às vezes também venceu. Os números abaixo são da Anthropic, do ensaio de 6 de novembro; o ensaio não publica intervalos de confiança, e algumas comparações vêm de um número pequeno de execuções.</p>
<table>
<thead>
<tr><th>Tarefa (Anthropic, 6 de nov. de 2026)</th><th>Somente busca</th><th>Memória organizada</th><th>Organizada + busca</th></tr>
</thead>
<tbody>
<tr><td>Documentação Stainless, ~350K arquivos (~420M tokens), 25 perguntas</td><td>53%</td><td>48% (wiki após 128 sessões de sonho; 13% no início)</td><td><strong>61%</strong>, ~20K tokens a menos por pergunta</td></tr>
<tr><td>Tarefa de fusão Harvey LAB, perguntas com múltiplos documentos</td><td>73%</td><td><strong>87%</strong> (wiki)</td><td>não informado</td></tr>
<tr><td>Tarefa de banco de dados CL-Bench, recompensa média Opus 5.5</td><td>0,655 (sem memória)</td><td><strong>0,838</strong> (com memória)</td><td>n/a</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Gráfico de barras horizontais em escala: na documentação Stainless, wiki antes do sonho 13%, wiki após 128 sonhos 48%, somente busca 53%, wiki mais busca 61%; no Harvey LAB, somente busca 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Gráfico de barras horizontais em escala: na documentação Stainless, wiki antes do sonho 13%, wiki após 128 sonhos 48%, somente busca 53%, wiki mais busca 61%; no Harvey LAB, somente busca 73%, wiki 87%</span>
  </span>

<em>Figura 2. Pontuações relatadas no ensaio da Anthropic, desenhadas em escala.</em></p>
<p>Duas ressalvas do mesmo ensaio: em outra tarefa Harvey a wiki cresceu para 1,77x o corpus de origem (203 KB contra 115 KB), e registrar apenas falhas reduziu o ganho do Opus 5 no CL-Bench em 0,234. O que o agente escolhe escrever importa.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">A memória do agente é o mesmo que RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Não, mas compartilham a etapa de recuperação. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> recupera de um corpus que outra pessoa escreveu; a memória do agente recupera do que o agente escreveu sobre o próprio trabalho, e adiciona um caminho de escrita e uma etapa de organização.</p>
<p>O ensaio mantém a busca no cenário (transcrições pesquisáveis e busca no melhor resultado Stainless), mas <strong>não</strong> diz como essa busca funciona. Ele menciona busca em arquivos, texto e transcrições, e nunca menciona embeddings ou busca vetorial. Os armazenamentos de memória gerenciados da Anthropic são montados no sandbox do agente como um diretório em <code translate="no">/mnt/memory/</code> e lidos com as ferramentas padrão de arquivos do agente (<a href="https://platform.claude.com/docs/en/managed-agents/memory">documentação de memória</a>, acessada em 19 de nov. de 2026). Portanto, trate qualquer alegação de que "a Anthropic usa busca vetorial para memória" como não fundamentada.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Como construir memória de agente no Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Os armazenamentos de memória gerenciados da Anthropic são arquivos em um sandbox. Uma memória autoconstruída não precisa de arquivos: o Milvus pode ser o único armazenamento, tanto para o histórico bruto quanto para a wiki organizada. O design abaixo usa duas coleções e duas formas de pesquisá-las: <strong>pesquise a wiki para obter direcionamento, filtre o log de eventos para obter detalhes exatos.</strong> É um design de referência, não um sistema avaliado por benchmarks; os limites chamados de pontos de partida precisam de ajustes com seus próprios dados.</p>
<h3 id="Architecture" class="common-anchor-header">Arquitetura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Arquitetura: uma sessão de agente pesquisa uma coleção memory_wiki (um alias apontando para a versão ativa) para obter direcionamento e filtra uma coleção memory_events para detalhes exatos, e anexa turnos, chamadas de ferramenta e notas a memory_events; um job de sonho Spark offline lê um snapshot de memory_events, importa em massa uma nova versão da wiki e alterna o alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Arquitetura: uma sessão de agente pesquisa uma coleção memory_wiki (um alias apontando para a versão ativa) para obter direcionamento e filtra uma coleção memory_events para detalhes exatos, e anexa turnos, chamadas de ferramenta e notas a memory_events; um job de sonho Spark offline lê um snapshot de memory_events, importa em massa uma nova versão da wiki e alterna o alias</span>
  </span>

<em>Figura 3. Duas coleções, duas formas de pesquisar, um job offline. Conceitual.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> é a base bruta: cada turno, chamada de ferramenta e nota, somente em anexo. É a fonte da verdade.</li>
<li><strong><code translate="no">memory_wiki</code></strong> é o que o sonho produz: uma página por tópico mais alguns fatos injetados. As sessões a leem por meio de um <a href="https://milvus.io/docs/manage-aliases.md">alias</a> que aponta para a versão atual.</li>
<li><strong>Online</strong>, uma sessão anexa a <code translate="no">memory_events</code>, pesquisa a wiki para encontrar o tópico certo e filtra os eventos para obter detalhes exatos.</li>
<li><strong>Offline</strong>, um job de sonho lê um snapshot de <code translate="no">memory_events</code>, constrói uma nova versão da wiki como uma nova coleção e alterna o alias. As sessões nunca esperam por ele.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Esquema: duas coleções</h3><p><code translate="no">memory_events</code>, gravado online, nunca editado:</p><table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Finalidade</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, chave primária</td><td>Único por evento</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">chave de partição</a></td><td>Um tenant por agente ou usuário; toda requisição filtra por ele</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sessão à qual o evento pertence</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Milissegundos desde a epoch; janelas de tempo e ordenação</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> ou <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analisador e correspondência ativados</td><td>O conteúdo; entrada para BM25, correspondência por palavra-chave (<code translate="no">TEXT_MATCH</code> exige tanto <code translate="no">enable_analyzer</code> quanto <code translate="no">enable_match</code>) e correspondência por substring</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Gerado pela <a href="https://milvus.io/docs/full-text-search.md">função BM25</a> do Milvus a partir de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nome da ferramenta, código de saída, caminhos de arquivo, códigos de erro</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, escrito por uma execução de dream, somente leitura depois:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Finalidade</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, chave primária</td><td>Estável por tópico, para que uma página mantenha seu id entre versões</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, chave de partição</td><td>Mesmo limite de tenant que os eventos</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (uma página de tópico) ou <code translate="no">injected</code> (um fato curto carregado no início da sessão)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>A página; <code translate="no">text</code> tem o analisador ativado</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vetores</td><td>Embedding e BM25 da página, para busca híbrida</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY de VARCHAR</td><td>Eventos nos quais a página se baseia: o caminho do resumo de volta à evidência</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Quantas evidências, de quantas sessões, quão recentes</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Qual execução produziu esta versão</td></tr>
</tbody>
</table>
<p>Índices: um índice vetorial em <code translate="no">dense</code> e um índice invertido esparso em <code translate="no">sparse</code> em ambas as coleções; em <code translate="no">memory_events</code>, um <a href="https://milvus.io/docs/ngram.md">índice NGRAM</a> em <code translate="no">text</code> para correspondências por substring, e índices escalares em <code translate="no">kind</code> e <code translate="no">created_at</code>.</p>
<p>Por que duas coleções em vez de uma com um campo de camada:</p>
<ul>
<li><strong>Ciclos de vida diferentes.</strong> Eventos chegam um a um, o dia todo. A wiki é recalculada em lote. Mantê-las separadas significa que uma reescrita de dream nunca compete com gravações ao vivo.</li>
<li><strong>Publicação atômica e rollback.</strong> Cada execução grava uma coleção de wiki completamente nova; o alias só é movido após as verificações passarem, e a versão anterior permanece para rollback.</li>
<li><strong>O log bruto permanece imutável.</strong> Nada em <code translate="no">memory_events</code> precisa ser marcado ou reescrito após um dream. Quais eventos uma página absorveu é registrado uma única vez, em <code translate="no">source_event_ids</code>.</li>
<li><strong>Isso corresponde a como os motores de lote gravam no Milvus.</strong> Importar em massa uma nova coleção é a saída natural de um job Spark, e muito mais barato do que atualizações linha por linha.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Caminho de escrita</h3><p>Somente <code translate="no">memory_events</code> é gravado online. Cada turn e chamada de ferramenta vira uma linha (saída longa de ferramenta dividida em blocos), e uma nota é uma linha com <code translate="no">kind = note</code>. Sua aplicação calcula <code translate="no">dense</code> no momento da gravação; o Milvus calcula o vetor BM25 e mantém o índice NGRAM, então um novo código de erro ou caminho de arquivo fica pesquisável assim que a linha chega. Notas não são deduplicadas no momento da gravação; esse é o trabalho do dream, que mantém o caminho crítico como uma inserção simples.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Busca: a wiki para direção, grep para detalhes</h3><p>As duas coleções respondem a perguntas diferentes, e um agente usa ambas.</p>
<p><strong>Busque a wiki para direção.</strong> "O que sabemos sobre releases?" ou "o que está relacionado a esta falha?" é uma pergunta semântica. Uma <a href="https://milvus.io/docs/multi-vector-search.md">busca híbrida</a> em <code translate="no">memory_wiki</code> (dense mais BM25, fundidos com o <a href="https://milvus.io/docs/rrf-ranker.md">ranker RRF</a>) retorna as páginas de tópico certas, e as páginas vizinhas mais próximas mostram o que está relacionado. Cada resultado carrega <code translate="no">source_event_ids</code>: onde a evidência está.</p>
<p><strong>Use grep nos eventos para detalhes.</strong> "O que exatamente o signer imprimiu?" ou "qual comando corrigiu isso?" precisa do texto original, não de um resumo. Em <code translate="no">memory_events</code> isso é filtragem, não similaridade:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">correspondência por palavra-chave</a> (<code translate="no">TEXT_MATCH</code>) para tokens inteiros como <code translate="no">E1042</code>;</li>
<li>padrões <code translate="no">LIKE</code>, acelerados pelo índice NGRAM, para fragmentos como parte de um caminho ou de um nome de função;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">filtros JSON</a> em <code translate="no">meta</code>, por exemplo apenas chamadas de ferramenta que falharam;</li>
<li>intervalos de tempo e <code translate="no">session_id</code>, retornados em ordem temporal.</li>
</ul>
<p><strong>Combine-os.</strong> Uma recuperação típica busca na wiki primeiro e depois usa grep apenas dentro dos eventos que aquela página cita, ou nas sessões ao redor deles. A wiki diz ao agente onde olhar; o grep lê o que realmente aconteceu. Se a wiki ainda não tiver nada (um tópico mais recente que o último dream), o agente usa grep e busca híbrida diretamente nos eventos recentes. Fatos injetados não são pesquisados; eles são carregados no início da sessão com um filtro simples em <code translate="no">kind == "injected"</code>.</p>
<p>Isso espelha a melhor configuração do ensaio: memória curada no topo, com busca sobre o material bruto embaixo. Um resumo pode estar desatualizado ou errado; os eventos são o que aconteceu. Ainda não medimos quanto cada parte contribui em transcrições reais de agentes, então trate a divisão como um ponto de partida para testar em sua própria carga de trabalho.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Executando o dreaming offline com Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="Uma execução de dream como um job Spark: ler um snapshot de eventos e a wiki atual, agrupar por agente, analisar tópicos, escrever páginas com um LLM, verificar cada afirmação contra os eventos citados e então importar em massa uma nova coleção de wiki e alternar o alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Uma execução de dream como um job Spark: ler um snapshot de eventos e a wiki atual, agrupar por agente, analisar tópicos, escrever páginas com um LLM, verificar cada afirmação contra os eventos citados e então importar em massa uma nova coleção de wiki e alternar o alias</span>
  </span>

<em>Figura 4. Uma execução de dream como um job Spark. Conceitual.</em></p>
<p>Dreaming é um job em lote sobre uma tabela grande, que é exatamente para isso que o Spark serve. O <a href="https://milvus.io/docs/integrate_with_spark.md">conector Spark para Milvus</a> lê uma coleção em um DataFrame e grava DataFrames de volta por meio de importação em massa, inclusive no Zilliz Cloud, com uma configuração para Databricks documentada. Uma execução:</p>
<ol>
<li><strong>Ler.</strong> Carregar um snapshot de <code translate="no">memory_events</code> desde a última execução, além da versão atual da wiki, em DataFrames. O job trabalha sobre uma cópia fixa, então as sessões ao vivo continuam gravando.</li>
<li><strong>Agrupar.</strong> Para cada agente, agrupar os vetores de eventos com o Spark MLlib (por exemplo k-means). Eventos próximos de uma página de wiki existente se juntam ao tópico dessa página em vez de iniciar um novo, então os ids de página permanecem estáveis.</li>
<li><strong>Analisar.</strong> Pontuar cada tópico por tamanho, recência e número de sessões envolvidas. Encontrar notas quase duplicadas e pares que são próximos mas discordam, como duas correções diferentes para o mesmo erro; ordem temporal e evidência decidem qual é a atual.</li>
<li><strong>Escrever páginas.</strong> Para cada tópico alterado, chamar um LLM a partir dos executores para escrever ou atualizar uma página: o que é verdade agora, como fazer, falhas conhecidas. Cada afirmação cita os ids de evento de onde veio.</li>
<li><strong>Verificar.</strong> Checar cada afirmação contra os eventos que ela cita, o mesmo grep que um agente executaria. Afirmações sem evidência são descartadas. Este é o passo de "corrigir notas contra transcrições" que o ensaio descreve.</li>
<li><strong>Publicar.</strong> Gerar embeddings das páginas, transportar páginas inalteradas adiante, gravar o resultado como uma nova coleção <code translate="no">memory_wiki_&lt;run&gt;</code> por importação em massa, verificar contagens de linhas e algumas consultas conhecidas, e então alternar o alias. Manter a versão anterior para rollback. Os fatos mais usados entre sessões se tornam linhas <code translate="no">injected</code>, dentro de um orçamento fixo (o equivalente no Claude Code são as primeiras 200 linhas ou 25 KB de <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Agende-o para rodar diariamente, ou após um número definido de novas sessões por agente. Cada execução só recalcula agentes com novos eventos; todo o resto é copiado adiante. Qualquer motor que consiga ler um snapshot de coleção e importar em massa uma nova coleção segue o mesmo padrão; usamos Spark aqui porque seu conector para Milvus é público e documentado.</p>
<p>Observe o tamanho do que você gera. Em uma tarefa Harvey no ensaio da Anthropic, a wiki cresceu para 1,77x seu corpus de origem, então limite o comprimento das páginas e acompanhe a proporção wiki-para-eventos por agente.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Você deve usar o dreaming gerenciado da Anthropic ou construir o seu próprio?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Use o dreaming gerenciado se você já executa o Claude Managed Agents e quer curadoria sem manter um pipeline próprio. Construa o seu próprio se precisar de um modelo diferente, sua própria busca ou controle sobre o tratamento de dados. Os fatos que decidem isso, a partir da <a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentação de dreams</a> da Anthropic em 19 de novembro de 2026:</p>
<table>
<thead>
<tr><th>Pergunta</th><th>Dreaming gerenciado (Anthropic)</th><th>Autoconstruído (ex.: Milvus + um job Spark de dream)</th></tr>
</thead>
<tbody>
<tr><td>Status</td><td>Pré-visualização de pesquisa; acesso sob solicitação</td><td>O que você quiser publicar</td></tr>
<tr><td>Entradas</td><td>Um armazenamento de memória mais 1 a 100 sessões</td><td>Qualquer coisa que você registre</td></tr>
<tr><td>Saída</td><td>Um novo armazenamento de memória; a entrada nunca é modificada</td><td>Sua escolha; mantenha versões antigas para rollback</td></tr>
<tr><td>Tempo de execução</td><td>Minutos a algumas horas, assíncrono</td><td>Depende do seu job</td></tr>
<tr><td>Custo</td><td>Tarifas padrão de tokens para o modelo escolhido</td><td>Tokens do modelo mais armazenamento de índice e computação</td></tr>
<tr><td>Tratamento de dados</td><td>Não elegível para ZDR, exceto Managed Agents auto-hospedados; não elegível para HIPAA</td><td>Sua infraestrutura, sua política</td></tr>
<tr><td>Busca sobre memória</td><td>Ferramentas de arquivo no sandbox; nenhum índice vetorial documentado</td><td>Busca híbrida na wiki, grep (palavra-chave, substring, filtros JSON) nos eventos</td></tr>
</tbody>
</table>
<p>A documentação também vincula uma receita de cookbook para executar seu próprio dream. Os dois podem ser combinados: um dream gerenciado ou autoexecutado cura a memória, e o Milvus mantém todas as camadas pesquisáveis.</p>
<h2 id="Try-it" class="common-anchor-header">Experimente<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototipe o projeto completo no <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> em Docker, ou em um <a href="https://cloud.zilliz.com/signup">cluster Zilliz Cloud gratuito</a> (Zilliz Cloud é o Milvus gerenciado). O Milvus Lite é limitado demais aqui: o projeto depende de um índice NGRAM e de importação em massa via Spark, que exigem uma implantação servidor. Para o banco de dados, veja <a href="https://github.com/milvus-io/milvus">Milvus no GitHub</a>; para o job offline, o <a href="https://milvus.io/docs/integrate_with_spark.md">guia do conector Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">O que é memória de agente?</h3><p>Memória de agente é o conhecimento que um agente de IA adquire do próprio trabalho e mantém entre sessões. O ensaio da Anthropic de 6 de novembro de 2026 a organiza em quatro camadas: transcrições pesquisáveis, notas de memória que o agente escreve, representações estruturadas como uma wiki e um pequeno contexto injetado carregado no início de toda sessão. Isso exclui fine-tuning, aprendizado no contexto e compactação.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">O que é o Claude dreaming?</h3><p>O dreaming é um processo offline no qual o Claude revisa transcrições de sessões anteriores e um armazenamento de memória existente, e então produz um armazenamento reorganizado: duplicatas mescladas, entradas desatualizadas ou contraditórias substituídas e novos insights adicionados. Na API do Claude, é um job assíncrono sobre um armazenamento de memória e 1 a 100 sessões, em pré-visualização de pesquisa em novembro de 2026. O armazenamento de entrada nunca é modificado.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">A memória de agente substitui o RAG ou a busca vetorial?</h3><p>Não, de acordo com os próprios resultados da Anthropic. Em um corpus de documentação com cerca de 350.000 arquivos, uma wiki gerada pelo dreaming mais busca atingiu 61% dos critérios avaliados, contra 53% apenas com a busca, e a wiki sozinha chegou a 48%. A memória curada reduz o quanto um agente precisa buscar, mas o melhor resultado manteve uma camada de busca sobre o material bruto.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Como construir memória de agente no Milvus?</h3><p>Use duas coleções. Uma coleção append-only <code translate="no">memory_events</code> armazena cada turno, chamada de ferramenta e nota; os agentes fazem grep nela para obter detalhes exatos com correspondência por palavra-chave, correspondência por substring e filtros JSON. Uma coleção <code translate="no">memory_wiki</code> contém uma página por tópico; os agentes pesquisam nela com busca híbrida densa e BM25 para encontrar direção e tópicos relacionados. Um job offline do Spark agrupa os eventos, escreve e verifica as páginas da wiki, importa-as em massa como uma nova versão da coleção e alterna um alias, para que as sessões nunca sejam bloqueadas e cada versão possa ser revertida.</p>
