---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Verbesserung von Vector Graph RAG durch zweistufiges Jev-Reranking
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
  Vector Graph RAG kombiniert Multi-Hop-Retrieval in Milvus mit zweistufigem
  Jev-Reranking, um den Evidence-Recall und den beobachteten
  Qualitäts-Latenz-Tradeoff zu verbessern.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>In <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLMs in Agentic Search</a> haben wir Jev, ein Modell, das strukturierte Entscheidungen zurückgibt, bei Aufgaben wie der Entscheidung, wann ein Suchagent anhalten soll, und der Neubewertung seiner Erinnerungen getestet. Diese Bewertungen kommen in einem Suchworkflow häufig vor, bei dem die Anwendung oft nur einen Score oder eine Ja/Nein-Antwort benötigt.</p>
<p>Diesmal haben wir diese Arbeit in <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a> fortgesetzt, unserem Open-Source-Projekt für Multi-Hop-Retrieval mit Milvus. Es speichert Entitäten, Beziehungen und Quellpassagen in Milvus, die über IDs verknüpft sind. Die Vektorsuche findet die Ausgangspunkte, und ID-Lookups erweitern den verbundenen Graphen, ohne dass eine separate Graphdatenbank erforderlich ist.</p>
<p>Das ursprüngliche Design lieferte bereits eine starke Multi-Hop-Recall-Leistung mit einem einzigen LLM-Durchlauf zur Beziehungsauswahl. Wir wollten diese Retrieval-Qualität erhalten und gleichzeitig die Neubewertungszeit reduzieren. Unsere erste Jev-Integration ließ die Milvus-Suchen und die Graph-Erweiterung unverändert; die neueste Version bewertet zusätzlich die Quellpassagen, die diese Beziehungen zurückliefern.</p>
<p>Wir haben nun eine zweistufige Jev-Pipeline in das Projekt integriert. Jev wählt zunächst Beziehungen aus und ordnet dann deren Quellpassagen zusammen mit Kandidaten aus der direkten Vektorsuche. Auf MuSiQue und 2Wiki verbesserte die aktualisierte Pipeline den durchschnittlichen Recall@5 von Jev 1.13 um 6,03 Prozentpunkte. Das zweistufige Jev 1.14 erreichte 86,61 %, den höchsten Wert unter den von uns verglichenen Konfigurationen.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">Was sich durch die zweistufige Jev-Neubewertung ändert<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die aktualisierte Pipeline behält dieselbe Entitätssuche, Beziehungssuche und Graph-Erweiterung bei. Jev trifft dann zwei Arten von Bewertungen.</p>
<p><strong>Stufe 1 wählt Beziehungen aus.</strong> Jev bewertet die erweiterten Beziehungen im Hinblick auf die Frage. Dabei müssen Verbindungen erhalten bleiben, die zu Belegen führen, einschließlich Zwischenbeziehungen, die die Frage für sich genommen nicht beantworten können. Wir rufen die Quellen dieser Beziehungen ab und führen sie mit Passagen zusammen, die über die direkte Vektorsuche gefunden wurden. Nach der Deduplizierung tragen beide Retrieval-Pfade zum Kandidatenpool für Passagen bei.</p>
<p><strong>Stufe 2 ordnet Passagen.</strong> Jev bewertet die vollständigen Kandidatenpassagen und beurteilt, wie gut sie zur Beantwortung der Frage beitragen. Diese Bewertungen verwenden wir, um die endgültigen Retrieval-Ergebnisse zu ordnen.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Wie die beiden Jev-Stufen in Vector Graph RAG passen<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Multi-Hop-Retrieval muss Fakten verbinden, die über verschiedene Passagen verteilt sein können und mit unterschiedlichen Namen ausgedrückt werden. Eine relevante Passage kann schwer zu finden sein, wenn die Frage die Entität auslässt, die sie mit der Antwort verbindet. Vector Graph RAG kombiniert semantische Suche mit Entitätsbeziehungen, damit das Retrieval diesen Verbindungen folgen kann.</p>
<p>Während der Indizierung extrahieren wir Entitäten und Beziehungen aus dem Quelltext. Entitäten, Beziehungen und Passagen werden getrennt in Milvus gespeichert und über IDs verknüpft. Entitäts- und Beziehungs-Embeddings unterstützen die anfänglichen Ähnlichkeitssuchen; ID-Lookups folgen dann den Graph-Verbindungen und rufen deren Quelltext ab.</p>
<p>Das verschafft dem Projekt einen praktischen architektonischen Vorteil: Die Vektordatenbank enthält auch den logischen Graphen. Multi-Hop-Beleg-Retrieval nutzt Milvus sowohl für die Ähnlichkeitssuche als auch für Lookups verbundener Daten, ohne eine separate Graphdatenbank hinzuzufügen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Vector Graph RAG speichert seinen logischen Graphen in Milvus und kombiniert Vektorsuche mit ID-basierter Erweiterung, um verbundene Belege abzurufen.</p>
<p>Betrachten wir eine Frage wie:</p>
<p><em>Welche Nebenwirkungen sollten bei der Erstlinienbehandlung von Typ-2-Diabetes berücksichtigt werden?</em></p>
<p>Angenommen, das Korpus identifiziert Metformin in einer Passage als Erstlinienbehandlung und beschreibt seine Nebenwirkungen in einer anderen. Die Frage nennt Metformin nicht. Das Retrieval muss das Medikament identifizieren und dann seinen Verbindungen folgen, um die Belege für die Nebenwirkungen zu finden.</p>
<p>Die ersten vier Schritte unten beschreiben den ursprünglichen Retrieval-Pfad. Die Jev-Änderungen sind dort markiert, wo sie zum Tragen kommen, gefolgt vom hinzugefügten Schritt zur Passagen-Bewertung.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Ausgangsentitäten und Beziehungen abrufen</h3><p>Das System extrahiert Entitäten aus der Frage und sucht nach passenden Entitäten. Parallel dazu nutzt es die vollständige Frage, um nach relevanten Beziehungen zu suchen. Beide Suchen verwenden Vektorähnlichkeit. In diesem Beispiel werden die Entitäten „Typ-2-Diabetes“ und „Nebenwirkungen“ zusammen mit einer Beziehung wie „Diabetes beeinflusst den Blutzucker“ zu den Ausgangspunkten für die Erweiterung.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Entitäts- und Beziehungssuchen schaffen komplementäre Ausgangspunkte für die Graph-Erweiterung.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Den Teilgraphen erweitern</h3><p>ID-Lookups folgen den Verbindungen, die auf den abgerufenen Entitäten und Beziehungen gespeichert sind. Von den Entitäten für Diabetes und Nebenwirkungen aus kann die Erweiterung Metformin erreichen sowie die Beziehungen, die das Medikament mit der Erkrankung und ihren Nebenwirkungen verbinden. Ein weiterer Hop kann die Entwicklungsgeschichte einbringen. Das nicht genannte Medikament ist nun im Retrieval-Bereich, zusammen mit Zweigen, die möglicherweise gefiltert werden müssen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Die Graph-Erweiterung entdeckt das nicht genannte Medikament und weitere verbundene Beziehungen über ID-Lookups.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Die Beziehungen auswählen, die zur Beantwortung der Frage beitragen</h3><p>Die ursprüngliche Pipeline sendet die Frage und die erweiterten Kandidatenbeziehungen in einem einzigen Auswahldurchlauf an ein LLM. Sie behält die Behandlungsbeziehung R1 und die Nebenwirkungsbeziehung R2 bei, während Zweige wie die Entwicklungsgeschichte des Medikaments und Blutzuckerwirkungen herausgefiltert werden. Nützliche Zwischenverbindungen bleiben verfügbar, um das Retrieval zu den Belegen zu führen. Die Verbindung, die Metformin identifiziert, ist eine solche Verbindung.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Ein einziger Durchlauf zur Beziehungsauswahl behält die für die Frage benötigten Behandlungs- und Nebenwirkungsverbindungen.</p>
<p>In der zweistufigen Konfiguration übernimmt die erste Jev-Stufe genau diese Aufgabe der Beziehungsauswahl.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Die Quellpassagen abrufen</h3><p>Das System folgt den ausgewählten Beziehungen zurück zu ihren Quellpassagen. In diesem Beispiel verweist R1 auf P01 und P03, während R2 auf P02 verweist. Diese IDs führen zum ursprünglichen Text, der als Beleg für die Antwortgenerierung dient. Graph-Beziehungen führen das Retrieval bis zu den Passagen zurück, die sie stützen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Ausgewählte Beziehungen führen über die in Milvus gespeicherten Passagen-IDs zurück zum ursprünglichen Quelltext.</p>
<p>Der gesamte Retrieval-Pfad verwendet Milvus für Entitäten, Beziehungen und Passagen. Er verbindet Belege über mehrere Hops hinweg, bevor ein einziger Durchlauf zur Beziehungsauswahl erfolgt, sodass er verknüpfte Fakten ohne eine iterative Agentensuchschleife abrufen kann.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Die Quellpassagen mit Jev zusammenführen und neu bewerten</h3><p>Wir haben außerdem eine Möglichkeit nach der Beziehungsauswahl gefunden. R1 könnte sowohl P01, einen Überblick über die Behandlung, als auch P03, eine Passage, die sich auf die Entwicklungsgeschichte konzentriert, abrufen. Beide stützen die ausgewählte Beziehung, aber ihr Wert für die Beantwortung der Nebenwirkungsfrage unterscheidet sich.</p>
<p>Das Herausfiltern der Entwicklungsgeschichte-Beziehung entfernt P03 nicht unbedingt: Sie kann weiterhin eine Quelle für die beibehaltene Behandlungsbeziehung R1 sein. Die Bewertung der Passagen selbst gibt der Pipeline einen weiteren Weg, die endgültige Beleg-Rangfolge zu verbessern.</p>
<p>Im eingefrorenen Benchmark-Rezept behalten wir bis zu 64 Beziehungen und erweitern ihre Quellen in Round-Robin-Reihenfolge. Wir mischen diese Passagen mit den Top-10-Ergebnissen der direkten Suche, deduplizieren sie anhand des vollständigen Texts und begrenzen den Pool auf 16 Passagen. Jev bewertet die vollständigen Passagen; bei Gleichstand bleibt die vorhandene Reihenfolge erhalten.</p>
<p>Im Beispiel liefert das Graph-Retrieval P01, P02 und P03. Die direkte Vektorsuche findet P02 erneut und fügt P04 hinzu. Nach der Deduplizierung bleiben diese vier Passagen:</p>
<table>
<thead>
<tr><th><strong>Passage</strong></th><th><strong>Abgerufen über</strong></th><th><strong>Belege in der Passage</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Ausgewählte Beziehung</td><td>Identifiziert die Erstlinienbehandlung</td></tr>
<tr><td>P02</td><td>Beziehung und direkte Suche</td><td>Beschreibt Nebenwirkungen</td></tr>
<tr><td>P03</td><td>Ausgewählte Beziehung</td><td>Behandelt die Entwicklungsgeschichte</td></tr>
<tr><td>P04</td><td>Direkte Vektorsuche</td><td>Liefert Vorsichtsmaßnahmen zur Medikation</td></tr>
</tbody>
</table>
<p>Jev bewertet nun die vier Passagen im Hinblick auf die Frage. P02 sollte weit oben stehen, da sie die Frage direkt beantwortet. P01 klärt, auf welches Medikament sich die Frage bezieht, und P04 ergänzt relevante Vorsichtsmaßnahmen. P03 kann in der Rangfolge nach unten rutschen, obwohl sie weiterhin eine legitime Quelle für die Behandlungsbeziehung bleibt.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Die zweite Stufe ordnet die zusammengeführten Passagen nach ihrem Inhalt. Die hier gezeigten Bewertungen sind illustrativ.</p>
<p>Jevs Rolle hier ist die Neubewertung. Wir verwenden weiterhin LLMs für die Extraktion von Dokument-Tripeln während der Erfassung, die Extraktion von Abfrage-Entitäten und die endgültige Antwortgenerierung.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Evaluierung von der ursprünglichen Pipeline bis zum zweistufigen Jev<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">Die ursprüngliche Pipeline lieferte bereits einen starken Recall</h3><p>In der ursprünglichen Evaluierung des Projekts mit drei Datensätzen erreichte Vector Graph RAG einen <strong>durchschnittlichen Recall@5 von 87,8 %</strong>, den höchsten Durchschnittswert unter den verglichenen Methoden. Der historische Vergleich umfasste NV-Embed-v2 mit 80,2 % und HippoRAG 2 mit 87,1 %.</p>
<table>
<thead>
<tr><th><strong>Historische Konfiguration</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Durchschnitt</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69,7 %</td><td>94,5 %</td><td>76,5 %</td><td>80,2 %</td></tr>
<tr><td>HippoRAG 2</td><td>74,7 %</td><td>96,3 %</td><td>90,4 %</td><td>87,1 %</td></tr>
<tr><td>Vector Graph RAG</td><td>73,0 %</td><td>96,3 %</td><td>94,1 %</td><td>87,8 %</td></tr>
</tbody>
</table>
<p>Diese <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">historischen Ergebnisse</a> belegen die Retrieval-Qualität des ursprünglichen Designs. Die Ergebnisse des zweistufigen Jev weiter unten in diesem Artikel decken MuSiQue und 2Wiki ab und haben einen eigenen Zweidatensatz-Durchschnitt.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">Die erste Jev-Integration ließ die Retrieval-Architektur unverändert</h3><p>Nachdem der Multi-Hop-Retrieval-Pfad stand, untersuchten wir die Zeit, die für die Beziehungsauswahl aufgewendet wurde. Vektorsuchen und ID-Lookups waren relativ schnell. Das LLM musste jedoch weiterhin die erweiterte Beziehungsmenge lesen und auswerten, die Hunderte oder Tausende von Kandidaten enthalten konnte, bevor es seine Auswahl zurückgab.</p>
<p>Unser erstes Jev-Experiment ließ die Suchen, die Graph-Erweiterung und die Passagen-Lookups unverändert. Wir änderten nur den Beziehungs-Neubewerter, sendeten Jev die Frage und die Kandidatenbeziehungen und nutzten seine strukturierten Bewertungen, um sie zu ordnen und zu filtern. So konnten wir ein Entscheidungsmodell innerhalb derselben auf Milvus basierenden Retrieval-Architektur testen.</p>
<p>In dieser früheren Evaluierung mit MuSiQue und HotpotQA übertraf Jev GPT-4o-mini, blieb aber hinter GPT-5-mini zurück, mit einer größeren Lücke bei den schwierigeren Multi-Hop-Fragen von MuSiQue. Die stärkere LLM-Konfiguration blieb eine effektive Retrieval-Option; die nächste Aufgabe bestand darin, die Jev-Konfiguration zu verbessern und gleichzeitig die graphbasierte Beleg-Entdeckung beizubehalten.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Der frühere Vergleich mit MuSiQue und HotpotQA zeigt die Vector-Graph-RAG-Konfigurationen, die im ersten Jev-Experiment verwendet wurden.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Zweistufiger Recall und zusätzliche Modell-API-Zeit</h3><p>Der aktuelle Vergleich umfasst jeweils 1.000 Fragen aus MuSiQue und 2Wiki, wobei beide Datensätze gleich gewichtet werden. Recall@5 misst den Anteil der Ground-Truth-Belege, die in den fünf besten abgerufenen Ergebnissen gefunden werden. Damit wird das Beleg-Retrieval unabhängig von der Antwortgenerierung gemessen.</p>
<p>Dies ist eine separate Evaluierung vom MuSiQue- und HotpotQA-Experiment des früheren Beitrags. Die Tabelle enthält Projektläufe der Vector-Graph-RAG-Konfigurationen sowie veröffentlichte Durchschnittswerte der Basislinien für NV-Embed-v2 und HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Retrieval-Konfiguration</strong></th><th><strong>Durchschnittlicher Recall@5</strong></th><th><strong>Zusätzliche Modell-API-Zeit</strong></th><th><strong>Zeitbasis</strong></th></tr>
</thead>
<tbody>
<tr><td>Einfache Vektorabfrage mit NV-Embed-v2</td><td>73.10%</td><td>0 s</td><td>Kein zusätzlicher Aufruf</td></tr>
<tr><td>HippoRAG 2</td><td>82.55%</td><td>≈8.25 s</td><td>Referenz</td></tr>
<tr><td>Vector Graph RAG mit GPT-6 Luna</td><td>82.70%</td><td>5.35 s</td><td>Gemessen</td></tr>
<tr><td>Vector Graph RAG mit DeepSeek V4.1 Flash</td><td>83.34%</td><td>10.97 s</td><td>Gemessen</td></tr>
<tr><td>Vector Graph RAG mit Jev 1.13 einstufig</td><td>80.04%</td><td>2.28 s</td><td>Gemessen</td></tr>
<tr><td>Vector Graph RAG mit Jev 1.13 zweistufig</td><td>86.07%</td><td>3.13 s</td><td>Gemessen</td></tr>
<tr><td>Vector Graph RAG mit Jev 1.14 zweistufig</td><td>86.61%</td><td>≈4.9 s</td><td>Geschätzte direkte API</td></tr>
</tbody>
</table>
<p>Die LLM-Konfigurationen verwenden GPT-6 Luna mit mittlerem Reasoning und DeepSeek V4.1 Flash mit niedrigem Reasoning. Lunas xhigh-Einstellung war langsamer bei ähnlichem Recall; Flashs High-Einstellung erschöpfte das Ausgabelimit bei einigen Fragen.</p>
<p>Wenn das Modell auf Jev 1.13 bleibt, erhöhte der Wechsel von reiner Beziehungsbewertung zur aktualisierten zweistufigen Pipeline den durchschnittlichen Recall@5 um <strong>6.03 Prozentpunkte</strong>, während die aufgezeichnete zusätzliche Modellzeit von 2.28 auf 3.13 Sekunden anstieg. Dieser Vergleich umfasst sowohl das Passage-Reranking als auch den geänderten Passage-Kandidatenpool; er isoliert nicht den Beitrag der einzelnen Änderungen.</p>
<p>Die zweistufige Jev-1.13-Konfiguration übertraf in diesen Läufen auch beide LLM-Reranker beim Recall@5, während sie eine geringere zusätzliche Modellzeit aufzeichnete. Dies ist ein nützliches Ergebnis für dieses Retrieval-Design, vorbehaltlich der unten beschriebenen Zeitmessungsunterschiede.</p>
<p>Jev 1.14 erhöhte den durchschnittlichen Recall@5 auf <strong>86.61%</strong>. Es bietet die Option mit dem höchsten Recall in diesem Vergleich, während Jev 1.13 die geringere aufgezeichnete Modellzeit behält. Bei Verwendung der angezeigten Zeiten liegen beide zweistufigen Konfigurationen auf der Pareto-Grenze für Qualität und Latenz.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Die zweistufigen Jev-Konfigurationen erweitern die beobachtete Recall/API-Zeit-Grenze. Jev 1.14 und HippoRAG 2 enthalten geschätzte Zeiten.</p>
<p>Diese Zeiten schließen Einbettung, Retrieval und Antwortgenerierung aus. Null bedeutet kein zusätzlicher Modellaufruf. Die ungefähren 4.9 Sekunden von Jev 1.14 sind eine kalibrierte Direkt-API-Schätzung, und die Zeit von HippoRAG 2 ist eine Referenzschätzung. Provider-Bedingungen, Nebenläufigkeit und Testdaten unterscheiden sich zwischen den Läufen. Das Diagramm beschreibt den beobachteten Zielkonflikt; es ist kein kontrollierter Ende-zu-Ende-Latenz-Benchmark. Der <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">Evaluierungsbericht</a> erfasst die Messdetails.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Erweiterung von Vector Graph RAG um zweistufige Entscheidungsbewertung<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vector Graph RAG bot bereits Multi-Hop-Evidenzabruf in Milvus mit starkem Recall und ohne separate Graphdatenbank. Die zweistufige Jev-Pipeline baut auf dieser Grundlage auf: Graphbeziehungen finden die Verbindungen, und die Passage-Bewertung verbessert die Rangfolge der Quellenbelege. Der Gewinn mit Jev 1.13 zeigt den Wert der Optimierung dieser Entscheidungen innerhalb der bestehenden Retrieval-Architektur.</p>
<p>Ich würde die zweistufige Jev-Konfiguration nun bei der Auswahl eines Vector-Graph-RAG-Setups neben dem LLM-Beziehungs-Reranking bewerten. Der aktuelle Vergleich bietet zwei nützliche Optionen: Jev 1.13 mit geringerer aufgezeichneter zusätzlicher Modellzeit und Jev 1.14 mit dem höchsten Recall unter den getesteten Konfigurationen.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Vector Graph RAG mit zweistufigem Jev-Reranking ausprobieren<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Das <a href="https://github.com/zilliztech/vector-graph-rag">Vector-Graph-RAG-Repository</a> und der <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">Reranking-Leitfaden</a> behandeln die Konfiguration. Der <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">Evaluierungsbericht</a> enthält die eingefrorene Rezeptur, die Zeitmessungsmethodik und Anweisungen zum erneuten Abspielen gespeicherter Scores oder zur Bewertung eines eigenen Index. Sie können Fragen und Ergebnisse in den <a href="https://github.com/zilliztech/vector-graph-rag/issues">GitHub Issues des Projekts</a> teilen.</p>
<p>Für weitere Hintergrundinformationen siehe die <a href="https://docs.typesafe.ai/introduction">Jev-Dokumentation</a> und das <a href="https://arxiv.org/abs/2502.14802">HippoRAG-2-Paper</a>.</p>
