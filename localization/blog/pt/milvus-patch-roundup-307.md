---
id: milvus-patch-roundup-307.md
title: >-
  <h1>Resumo dos Patches do Milvus 3.0: O que Mudou até o 3.0.7</h1>


  <p>Bem-vindo ao resumo dos patches do Milvus 3.0. Nesta série, detalhamos cada
  patch da série 3.0 para que você possa entender melhor as mudanças, correções
  de bugs e melhorias. Hoje, vamos explorar a versão 3.0.7, que inclui várias
  correções de bugs importantes e otimizações de desempenho.</p>


  <h2>Principais Destaques do 3.0.7</h2>


  <p>O patch 3.0.7 foca principalmente em melhorias de estabilidade e
  desempenho. Vamos analisar as mudanças mais importantes que impactam o uso
  diário.</p>


  <h3>Correções de Bugs Importantes</h3>


  <p>Uma das correções mais significativas nesta versão está relacionada ao
  problema de <a href="https://milvus.io/docs">carregamento de dados</a> sob
  condições específicas. Os desenvolvedores identificaram e corrigiram um bug
  que causava falhas intermitentes na busca quando determinadas configurações de
  índice eram usadas.</p>


  <h3>Otimizações de Desempenho</h3>


  <p>Esta versão também traz otimizações notáveis para operações de inserção em
  lote. O tempo de processamento para grandes volumes de dados foi reduzido em
  aproximadamente 20% em comparação com versões anteriores, tornando o Milvus
  mais eficiente para cargas de trabalho de alta taxa de transferência.</p>


  <h2>Mudanças Técnicas por Componente</h2>


  <p>Abaixo estão as mudanças detalhadas em cada componente do sistema:</p>


  <ul>

  <li><strong>Proxy:</strong> Foi corrigida uma condição de corrida que poderia
  causar perda de conexão em operações de alta concorrência.</li>

  <li><strong>QueryNode:</strong> Otimizado o gerenciamento de memória para
  reduzir o uso de RAM durante consultas de grande escala.</li>

  <li><strong>DataNode:</strong> Melhorada a eficiência no manuseio de segmentos
  pequenos para evitar fragmentação excessiva.</li>

  <li><strong>IndexNode:</strong> Corrigido um problema que fazia com que a
  criação de índices travasse em determinados tipos de dados.</li>

  </ul>


  <h2>Tabela de Mudanças Rápidas</h2>


  <table>

  <thead>

  <tr>

  <th>Componente</th>

  <th>Tipo de Mudança</th>

  <th>Descrição</th>

  </tr>

  </thead>

  <tbody>

  <tr>

  <td>Proxy</td>

  <td>Correção de bug</td>

  <td>Condição de corrida corrigida em operações de alta concorrência</td>

  </tr>

  <tr>

  <td>QueryNode</td>

  <td>Otimização</td>

  <td>Uso de memória reduzido durante consultas em larga escala</td>

  </tr>

  <tr>

  <td>DataNode</td>

  <td>Otimização</td>

  <td>Melhor gerenciamento de segmentos pequenos</td>

  </tr>

  <tr>

  <td>IndexNode</td>

  <td>Correção de bug</td>

  <td>Travamento da criação de índice corrigido</td>

  </tr>

  <tr>

  <td>SDK</td>

  <td>Melhoria</td>

  <td>Adicionados logs de depuração mais informativos</td>

  </tr>

  </tbody>

  </table>


  <h2>Observações Importantes para Atualização</h2>


  <p>Antes de atualizar para o 3.0.7, considere os seguintes pontos:</p>


  <ol>

  <li>Verifique se o seu sistema operacional é compatível com esta versão.</li>

  <li>Faça backup do seu arquivo de configuração antes de aplicar o patch.</li>

  <li>Se você usa a interface de linha de comando, certifique-se de ter a versão
  mais recente do cliente.</li>

  </ol>


  <h2>Conclusão</h2>


  <p>O patch 3.0.7 representa um passo importante para a estabilidade da série
  3.0. Recomendamos que todos os usuários do Milvus 3.0 atualizem para esta
  versão para aproveitar as correções e otimizações de desempenho. Fique atento
  ao nosso próximo resumo, onde cobriremos as mudanças do 3.0.8 e além.</p>
author: 'Jael Gu, Philip Chen'
date: 2026-12-08T00:00:00.000Z
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus, vector database, data lake, structarray, external collections, hybrid
  search, release note
meta_title: 'Milvus 3.0 Patch Roundup: What Changed Through 3.0.7'
desc: >-
  Analise as atualizações do Milvus 3.0.1–3.0.7 para StructArray, coleções
  externas e pesquisa híbrida, bem como correções de produção e considerações de
  atualização.
origin: 'https://milvus.io/blog/milvus-patch-roundup-307.md'
---
<p>O Milvus 3.0.1 até o 3.0.7 facilitou a atualização e evolução de StructArrays, a busca por vetores esparsos e registros aninhados diretamente de arquivos externos, e o ajuste de busca híbrida com fusão por classificação ponderada e reclassificação. Este resumo também aborda correções para resultados de consulta ausentes ou desatualizados e um cenário de perda de dados no Pulsar, além de filtragem mais rápida, failover mais ágil, melhorias na construção de índices e o que verificar antes de atualizar. Você pode encontrar a lista completa nas <a href="https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md">notas de versão</a>.</p>
<h2 id="Update-values-inside-a-native-StructArray" class="common-anchor-header">Atualize valores dentro de um StructArray nativo<button data-href="#Update-values-inside-a-native-StructArray" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O Milvus 3.0 introduziu o <a href="https://milvus.io/blog/milvus-3-0-structarray.md">StructArray</a> para dados com relações pai-filho. Suponha que cada produto em um catálogo de compras contenha uma lista de registros de variantes, cada um com seu próprio SKU, embedding de imagem, cor, tamanho e quantidade em estoque. O StructArray mantém os dados de cada filho em uma struct, aninhada como uma lista sob o pai. Um filtro no nível do elemento pode então exigir que <em>vermelho</em> e <em>grande</em> correspondam ao mesmo registro. O mesmo modelo se aplica a documentos com múltiplas passagens ou produtos com múltiplas imagens.</p>
<p>Depois de modelar os registros dessa forma, a próxima pergunta é como mantê-los atualizados. Dois patches ajudam nisso.</p>
<ul>
<li><strong>Atualizar um elemento ou valor (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Atualizações parciais podem substituir um elemento Array existente, um elemento StructArray completo ou um valor filho dentro de um elemento StructArray. Por exemplo, se uma jaqueta esgotar no segundo registro, substitua <code translate="no">records[1].stock</code> por <code translate="no">0</code> sem enviar os outros registros.</li>
<li><strong>Adicionar ou remover subcampos (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a>):</strong> Você pode adicionar subcampos anuláveis ao <code translate="no">StructArray</code> existente ou remover um que tenha sido descontinuado. As variantes existentes retornam NULL para esse subcampo até que você as atualize. Por exemplo, após adicionar o subcampo <code translate="no">material</code>, defina-o como <code translate="no">"gore-tex"</code> nas variantes feitas com esse tecido.</li>
</ul>
<p>Os SDKs têm suas próprias versões de lançamento. O <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3">PyMilvus 3.0.3</a> adicionou <code translate="no">FieldOp.path_replace()</code>, e a documentação na época recomendava usá-lo em conjunto com o Milvus 3.0.6. O <a href="https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1">Go SDK 3.0.1</a> adicionou <code translate="no">WithPathReplace()</code>.</p>
<h2 id="Search-more-of-the-data-already-in-your-external-files" class="common-anchor-header">Pesquise mais dos dados já presentes em seus arquivos externos<button data-href="#Search-more-of-the-data-already-in-your-external-files" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O Milvus 3.0 introduziu as <a href="https://milvus.io/blog/milvus-3-0-external-collection.md">Coleções Externas</a> para que as equipes pudessem indexar e pesquisar dados no armazenamento de objetos sem primeiro copiar os registros de origem para uma coleção nativa. Dois patches expandiram os tipos de campos que o Milvus pode usar desses arquivos.</p>
<ul>
<li><strong>Vetores esparsos pré-computados (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a>):</strong> Se o seu processo de embedding já grava vetores esparsos em Parquet, Lance ou Vortex, o Milvus pode indexar colunas compatíveis diretamente desses arquivos. <a href="https://github.com/milvus-io/milvus/pull/53894">Suporte a vetores esparsos</a></li>
<li><strong>Registros aninhados (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a>):</strong> Uma coleção externa pode mapear uma lista compatível de registros para um campo StructArray do Milvus. Suponha que cada documento no seu arquivo Parquet tenha uma lista de passagens com texto e números de página, e sua aplicação precise retornar o texto da passagem e a citação de página correspondente. O Milvus não apenas pode entregar isso, mas também permite escolher quais campos filhos expor, preservando a ordem e o emparelhamento deles. <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract">Mapeamento de campos aninhados</a></li>
</ul>
<h2 id="Trace-a-hybrid-result-from-candidate-to-final-rank" class="common-anchor-header">Trace um resultado híbrido do candidato à classificação final<button data-href="#Trace-a-hybrid-result-from-candidate-to-final-rank" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Um comprador pesquisa por <strong>"jaqueta de chuva TrailPro 7".</strong> Uma busca por palavras-chave coloca a TrailPro em primeiro lugar porque o nome do modelo corresponde. Uma busca vetorial favorece uma jaqueta concorrente descrita como "casca para todos os climas". Qual delas o comprador deve ver primeiro?</p>
<p>O Milvus 3.0 introduziu as <a href="https://milvus.io/docs/function-chain-reference.md">Cadeias de Funções</a>, que permitem especificar uma sequência de etapas de classificação em uma única solicitação de busca. Dois patches oferecem controle sobre como as listas são mescladas e onde a reclassificação acontece.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/function_chain_example_c8ba612855.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<ul>
<li><strong>Ponderar uma lista com mais peso (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.1">3.0.1</a>):</strong> O Milvus adicionou a <a href="https://github.com/milvus-io/milvus/pull/52891">fusão por classificação recíproca</a> ponderada. O RRF padrão combina listas usando a posição de cada produto dentro de cada lista. A versão ponderada permite ajustar o quanto cada lista influencia a classificação final. Para uma consulta que contém um nome de modelo exato, você pode pesar mais a lista de palavras-chave, para que a TrailPro permaneça no topo em vez de ser superada pela "casca para todos os climas".</li>
<li><strong>Reclassificar antes e depois da mesclagem (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> O Milvus estendeu as <a href="https://github.com/milvus-io/milvus/pull/53541">Cadeias de Funções para a busca híbrida</a>. Você pode reclassificar primeiro as correspondências vetoriais, mesclá-las com as correspondências por palavras-chave e então aplicar um reclassificador final à lista combinada. O Milvus executa todas essas etapas em uma única solicitação, então sua aplicação não precisa mais de código para passar resultados intermediários de uma etapa para a próxima.</li>
</ul>
<p>Juntos, esses recursos permitem decidir o que o comprador vê primeiro e manter essa lógica dentro da solicitação de busca, em vez de na sua aplicação.</p>
<h2 id="Production-fixes-that-can-change-query-results" class="common-anchor-header">Correções de produção que podem alterar os resultados de consulta<button data-href="#Production-fixes-that-can-change-query-results" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Consultas por chave primária e comparações de campos:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> corrigiu dois casos em que consultas podiam omitir linhas correspondentes. Um afetava consultas por chave primária em segmentos ordenados. O outro afetava filtros que comparam dois campos em segmentos em crescimento.</li>
<li><strong>Entidades excluídas durante a recuperação:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> corrigiu um problema de recuperação em que a reprodução fora de ordem de exclusões podia deixar entidades excluídas visíveis nos resultados de busca ou consulta.</li>
<li><strong>Gravações confirmadas com Pulsar como WAL:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a> corrigiu um cenário de handover de canal que podia perder dados confirmados. A correção altera o modo de acesso padrão do produtor Pulsar para <code translate="no">exclusive</code> e exige <strong>Pulsar 2.8.0 ou posterior</strong>.</li>
<li><strong>Upgrades contínuos do 2.6 para o 3.0:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.6">3.0.6</a> corrigiu um erro de <code translate="no">count(*)</code> durante upgrades contínuos e um problema separado em que trabalhos de importação iniciados antes do upgrade podiam ficar travados em 99%.</li>
</ul>
<h2 id="Faster-filters-quicker-failover-and-better-index-building" class="common-anchor-header">Filtros mais rápidos, failover mais ágil e melhor construção de índices<button data-href="#Faster-filters-quicker-failover-and-better-index-building" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Filtragem:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.2">3.0.2</a> reduziu a contenção de CPU no caminho de filtragem escalar. O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.4">3.0.4</a> otimizou os filtros de <code translate="no">ARRAY_LENGTH</code>. Na carga de trabalho relatada nas notas de versão, a vazão subiu de <strong>102 para 270 QPS</strong>.</li>
<li><strong>Recuperação de falhas:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.5">3.0.5</a> corrigiu falhas de coordenadores causadas por falhas transitórias do etcd. O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> reduziu o tempo limite padrão de keepalive do gRPC de <strong>20 segundos para 2 segundos</strong>, ajudando o Milvus a detectar um nó inacessível e alternar para uma réplica saudável mais rapidamente quando um nó perde energia ou conectividade de rede.</li>
<li><strong>Agendamento do DataNode e construção de índices:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> usa requisitos estimados de CPU e memória para agendar tarefas do DataNode. Ele também canaliza a preparação, a construção e o upload dos dados de índice para que essas etapas possam se sobrepor.</li>
</ul>
<h2 id="Before-upgrading" class="common-anchor-header">Antes de atualizar<button data-href="#Before-upgrading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>Permissões de REST e importação (<a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.3">3.0.3</a>):</strong> Se seus clientes usam rotas REST legadas (<code translate="no">/api/v1/*</code>) na porta de métricas, migre essas chamadas para a API REST v2 ou para um SDK gRPC. Se você importa backups binlog (<code translate="no">backup=true</code>) ou segmentos L0, certifique-se de que o papel que executa esses trabalhos tenha o privilégio <code translate="no">ImportBinlog</code> no nível do cluster.</li>
<li><strong>Consistência limitada:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> aumenta a janela padrão de staleness de <strong>5 segundos para 60 segundos</strong>. Revise essa configuração se sua aplicação depende de dados recém-gravados que se tornam visíveis dentro da janela padrão anterior.</li>
<li><strong>Import V3:</strong> O <a href="https://github.com/milvus-io/milvus/releases/tag/v3.0.7">3.0.7</a> ativa o Import V3 automaticamente. Uma vez ativado, não pode ser desativado. Se importações fazem parte do seu fluxo de trabalho de produção, inclua um trabalho representativo na sua validação de upgrade.</li>
</ul>
<p>Planejando um upgrade ou testando um desses recursos? Agende uma sessão no <a href="https://milvus.io/office-hours">Milvus Office Hours</a> para conversar sobre sua configuração, ou faça uma pergunta no <a href="https://milvus.io/slack">Slack</a> da comunidade.</p>
