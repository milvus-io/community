---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLMs em Busca Agêntica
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
  Testamos o Jev em DeepSearcher, MemSearch e Vector Graph RAG para ver onde ele
  melhora a latência de decisão e o custo—e onde reordenadores dedicados e LLMs
  ainda vencem.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> tem recebido muita atenção ultimamente, e eu entendo por quê.</p>
<p>A maioria dos LLMs é projetada para gerar texto. O <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, o primeiro modelo System One da TypeSafe AI, adota uma abordagem diferente. Forneça a ele algum contexto e uma pergunta, e ele retorna uma decisão diretamente: uma escolha, uma pontuação ou um julgamento verdadeiro/falso. Nenhuma resposta longa para gerar, o que significa que essas decisões podem ser muito mais rápidas e baratas.</p>
<p>O primeiro caso de uso que veio à mente foi a <strong>busca agêntica</strong>.</p>
<p>Os agentes de busca tomam decisões constantemente. Devem continuar pesquisando ou parar? Quais memórias recuperadas valem a pena manter? Quais relações devem seguir para encontrar uma resposta? Hoje, muitas dessas decisões são tratadas por LLMs de propósito geral, embora a saída esperada seja frequentemente apenas uma pontuação ou um sim/não.</p>
<p>Se o Jev puder tomar essas decisões com a mesma qualidade, mas mais rápido e a um custo menor, isso pode mudar a forma como construímos pipelines de busca agêntica.</p>
<p>Então decidi colocá-lo à prova.</p>
<p>Integrei o Jev em três de nossos projetos de código aberto—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a> e <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—e o comparei com os modelos já usados em seus fluxos de recuperação.</p>
<p>Os três experimentos cobriram tarefas cada vez mais difíceis, desde decidir quando parar de pesquisar até reordenar memórias e filtrar relações na recuperação multi-salto. Os resultados me deram uma visão muito mais clara de onde o Jev funciona bem e onde um modelo mais especializado ou poderoso ainda faz sentido.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLMs em Busca Agêntica: Mesma Revocação, Jev Toma Decisões 4x Mais Rápidas<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Em 2025, o Deep Research da OpenAI chamou muita atenção para a busca agêntica: em vez de recuperar informações uma única vez e produzir uma resposta imediatamente, um agente pesquisa de forma iterativa, usando o que aprendeu para decidir o que fazer em seguida.</p>
<p>Construímos e disponibilizamos como código aberto o <a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a> em torno dessa ideia, permitindo que agentes pesquisem dados privados de forma iterativa para responder perguntas complexas. Uma decisão nesse processo é particularmente interessante: <strong>O agente tem evidências suficientes para parar de pesquisar?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Normalmente, usamos um LLM para fazer esse julgamento. Mas não é pedido ao modelo que responda à pergunta do usuário. Ele só precisa olhar o histórico de pesquisa atual e decidir se outra rodada de recuperação é necessária.</p>
<p>Isso parecia uma tarefa ideal para o Jev.</p>
<p>Usei 100 perguntas multi-salto dos dados de avaliação do DeepSearcher e comparei o Jev 1.13.0 com o serviço DeepSeek Flash usado em nosso fluxo de trabalho atual. Ambos os modelos receberam o mesmo histórico de pesquisa registrado e tomaram decisões de parada contra as mesmas trajetórias de pesquisa, com um máximo de sete rodadas.</p>
<p>Aqui está o que encontramos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Os resultados de recuperação foram quase idênticos. Ambos os modelos alcançaram 93,25% de Recall@5, e o Jev precisou de aproximadamente o mesmo número de rodadas de pesquisa.</p>
<p>Mas o Jev foi muito mais rápido. A latência mediana de resposta da API caiu de 2,23 segundos para 0,55 segundos—cerca de uma <strong>melhoria de 4x</strong>. O custo estimado das decisões de parada também foi cerca de <strong>7,5x menor</strong>.</p>
<p>Essa é uma troca bem boa.</p>
<p>Para ser preciso, essas métricas medem a etapa de decisão de parada, não todo o pipeline de busca agêntica. As estimativas de custo excluem recuperação, geração de respostas intermediárias e outras chamadas de modelo. O Recall@5 também mede a recuperação de evidências, e não a precisão da resposta final.</p>
<p>E embora os dois modelos tenham alcançado a mesma recuperação agregada, eles nem sempre tomaram decisões de parada idênticas. Ainda assim, para essa carga de trabalho, o Jev entregou a mesma qualidade de recuperação agregada a uma fração da latência e do custo de decisão.</p>
<p>Eu acho que o motivo é simples. O modelo não precisa gerar uma explicação nem raciocinar através de uma pergunta aberta. A tarefa é sempre a mesma: dadas as evidências coletadas até agora, há informação suficiente para responder?</p>
<p>Depois que a pergunta é formulada dessa forma, o sistema só precisa de uma decisão estruturada.</p>
<p><strong>Para esse tipo de decisão bem definida dentro de um loop de busca, eu me sentiria confortável em substituir o LLM de propósito geral pelo Jev.</strong></p>
<p>Claro, decidir quando parar de pesquisar é relativamente simples. Eu queria ver se o Jev conseguiria se sair tão bem quando o julgamento em si se tornasse mais exigente.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLMs em Reordenação de Memória de Agente: Jev Ajuda, mas um Reranker Dedicado Ainda Vence<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Já tínhamos testado o Jev em benchmarks públicos de recuperação e descobrimos que ele poderia se sair surpreendentemente bem contra rerankers dedicados, às vezes até superando-os. Mas benchmarks públicos nem sempre refletem o que acontece com dados especializados e específicos de cada aplicação.</p>
<p>Para o segundo experimento, escolhi uma carga de trabalho bem diferente da recuperação comum de documentos: pesquisar na memória de um agente de codificação.</p>
<p>Nosso projeto de código aberto <a href="https://github.com/zilliztech/memsearch">MemSearch</a> dá aos agentes de codificação, como Claude Code e Codex, memória persistente. Ele armazena conversas de desenvolvimento e experiência acumulada em arquivos Markdown, permitindo que os agentes recuperem contexto relevante mesmo após o término de uma sessão.</p>
<p>Para este teste, usamos as 2.172 perguntas existentes do MemSearch, cobrindo consultas em chinês e suas traduções para o inglês. Mantivemos a recuperação inicial de candidatos fixa usando embeddings densos BGE-M3 e comparamos três abordagens: o ranking original por embeddings sem reordenação, o Jev e o Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>O Jev claramente melhorou os resultados.</p>
<p>Ele elevou o Recall@5 de 74,71% para 79,41%, um ganho de 4,70 pontos percentuais. Ou seja, fez mais do que simplesmente reproduzir a ordem original dos embeddings. Ele conseguiu reconhecer memórias úteis que a recuperação inicial não havia classificado de forma alta o suficiente. Mas o Voyage rerank-3 ainda teve um desempenho melhor, chegando a 81,87% de Recall@5.</p>
<p>A diferença foi ainda mais perceptível no MRR@10, onde o Voyage foi substancialmente melhor em colocar o primeiro resultado relevante perto do topo. Vimos o mesmo padrão geral tanto em chinês quanto em inglês.</p>
<p>O que me surpreendeu foi a comparação de custos. Para essa carga de trabalho, o custo estimado de reordenação do Jev foi de cerca de <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0,120 para o Voyage. O Jev também não foi mais barato.</p>
<p>Meu palpite é que a reordenação de memórias pode exigir mais raciocínio do que parece à primeira vista. A memória de um agente de codificação não é apenas uma coleção de fatos independentes. Ela frequentemente contém uma sequência de eventos: um erro, várias tentativas de correção, uma abordagem que falhou e, eventualmente, uma solução que funcionou. Para classificar essas memórias corretamente, o modelo pode precisar entender como esses eventos se relacionam entre si. Isso vai além de reconhecer se dois trechos de texto são semanticamente semelhantes.</p>
<p>Este experimento não prova que é por isso que o Jev ficou para trás, mas é uma explicação plausível. O Jev é projetado para tomar decisões rápidas em vez de gerar um processo de raciocínio extenso, e algumas tarefas de classificação podem se beneficiar desse raciocínio adicional.</p>
<p>Por enquanto, <strong>eu ainda escolheria um reranker dedicado, como o Voyage, para essa carga de trabalho específica de busca em memória.</strong> Ele nos deu melhor qualidade de recuperação e menor custo estimado.</p>
<p>O resultado também me lembrou por que testar com dados reais da aplicação é importante. Um modelo que parece excelente em um benchmark público pode se comportar de forma bem diferente quando está classificando as informações confusas e altamente contextuais que sua aplicação realmente usa.</p>
<p>O próximo experimento levou o Jev mais longe, para uma tarefa de recuperação em que entender as relações entre as evidências é fundamental para obter a resposta certa.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLMs em Recuperação de Grafo Multi-Salto: Jev é Melhor que GPT-4o-mini, mas Não GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nosso terceiro projeto, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, combina busca vetorial com relações entre entidades. Em vez de depender apenas de documentos recuperados individualmente, ele pode seguir conexões entre entidades para responder a perguntas que exigem múltiplas informações.</p>
<p>No Vector Graph RAG, um LLM de propósito geral originalmente cuidava dessa etapa de classificação e filtragem de relações. É também uma das partes mais lentas do pipeline. Muitas relações candidatas podem ser retornadas; a entrada pode ficar longa, e o modelo precisa analisá-las antes de retornar sua seleção.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Então substituí essa etapa pelo Jev e a testei contra o GPT-4o-mini e o GPT-5-mini.</p>
<p>Avaliamos 500 perguntas de cada um dos conjuntos MuSiQue e HotpotQA, usando as mesmas relações candidatas e a mesma configuração de recuperação de passagens em todos os modelos comparados.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>O Jev superou o GPT-4o-mini em ambos os conjuntos de dados.</p>
<p>No HotpotQA, ele alcançou 93,50% de Recall@5, apenas um ponto percentual atrás do GPT-5-mini. Esse é um resultado respeitável para um modelo projetado em torno de decisões rápidas e estruturadas.</p>
<p>Mas a diferença aumentou no MuSiQue.</p>
<p>O Jev alcançou 68,87%, em comparação com os 73,00% do GPT-5-mini, uma diferença de 4,13 pontos percentuais. Os resultados publicados do HippoRAG 2 também foram mais altos, embora esses números históricos venham de configurações de avaliação diferentes e não sejam uma comparação direta frente a frente.</p>
<p>O resultado do MuSiQue é particularmente interessante.</p>
<p>Nesse tipo de recuperação, você nem sempre pode julgar a relevância olhando para uma relação isoladamente. Um candidato pode só se tornar útil quando você entende como ele se conecta a vários outros fatos.</p>
<p>Um LLM generativo tem mais flexibilidade para processar essas dependências antes de escolher o que manter. O Jev não gera esse tipo de raciocínio intermediário.</p>
<p>Isso não significa necessariamente que o Jev não consiga lidar com julgamentos complicados. Mas sugere que <strong>à medida que as relações se tornam mais complexas, a capacidade de raciocinar sobre várias evidências pode importar mais do que a velocidade bruta de decisão.</strong></p>
<p>Para perguntas multi-salto difíceis, eu ainda tenderia a escolher um modelo generativo mais forte.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">O Jev compensa a diferença de qualidade em custo e latência?<button data-href="#Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Não tão drasticamente quanto fez no primeiro experimento.</p><p>Estimamos o custo de API da etapa de filtragem de relacionamentos em aproximadamente <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span> 3.30 para o GPT-4o-mini e US$ 6–9 para o GPT-5-mini.</p>
<p>Portanto, o Jev era substancialmente mais barato do que o GPT-5-mini sob essas premissas, mas apenas um pouco mais barato do que o GPT-4o-mini. Algumas configurações do HippoRAG 2 ainda podem ser mais baratas, principalmente porque seus prompts de filtragem são bem mais curtos.</p>
<p><strong>A principal vantagem potencial do Jev aqui era a latência.</strong></p>
<p>Nossos cenários de latência estimaram de 1.2 a 4 segundos para o Jev, em comparação com 4 a 10 segundos para o GPT-4o-mini e 10 a 30 segundos para o GPT-5-mini. Essas são estimativas ilustrativas de resposta da API, e não um benchmark de latência controlado e medido, mas mostram por que vale a pena considerar o Jev quando o tempo de resposta é importante.</p>
<p><strong>Eu usaria o Jev para essa carga de trabalho? Depende.</strong></p>
<p>Se eu precisasse da melhor qualidade de recuperação em perguntas difíceis de múltiplos saltos, manteria o modelo mais forte. Se eu pudesse aceitar uma queda de alguns pontos percentuais no recall de evidências em troca de uma seleção de relacionamentos mais rápida, valeria a pena testar o Jev.</p>
<p>Eu também consideraria uma abordagem completamente diferente: em vez de construir um pipeline de filtragem de relacionamentos mais complicado, usar busca agêntica iterativa e deixar o Jev lidar com as decisões de parada. Nosso primeiro experimento sugere que esse pode ser um caminho promissor, embora precisássemos de uma avaliação separada para comparar os sistemas completos.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">O que esses experimentos me dizem sobre o Jev<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Depois de testar o Jev nesses três projetos, tenho uma ideia melhor do que ele faz bem. Não o usaria como um substituto universal para LLMs. O desempenho dele depende muito do tipo de decisão que você pede que ele tome.</p>
<p>Para mim, o caso de uso mais forte é <strong>decisões semânticas de alta frequência com saídas curtas e estruturadas</strong>. Isso inclui as decisões de parada de busca que testamos, mas também vejo potencial em roteamento de consultas, filtragem de dados, avaliação de qualidade, cache semântico e reranking com critérios de negócio específicos. Seleção de ferramentas, invocação de Skills e ações no navegador são outras possibilidades interessantes.</p>
<p>Essas aplicações ainda precisam de avaliações próprias, é claro.</p>
<p>O que é atraente é que muitas dessas decisões costumavam exigir modelos separados e específicos para cada tarefa, se quiséssemos torná-las rápidas e baratas. Com o Jev, podemos potencialmente reutilizar um único modelo em diferentes decisões, alterando o contexto e os critérios que fornecemos. Isso pode simplificar consideravelmente as arquiteturas de agentes.</p>
<p>Ao mesmo tempo, nosso experimento com MemSearch nos lembra que um modelo de decisão geral nem sempre é preferível a um especializado. Se um reranker dedicado for ao mesmo tempo melhor e mais barato, há poucos motivos para substituí-lo.</p>
<p><strong>Acho que a maior oportunidade do Jev está nas partes de um fluxo de trabalho de agente em que usamos um LLM simplesmente porque precisamos de um julgamento semântico, e não porque precisamos de geração de texto ou raciocínio estendido.</strong></p>
<p>Essas decisões acontecem constantemente em sistemas de agentes modernos. Torná-las mais rápidas e baratas pode abrir mais espaço para o raciocínio caro que realmente precisa de um modelo generativo poderoso.</p>
<p>É para lá que vou olhar a seguir.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Código, Benchmarks e Leitura Complementar<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Disponibilizamos o trabalho de avaliação para qualquer pessoa que queira reproduzir os resultados ou testar o Jev em suas próprias cargas de trabalho de busca.</p>
<p>Você pode encontrar o <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">experimento de decisão de parada do DeepSearcher</a>, a <a href="https://github.com/zilliztech/memsearch/pull/758">implementação e avaliação de reranking do MemSearch</a> e o <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">experimento de reranking de relacionamentos do Vector Graph RAG</a> no GitHub.</p>
<p>Para mais informações sobre o Jev, consulte a <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">apresentação da TypeSafe AI</a> e a <a href="https://docs.typesafe.ai/introduction">documentação da API</a>. Há também um projeto comunitário interessante, o <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, que experimenta o Jev para agentes de navegador.</p>
<p>Se você está construindo um sistema de busca agêntica, eu começaria com uma das decisões frequentes e bem definidas atualmente tratadas por um LLM generativo. Meça o que muda ao substituí-lo pelo Jev — não apenas a latência da API, mas também a qualidade dos resultados a jusante.</p>
<p>Você pode descobrir, como nós descobrimos, que algumas dessas chamadas de LLM nem precisam ser chamadas de LLM.</p>
