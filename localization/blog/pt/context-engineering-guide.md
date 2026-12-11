---
id: context-engineering-guide.md
title: 'Engenharia de Contexto para Agentes de IA: Um Guia Prático'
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
  Engenharia de contexto explicada: como ela difere da engenharia de prompt, por
  que o contexto de agente falha, um orçamento de tokens e como construir a
  etapa de select no Milvus.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Engenharia de contexto é o trabalho de decidir quais tokens um LLM vê em cada chamada: instruções, definições de ferramentas, conhecimento recuperado, memória, estado da conversa e notas. A engenharia de prompt ajusta a redação de uma instrução; a engenharia de contexto constrói o sistema que monta, poda e atualiza tudo ao redor, passo a passo, dentro de um orçamento fixo de tokens.</strong></p>
<p><em>Última atualização: novembro de 2026</em></p>
<p>Um agente que executa 50 etapas faz 50 chamadas de modelo, cada uma com um contexto diferente. Muitas falhas de agentes não são “o modelo não é inteligente o bastante”, mas "o modelo recebeu as coisas erradas": 40 esquemas de ferramentas de que não precisava, um erro desatualizado da etapa 3, um resumo que deixou fora a única restrição que importava. Este guia cobre o que compõe o contexto do agente, como ele falha, as correções, um orçamento de tokens trabalhado e como construir a etapa de seleção no <a href="https://milvus.io/docs/quickstart.md">Milvus</a>: schema, caminho de escrita e o caminho de leitura por etapa.</p>
<p><strong>Principais conclusões</strong></p>
<ul>
<li>A engenharia de contexto decide <em>o que o modelo vê</em>; a engenharia de prompt decide <em>como uma instrução é redigida</em>. A primeira contém a segunda.</li>
<li>Contexto mais longo não é de graça. A Chroma mediu a queda de precisão conforme a entrada crescia em 18 modelos, mesmo em tarefas simples (<a href="https://www.trychroma.com/research/context-rot">Chroma, julho de 2025</a>).</li>
<li>Contexto ruim falha de maneiras nomeadas: deterioração, envenenamento, distração, confusão e conflito. Cada uma tem uma correção diferente.</li>
<li>A maioria das técnicas se enquadra em quatro movimentos: escrever o contexto, selecioná-lo de volta, comprimi-lo ou isolá-lo em uma janela separada.</li>
<li>Dê a cada componente um orçamento de tokens e deixe margem de segurança. A recuperação (ferramentas, documentos, memória, código) é como você mantém as partes dinâmicas pequenas.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">O que é engenharia de contexto?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A engenharia de contexto é a prática de selecionar o conjunto completo de tokens que um LLM recebe no momento da inferência para que o próximo passo tenha maior probabilidade de sucesso. A Anthropic a descreve como estratégias para “selecionar e manter o conjunto ideal de tokens” durante a inferência (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29 de setembro de 2025</a>).</p>
<p>O termo se espalhou em junho de 2025. O CEO da Shopify, Tobi Lütke, <a href="https://x.com/tobi/status/1935533422589399127">escreveu</a> que preferia “engenharia de contexto” à engenharia de prompt porque nomeia melhor a habilidade central: dar ao modelo tudo o que ele precisa para que a tarefa seja plausivelmente solucionável. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">concordou uma semana depois</a>, descrevendo aplicações industriais de LLM como o preenchimento da janela de contexto com exatamente a informação certa para o próximo passo.</p>
<p>Isso importa mais para agentes do que para chatbots por causa do ciclo: um agente monta o contexto a cada chamada de ferramenta, e cada resultado de ferramenta se torna entrada para a próxima chamada. O que você deixa entrar se acumula.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Comparison: prompt engineering tunes a single call (instruction, model, answer); context engineering rebuilds the context on every step of an agent loop, where instructions stay fixed, tools, knowledge and memory are re-selected each step, and each tool result is added to the next step's state" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Comparação: a engenharia de prompt ajusta uma única chamada (instrução, modelo, resposta); a engenharia de contexto reconstrói o contexto a cada etapa de um ciclo de agente, onde as instruções permanecem fixas, ferramentas, conhecimento e memória são reselecionados a cada etapa, e cada resultado de ferramenta é adicionado ao estado da próxima etapa.</span>
  </span>

<em>Figura 1. Um prompt versus um contexto reconstruído a cada etapa. Conceitual.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Engenharia de contexto vs engenharia de prompt: qual é a diferença?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A engenharia de prompt otimiza o texto da instrução. A engenharia de contexto otimiza a entrada completa e o sistema que a produz. Você ainda escreve bons prompts dentro de um sistema de engenharia de contexto; apenas para de esperar que o prompt carregue informações que ele não pode conter.</p>
<table>
<thead>
<tr><th></th><th>Engenharia de prompt</th><th>Engenharia de contexto</th></tr>
</thead>
<tbody>
<tr><td>Pergunta central</td><td>Como devo formular isso?</td><td>O que o modelo deve ver nesta etapa?</td></tr>
<tr><td>Unidade de trabalho</td><td>Um prompt ou template</td><td>Cada chamada de modelo em uma execução de várias etapas</td></tr>
<tr><td>Principais entradas</td><td>Instruções, exemplos, formato de saída</td><td>Instruções + ferramentas + dados recuperados + memória + histórico + notas</td></tr>
<tr><td>Falha típica</td><td>Instrução ambígua ou subespecificada</td><td>Fato ausente, tokens irrelevantes, estado desatualizado ou contraditório</td></tr>
<tr><td>Ferramentas que você usa</td><td>Templates de prompt, exemplos few-shot, avaliações</td><td>Recuperação, busca vetorial, sumarizadores, armazenamentos de memória, subagentes, contadores de tokens, rastros</td></tr>
<tr><td>Como você depura</td><td>Reescrever e executar novamente o prompt</td><td>Inspecionar o contexto montado em um rastro e depois corrigir o pipeline que o construiu</td></tr>
</tbody>
</table>
<p>Uma regra prática: se a tarefa pode ser resolvida com informações que você pode colar em um único prompt, a engenharia de prompt é suficiente. Quando o agente precisa de conhecimento externo, continuidade entre turnos ou mais ferramentas do que cabem confortavelmente, o gargalo passa para o contexto.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">O que entra na janela de contexto de um agente?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A janela de contexto de um agente tem seis partes, mais espaço reservado para a resposta. Algumas são estáticas e mudam raramente; as demais são montadas por etapa pelo seu código.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagram of an agent context window: prompt files, a tool registry, a knowledge index, a memory store, a session log and a notes store feed six stacked blocks in the window (instructions, tool definitions, retrieved knowledge, memory, conversation state, scratchpad) with output space reserved at the bottom." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagrama de uma janela de contexto de agente: arquivos de prompt, um registro de ferramentas, um índice de conhecimento, um armazenamento de memória, um log de sessão e um armazenamento de notas alimentam seis blocos empilhados na janela (instruções, definições de ferramentas, conhecimento recuperado, memória, estado da conversa, rascunho) com espaço de saída reservado na parte inferior.</span>
  </span>

<em>Figura 2. As seis partes do contexto do agente e de onde cada uma vem. As partes em azul-esverdeado normalmente são fornecidas por um índice vetorial.</em></p>
<ol>
<li><strong>Instruções.</strong> Prompt do sistema, papel, regras, formato de saída e arquivos do projeto como <code translate="no">AGENTS.md</code> ou <code translate="no">CLAUDE.md</code>. Estáveis durante uma sessão, então coloque-as primeiro: provedores que suportam cache de prompt reutilizam um prefixo inalterado.</li>
<li><strong>Definições de ferramentas.</strong> Nome, descrição e esquema JSON para cada ferramenta chamável. É fácil subestimá-las: conecte alguns servidores MCP e você pode enviar dezenas de esquemas a cada chamada.</li>
<li><strong>Conhecimento recuperado.</strong> Documentação, tickets, trechos de código, linhas de banco de dados buscadas para esta etapa.</li>
<li><strong>Memória.</strong> Fatos e preferências que sobrevivem à sessão: o que o usuário decidiu na semana passada, qual abordagem já falhou. Cobrimos o lado do armazenamento em <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memória de Agente Após o Ensaio “Dreaming” da Anthropic</a>.</li>
<li><strong>Estado da conversa.</strong> Turnos do usuário, mensagens do próprio agente, chamadas de ferramenta e resultados de ferramentas. Esta é a parte que cresce a cada turno.</li>
<li><strong>Rascunho.</strong> O plano do agente, lista de tarefas e notas de trabalho, idealmente mantidos como um único registro que ele pode reescrever em vez de espalhados pelo histórico.</li>
</ol>
<p>O espaço restante é para a saída do modelo, incluindo quaisquer tokens de raciocínio. Nunca planeje preencher a janela em 100%.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Por que contextos longos falham?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Contextos longos falham porque os modelos não usam cada token igualmente e porque tokens ruins, uma vez na janela, continuam influenciando etapas posteriores. Cinco modos de falha nomeados cobrem a maior parte do que dá errado.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Five cards describing context failure modes: context rot (accuracy falls as input grows), poisoning, distraction, confusion and clash, each with an example and a fix." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Cinco cartões descrevendo modos de falha de contexto: deterioração de contexto (a precisão cai conforme a entrada cresce), envenenamento, distração, confusão e conflito, cada um com um exemplo e uma correção.</span>
  </span>

<em>Figura 3. A deterioração de contexto é o efeito geral do tamanho; os outros quatro descrevem qual tipo de token ruim entrou.</em></p>
<p><strong>Deterioração de contexto.</strong> O termo vem do relatório técnico da Chroma <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14 de julho de 2025). Em 18 modelos, o desempenho se tornou menos confiável conforme o comprimento da entrada crescia, mesmo em tarefas simples de recuperação. Distratores pioravam a situação, e no LongMemEval todo modelo pontuou mais em um prompt focado de cerca de 300 tokens do que no prompt completo de cerca de 113 mil tokens. Um resultado mais antigo aponta na mesma direção: os modelos recuperam informações no início e no fim de uma entrada longa melhor do que no meio (<a href="https://arxiv.org/abs/2307.03172">Liu et al., "Perdido no Meio", 2023</a>). Para um exame mais detalhado de por que a deterioração acontece e estratégias de recuperação contra ela, veja <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Mantendo Agentes de IA Fundamentados: Estratégias de Engenharia de Contexto que Previnem a Deterioração de Contexto</a>.</p>
<p>Os outros quatro nomes vêm do post de Drew Breunig <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22 de junho de 2025), que credita o relatório DeepMind Gemini 2.5 por destacar o envenenamento:</p>
<ul>
<li><strong>Envenenamento de contexto.</strong> Uma alucinação ou fato errado entra no contexto e é referenciado repetidamente. O agente Pokemon do Gemini 2.5 perseguiu objetivos impossíveis depois que informações incorretas sobre o estado do jogo entraram em suas notas.</li>
<li><strong>Distração de contexto.</strong> O histórico cresce tanto que o modelo se apoia nele em vez de seu treinamento, repetindo ações passadas. Breunig cita o agente Gemini além de cerca de 100 mil tokens (anedótico) e um estudo da Databricks em que a correção do Llama 3.1 405b começou a cair por volta de 32 mil tokens.</li>
<li><strong>Confusão de contexto.</strong> Conteúdo supérfluo, muitas vezes ferramentas demais, reduz a qualidade das respostas. Em um estudo que ele cita, um Llama 3.1 8b quantizado falhou em uma tarefa com 46 ferramentas disponíveis e teve sucesso com 19.</li>
<li><strong>Conflito de contexto.</strong> Partes do contexto se contradizem, tipicamente uma tentativa inicial errada ao lado de informações corretas posteriores. Quando pesquisadores da Microsoft e da Salesforce dividiram prompts de benchmark em vários turnos, o desempenho caiu 39% em média (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Trate-os como um vocabulário de depuração: abra o rastro, leia o contexto exato da etapa que falhou e nomeie qual dos cinco você está vendo.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Técnicas de engenharia de contexto que funcionam<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quase toda técnica faz uma de quatro coisas: escreve o contexto para fora da janela, seleciona-o de volta, comprime-o ou isola-o em uma janela separada. Esse agrupamento vem do <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> da LangChain (2 de julho de 2025); o guia da Anthropic descreve o mesmo conjunto como compactação, anotações, subagentes e recuperação just-in-time.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Um mapa de quatro colunas de técnicas: escrever (notas estruturadas, gravações de memória, saída de ferramentas descarregada, arquivos de regras), selecionar (carregamento just-in-time, recuperação de conhecimento, ferramentas, memória e código), comprimir (compactação, limpeza de resultados de ferramentas, poda, filtros de saída), isolar (subagentes, sandboxes, campos de estado, escopo por locatário), com os modos de falha que cada uma aborda.</span>
  </span>

<em>Figura 4. Técnicas agrupadas pelo que fazem com a janela de contexto. Itens em teal são cargas de trabalho de banco de dados vetorial.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Recuperação e carregamento just-in-time (selecionar)</h3><p>Mantenha referências leves no contexto, como caminhos de arquivo, IDs ou consultas de busca, e carregue o conteúdo somente quando o agente precisar. Agentes de codificação fazem isso com <code translate="no">grep</code> e leituras de arquivos. Para qualquer coisa que não seja endereçável por nome exato (um documento de design que discute “rate limiting” sem usar seu termo de busca, uma memória de três semanas atrás, a ferramenta certa entre 200), você precisa de recuperação semântica: gere o embedding da consulta, busque em um índice e coloque os poucos melhores resultados no contexto. A recuperação híbrida, que combina vetores densos com <a href="https://milvus.io/docs/full-text-search.md">busca de texto completo BM25</a>, captura tanto paráfrases quanto identificadores exatos.</p>
<p>Recuperação também é a principal correção para confusão. Menos blocos, porém mais relevantes, vencem mais blocos.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Compactação e sumarização (comprimir)</h3><p>Quando o histórico se aproxima de um limite, resuma-o e continue a partir do resumo. A Anthropic recomenda começar pela forma mais leve: limpar resultados antigos de ferramentas sobre os quais o agente já agiu. A compactação é lossy (com perda de informação), e um resumo ruim pode envenenar todas as etapas seguintes. Portanto, mantenha as interações recentes verbatim, preserve decisões e perguntas em aberto explicitamente e teste o prompt do seu sumarizador contra rastros de execução da mesma forma que testaria qualquer outra coisa.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Antes e depois da compactação: no gatilho de 75%, a janela contém instruções, conhecimento, interações antigas longas verbatim e resultados de ferramentas já utilizados; depois de limpar os resultados consumidos e resumir as interações antigas, ela contém um resumo curto de decisões e perguntas em aberto, referências aos resultados limpos, interações recentes verbatim e espaço livre.</span>
  </span>

<em>Figura 5. Compactação, primeiro o passo mais leve. Alturas ilustrativas.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Subagentes e isolamento (isolar)</h3><p>Entregue uma tarefa focada a um subagente com sua própria janela limpa e faça com que ele retorne apenas um resultado condensado. A Anthropic relata que subagentes que exploram com dezenas de milhares de tokens normalmente retornam de 1.000 a 2.000 tokens ao agente principal. O isolamento é a correção mais forte para conflito (clash): as tentativas fracassadas permanecem na janela do subagente e nunca chegam à janela principal. O custo é mais tokens no total e o risco de perder detalhes na passagem de bastão.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Um agente principal envia tarefas focadas a três subagentes (buscar no codebase, ler os documentos de design, reproduzir a falha); cada um explora em sua própria janela com dezenas de milhares de tokens e retorna um resultado de 1.000 a 2.000 tokens, de modo que becos sem saída nunca chegam à janela principal.</span>
  </span>

<em>Figura 6. Isolamento com subagentes.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Seleção de ferramentas via recuperação (selecionar)</h3><p>Em vez de enviar o esquema de todas as ferramentas em toda chamada, indexe as descrições das ferramentas e recupere apenas as poucas que correspondem à solicitação atual. O artigo RAG-MCP relatou uma precisão de seleção de ferramentas de 43,13% contra uma linha de base de 13,62% quando a lista completa de ferramentas estava no prompt, ao mesmo tempo que reduziu os tokens do prompt em mais da metade (<a href="https://arxiv.org/abs/2505.03275">Gan e Sun, maio de 2025</a>). Combine a correspondência semântica com filtros rígidos: permissões, locatário, nível de risco. O design abaixo mostra como.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Notas estruturadas (escrever)</h3><p>Deixe o agente manter seu plano e suas notas de trabalho fora da janela e relê-las quando necessário. As notas sobrevivem à compactação, e o rascunho (scratchpad) vira um pequeno registro que o agente reescreve em vez de uma transcrição sempre crescente. Para memória que precisa durar entre sessões, grave fatos duráveis em um armazenamento com procedência (quem, quando, de qual fonte), para que uma nota errada possa ser encontrada e removida. Nosso <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artigo sobre memória de agentes</a> mostra um design no Milvus para isso: um log de eventos somente-anexação (append-only) e uma wiki curada reconstruída offline.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Correspondência entre técnicas e falhas</h3><table>
<thead>
<tr><th>Sintoma no rastro</th><th>Modo de falha provável</th><th>Primeira coisa a tentar</th></tr>
</thead>
<tbody>
<tr><td>Ferramenta errada selecionada, ou uma ferramenta alucinada a partir de um nome semelhante</td><td>Confusão</td><td>Recupere as top-k ferramentas; reforce as descrições das ferramentas</td></tr>
<tr><td>O agente repete uma ação que já tentou</td><td>Distração</td><td>Limpe os resultados de ferramentas já consumidos; compacte antes</td></tr>
<tr><td>O agente cita um “fato” que veio de seu próprio erro anterior</td><td>Envenenamento</td><td>Valide antes de escrever notas ou memória; recomece a partir de um resumo limpo</td></tr>
<tr><td>A resposta final mistura um palpite errado inicial com evidência posterior</td><td>Conflito (clash)</td><td>Pode tentativas fracassadas; empurre a exploração para um subagente</td></tr>
<tr><td>A qualidade cai conforme a sessão fica longa, sem nenhum item ruim específico</td><td>Deterioração (rot)</td><td>Reduza o limite de compactação; recupere menos e melhores blocos</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">Como orçar tokens na janela de contexto<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dê a cada componente um orçamento de tokens explícito, meça em relação a ele a cada chamada e reserve margem para saída e picos. Sem um orçamento, as partes que crescem (resultados de ferramentas e histórico) silenciosamente ocupam o espaço das partes que importam (instruções e evidências recuperadas).</p>
<p>Aqui está um exemplo prático para uma janela de 128 mil tokens. As alocações são um ponto de partida para ajustar com base nos seus próprios rastros, não ótimos medidos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Uma barra empilhada em escala de uma janela de 128 mil tokens: instruções 2 mil, definições de ferramentas 4 mil, conhecimento recuperado 24 mil, memória 3 mil, estado da conversa 16 mil, rascunho 3 mil, resultados atuais de ferramentas 20 mil, reserva de saída 16 mil e 40 mil de margem, com um gatilho de compactação em 96 mil.</span>
  </span>

<em>Figura 7. Orçamento de tokens ilustrativo, desenhado em escala. A compactação é acionada a 75% da janela.</em></p>
<table>
<thead>
<tr><th>Componente</th><th style="text-align:right">Orçamento (tokens)</th><th style="text-align:right">Participação</th><th>Como se mantém dentro do orçamento</th></tr>
</thead>
<tbody>
<tr><td>Instruções</td><td style="text-align:right">2.000</td><td style="text-align:right">1,6%</td><td>Prompt de sistema curto; detalhes em arquivos carregados sob demanda</td></tr>
<tr><td>Definições de ferramentas</td><td style="text-align:right">4.000</td><td style="text-align:right">3,1%</td><td>Ferramentas recuperadas top-k, não todas as ferramentas conectadas</td></tr>
<tr><td>Conhecimento recuperado</td><td style="text-align:right">24.000</td><td style="text-align:right">18,8%</td><td>Busca híbrida, 8 a 12 blocos reordenados</td></tr>
<tr><td>Memória</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3%</td><td>Filtrada por usuário e recência, deduplicada</td></tr>
<tr><td>Estado da conversa</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5%</td><td>Resumo contínuo mais as últimas interações verbatim</td></tr>
<tr><td>Rascunho / plano</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3%</td><td>Um único registro de notas que o agente reescreve</td></tr>
<tr><td>Resultados atuais de ferramentas</td><td style="text-align:right">20.000</td><td style="text-align:right">15,6%</td><td>Trunque saídas grandes; limpe após o uso</td></tr>
<tr><td>Reserva de saída</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5%</td><td><code translate="no">max_tokens</code>, incluindo raciocínio</td></tr>
<tr><td>Margem</td><td style="text-align:right">40.000</td><td style="text-align:right">31,3%</td><td>Absorve picos; a compactação é acionada antes do limite</td></tr>
<tr><td><strong>Total</strong></td><td style="text-align:right"><strong>128.000</strong></td><td style="text-align:right"><strong>100%</strong></td><td></td></tr>
</tbody>
</table>
<p>Conte com o contador de tokens do seu provedor e registre números por componente em cada rastro, em vez de estimar. Escreva limites como regras aplicáveis (“compactar a 75%”, “no máximo 12 blocos recuperados”), não como “manter o contexto pequeno”. A margem é deliberada: dada a deterioração do contexto, um último 30% vazio é mais barato do que depurar o que acontece quando ele enche. Ainda não publicamos números medidos por componente; registre os seus e ajuste as alocações com base neles.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Onde a busca vetorial se encaixa na engenharia de contexto?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A busca vetorial é a etapa de “seleção” para qualquer coisa que você não possa consultar por chave exata. Em sistemas de agentes, ela aparece em quatro lugares, todos servindo às partes dinâmicas e por etapa do orçamento acima.</p>
<table>
<thead>
<tr><th>Uso</th><th>O que é indexado</th><th>Filtro normalmente necessário</th><th>Observações</th></tr>
</thead>
<tbody>
<tr><td>Recuperação de ferramentas</td><td>Nome + descrição da ferramenta</td><td>Permissões, nível de risco, locatário</td><td>Maior ganho quando você passa de algumas dezenas de ferramentas</td></tr>
<tr><td>Recuperação de conhecimento</td><td>Blocos de documentos, tickets e wiki</td><td>Produto, versão, nível de acesso</td><td>A busca híbrida densa + BM25 ajuda com identificadores exatos</td></tr>
<tr><td>Recuperação de memória</td><td>Fatos, decisões, resumos de episódios</td><td>ID do usuário, intervalo de tempo</td><td>Veja o <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artigo sobre memória de agentes</a></td></tr>
<tr><td>Busca de código</td><td>Funções e blocos de arquivos</td><td>Repositório, branch, caminho</td><td>Complementa o <code translate="no">grep</code>, não o substitui</td></tr>
</tbody>
</table>
<p>Duas propriedades importam mais do que velocidade bruta aqui. Primeiro, <strong>busca filtrada</strong>: a recuperação para agentes quase sempre carrega um escopo (este usuário, este locatário, ferramentas somente leitura), e a <a href="https://milvus.io/docs/filtered-search.md">busca filtrada no Milvus</a> aplica filtros escalares como parte da consulta vetorial. Para memória por usuário em escala, a <a href="https://milvus.io/docs/use-partition-key.md">partition key</a> e as <a href="https://milvus.io/docs/multi_tenancy.md">estratégias de multi-tenancy</a> mantêm os dados de cada locatário separados. Segundo, <strong>recuperação híbrida</strong>: o Milvus pode executar buscas densas e esparsas (BM25) em uma única requisição e combiná-las com um reordenador (reranker) como o RRF, conforme descrito em <a href="https://milvus.io/docs/multi-vector-search.md">busca híbrida multi-vetor</a>.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">Como criar a etapa de seleção no Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A etapa de seleção é um pequeno serviço executado antes de cada chamada do modelo: ela decide quais ferramentas, documentos e memórias entram na janela e impõe o orçamento de tokens descrito acima. Abaixo está uma forma de construí-la tendo o Milvus como único armazenamento. É um design de referência, não um sistema submetido a benchmarks.</p>
<h3 id="Architecture" class="common-anchor-header">Arquitetura</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Arquitetura de um montador de contexto: para cada etapa do agente, uma consulta é construída a partir da mensagem do usuário e da etapa atual do plano; o montador recupera ferramentas de uma coleção tool_registry com filtro de política, conhecimento de uma coleção knowledge_chunks com busca híbrida e correspondência por palavras-chave, e memória das coleções memory_wiki e memory_events; uma etapa de orçamento mantém cada componente sob seu limite de tokens, ordena as partes estáveis primeiro e envia o contexto montado ao modelo enquanto registra as contagens de tokens por componente</span>
  </span>

<em>Figura 8. Um montador de contexto no Milvus. Conceitual.</em></p>
<p>Para cada etapa, o montador:</p>
<ol>
<li><strong>Constrói uma consulta</strong> a partir da mensagem mais recente do usuário e da etapa atual do plano do agente, não de todo o histórico.</li>
<li><strong>Seleciona ferramentas</strong> de <code translate="no">tool_registry</code>, filtradas por política.</li>
<li><strong>Seleciona conhecimento</strong> de <code translate="no">knowledge_chunks</code>, por significado e por identificador exato.</li>
<li><strong>Seleciona memória</strong> das duas coleções de memória descritas em <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memória de Agente após o ensaio “Dreaming” da Anthropic</a>: pesquise na wiki por direção e faça grep no log de eventos para obter detalhes.</li>
<li><strong>Aplica o orçamento</strong>: cada componente é reduzido ao seu limite, as partes estáveis vão primeiro para que o cache de prefixo funcione, e as contagens de tokens por componente são registradas com o trace.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Esquema</h3><p><code translate="no">tool_registry</code>, uma linha por ferramenta chamável:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Finalidade</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, chave primária</td><td>Servidor mais nome da ferramenta, de modo que registrar novamente um servidor faça upsert em vez de duplicar</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>Servidor MCP ou grupo de funções ao qual a ferramenta pertence</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, com analyzer e correspondência habilitados</td><td>Nome mais descrição; entrada para BM25 e correspondência por palavras-chave</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Gerado pela <a href="https://milvus.io/docs/full-text-search.md">função BM25</a> do Milvus</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> ou <code translate="no">write</code>; o principal filtro de política</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY de VARCHAR</td><td>Quais funções de agente ou locatários podem ver a ferramenta</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Desativa uma ferramenta sem excluí-la</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Tokens que a definição completa custa no prompt, contados uma vez no registro</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>A definição completa da ferramenta entregue ao modelo</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, uma linha por fragmento de documentação, chamados ou código:</p>
<table>
<thead>
<tr><th>Campo</th><th>Tipo</th><th>Finalidade</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, chave primária</td><td>ID do documento mais a posição do fragmento</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>De onde o fragmento veio, para citações e reingestão</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Filtros de escopo; versões antigas permanecem pesquisáveis, mas fora dos resultados padrão</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Quem pode vê-lo; filtrado em todas as consultas</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, com analyzer e correspondência habilitados</td><td>O fragmento; entrada para BM25 e correspondência por palavras-chave</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vetores</td><td>Embedding e BM25 para busca híbrida</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY de VARCHAR</td><td>Códigos de erro, números de chamado e nomes de símbolos extraídos na ingestão, para consultas exatas</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Tokens que o fragmento custa, contados na ingestão</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Atualidade, para desempates e verificações de conteúdo desatualizado</td></tr>
</tbody>
</table>
<p>Dois campos fazem a maior parte do trabalho. <strong><code translate="no">token_count</code> e <code translate="no">token_cost</code></strong> permitem que o montador preencha um orçamento somando números armazenados, em vez de tokenizar candidatos a cada chamada. <strong>Os campos de política</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) transformam permissões em <a href="https://milvus.io/docs/filtered-search.md">busca filtrada</a>: uma etapa de diagnóstico que filtra por <code translate="no">risk == "read"</code> nunca vê uma ferramenta de gravação, por mais semelhante que seja sua descrição. Para muitos locatários, uma <a href="https://milvus.io/docs/use-partition-key.md">chave de partição</a> no campo do locatário e as <a href="https://milvus.io/docs/multi_tenancy.md">estratégias de multi-inquilinos</a> mantêm os dados de cada locatário separados.</p>
<h3 id="Write-path" class="common-anchor-header">Caminho de gravação</h3><ul>
<li><strong>Ferramentas</strong> são gravadas quando um servidor MCP conecta ou muda. O montador gera o embedding do nome e da descrição, conta os tokens da definição completa e faz upsert por <code translate="no">tool_id</code>. O registro acontece raramente, então isso é barato.</li>
<li><strong>Conhecimento</strong> é ingerido por um pipeline: fragmentar, gerar embedding, contar tokens, inserir. Uma carga inicial grande fica mais rápida como importação em massa (o <a href="https://milvus.io/docs/integrate_with_spark.md">conector Spark</a> grava Parquet e o importa); atualizações posteriores são inserções ou upserts por <code translate="no">chunk_id</code>.</li>
<li><strong>Memória</strong> é gravada pelo agente enquanto ele trabalha, em um log de eventos somente adição, e curada offline. Esse design é abordado no <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">artigo sobre memória</a>.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Caminho de leitura: o que acontece em cada etapa</h3><ol>
<li><strong>Ferramentas.</strong> Execute uma <a href="https://milvus.io/docs/multi-vector-search.md">busca híbrida</a> (densa mais BM25, fundida com RRF) em <code translate="no">tool_registry</code>, filtrada por <code translate="no">enabled</code>, <code translate="no">risk</code> e função. Percorra os resultados em ordem e adicione ferramentas enquanto a soma de <code translate="no">token_cost</code> permanecer sob o orçamento de ferramentas (4.000 tokens no exemplo acima). Inclua sempre uma pequena meta-ferramenta <code translate="no">search_tools</code>, para que o agente possa pedir mais ferramentas quando os principais resultados não forem suficientes.</li>
<li><strong>Conhecimento.</strong> Execute uma busca híbrida em <code translate="no">knowledge_chunks</code>, filtrada por produto, versão e nível de acesso. Quando a solicitação contém um identificador exato (um código de erro, um nome de função, um número de chamado), execute também uma consulta literal, para que o fragmento que o contém nunca seja perdido para uma paráfrase com pontuação maior. Uma simples <a href="https://milvus.io/docs/keyword-match.md">correspondência por palavras-chave</a> não é suficiente por si só: o analyzer pode dividir <code translate="no">PAY-1042</code> em <code translate="no">pay</code> e <code translate="no">1042</code> e corresponder a qualquer um dos tokens. Extraia identificadores em um <a href="https://milvus.io/docs/array_data_type.md">campo de array</a> <code translate="no">identifiers</code> na ingestão e filtre por ele, ou use <a href="https://milvus.io/docs/phrase-match.md">correspondência por frase</a> ou um padrão <code translate="no">LIKE</code> no texto indexado por NGRAM. Reordene e, em seguida, adicione fragmentos enquanto a soma de <code translate="no">token_count</code> permanecer sob o orçamento de conhecimento.</li>
<li><strong>Memória.</strong> Pesquise a wiki de memória pelo tópico relevante e, em seguida, faça grep no log de eventos dentro dos eventos que essa página cita, dentro do orçamento de memória.</li>
<li><strong>Monte</strong> Coloque instruções e definições de ferramentas primeiro, já que são o que menos muda; depois conhecimento, memória, estado da conversa e o rascunho. Registre a contagem de tokens de cada componente no trace.</li>
<li><strong>Compacte se necessário.</strong> Se o total ultrapassar o gatilho de compactação (75% da janela no exemplo), limpe primeiro os resultados de ferramentas já consumidos e depois resuma as interações mais antigas.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Exemplo prático de preenchimento de um orçamento de ferramentas de 4.000 tokens: a busca híbrida classifica ferramentas somente leitura, uma ferramenta de gravação é removida pelo filtro, o montador adiciona custos de tokens armazenados em ordem de classificação e para antes da ferramenta que ultrapassaria 4.000, enviando seis ferramentas totalizando 3.850 tokens mais uma meta-ferramenta search_tools</span>
  </span>

<em>Figura 9. Preenchendo o orçamento de ferramentas a partir de custos de tokens armazenados. Números ilustrativos.</em></p>
<p>O mesmo padrão cobre a busca de código: indexe funções e fragmentos de arquivos com repositório, branch e caminho como filtros, e use correspondência por palavras-chave para nomes de símbolos. Para código estruturado, índices de símbolos e <code translate="no">grep</code> simples ainda são a primeira medida mais barata; a busca semântica conquista seu lugar em repositórios grandes ou desconhecidos. Nosso apanhado de <a href="https://milvus.io/blog/claude-code-context-management-tools.md">ferramentas de código aberto para gerenciamento de contexto do Claude Code</a> compara as duas abordagens.</p>
<p><strong>Por que recuperar ferramentas?</strong> Com uma dúzia de ferramentas, você poderia enviá-las todas. O padrão compensa quando servidores MCP conectados o levam a dezenas ou centenas de ferramentas, que é de onde vêm os resultados de confusão acima. Ainda não executamos nosso próprio benchmark de seleção de ferramentas, então os números RAG-MCP acima são a melhor referência pública para o tamanho do efeito.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Uma lista de verificação para engenharia de contexto em produção<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Registre o contexto montado para cada chamada do modelo, com contagens de tokens por componente.</li>
<li>Defina orçamento para cada componente; compacte bem abaixo do tamanho da janela.</li>
<li>Coloque o conteúdo estável primeiro para que o cache de prefixo funcione.</li>
<li>Recupere ferramentas, documentos e memórias por etapa, com filtros de escopo.</li>
<li>Limpe resultados de ferramentas já consumidos; mova saídas grandes para fora da janela e mantenha uma referência.</li>
<li>Valide antes de gravar em notas ou memória e mantenha a proveniência.</li>
<li>Transfira exploração ruidosa para subagentes.</li>
<li>Classifique uma falha (degradação, envenenamento, distração, confusão, conflito) antes de alterar prompts.</li>
</ol>
<p>Agentes que executam entre sessões também precisam de memória durável, que é tanto um problema de armazenamento quanto de contexto. <strong><a href="https://cloud.zilliz.com/signup">Crie a etapa de seleção e a memória do agente no Zilliz Cloud — plano gratuito</a></strong>, ou execute o <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> localmente no Docker.</p>
<h2 id="FAQ" class="common-anchor-header">Perguntas frequentes<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">O que é engenharia de contexto em termos simples?</h3><p>Engenharia de contexto é escolher o que um modelo de IA vê a cada vez que é chamado. Para um agente, isso significa selecionar instruções, definições de ferramentas, documentos recuperados, memórias, histórico de conversa e anotações que entram na janela de contexto, e deixar todo o resto de fora. O objetivo é dar ao modelo informação suficiente para que o próximo passo tenha sucesso sem sobrecarregá-lo com tokens irrelevantes ou contraditórios.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">A engenharia de contexto está substituindo a engenharia de prompt?</h3><p>Não. A engenharia de prompt faz parte da engenharia de contexto. Você ainda precisa de instruções claras e bem estruturadas, mas em sistemas de agentes as instruções geralmente são uma pequena parcela dos tokens. A maior parte do contexto é composta por definições de ferramentas, dados recuperados e histórico, então a maioria dos problemas de qualidade vem do que é selecionado e mantido, que é a parte da engenharia de contexto do trabalho.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">O que é apodrecimento de contexto (context rot)?</h3><p>Apodrecimento de contexto é a queda na precisão do LLM conforme o tamanho da entrada cresce, mesmo quando a tarefa permanece simples. A Chroma cunhou o termo em um relatório técnico de julho de 2025 que testou 18 modelos e descobriu que o desempenho se tornava menos confiável com entradas mais longas e com conteúdo que distrai. A lição prática é enviar menos tokens, porém mais relevantes, em vez de depender de uma grande janela de contexto. Aprofundamos isso em <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Mantendo Agentes de IA Fundamentados</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Qual deve ser o tamanho do contexto do meu agente?</h3><p>Defina o tamanho pelo orçamento, não pelo máximo do modelo. Um ponto de partida viável é alocar limites explícitos de tokens por componente (instruções, ferramentas, conhecimento recuperado, memória, histórico, anotações, saída) e acionar a compactação em torno de 70-80% da janela, deixando o restante como margem. Depois, meça as contagens reais de tokens por componente em seus traces e ajuste a partir daí.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Como um banco de dados vetorial ajuda na engenharia de contexto?</h3><p>Um banco de dados vetorial cuida da etapa de "seleção" para conteúdo que não pode ser consultado por chave exata. Ele recupera as poucas ferramentas, trechos de documentos, pedaços de código ou memórias relevantes para o passo atual, filtrados por usuário, locatário ou permissão, de modo que apenas esses cheguem ao modelo. Isso mantém pequenas as partes dinâmicas do contexto, o que combate a confusão de contexto e o apodrecimento de contexto.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Devo usar subagentes ou compactação para tarefas longas?</h3><p>Use compactação quando o histórico de um único agente cresce, mas o trabalho é um fluxo único; ela mantém a continuidade ao custo de alguns detalhes. Use subagentes quando a tarefa tem partes separáveis, como pesquisar uma base de código ou ler muitos documentos, pois cada subagente explora em uma janela limpa e retorna apenas um resultado curto. Muitos agentes de produção usam ambos.</p>
