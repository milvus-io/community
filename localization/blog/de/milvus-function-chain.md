---
id: milvus-function-chain.md
title: >-
  Milvus Funktionskette: Suchen und Neubewerten mit Ihrer Geschäftslogik in
  einer einzigen Anfrage
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  Milvus 3.0 Funktionskette führt Reranking-Logik aus, von Freshness-Decay bis
  zu einem XGBoost-Modell, innerhalb einer einzigen Suchanfrage.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Angenommen, jemand sucht nach „einem Schreibtisch aus dunklem Holz für ein kleines Büro.“ Die Vektorsuche liefert mehrere Schreibtische, deren Fotos und Beschreibungen zur Anfrage passen. Der beste Treffer könnte jedoch weit außerhalb des Budgets des Käufers liegen oder genügend schlechte Bewertungen haben, um ihn zögern zu lassen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Abbildung 2: Semantische Suchergebnisse für „Schreibtisch aus dunklem Holz für ein kleines Büro.“ Der stärkste semantische Treffer kostet 7.999 $ und wurde in 30 Tagen 10 Mal verkauft.</span>
  </span>
</p>
<p>Der nächste semantische Treffer ist nicht immer das beste Ergebnis für das Unternehmen. Preis, Verkaufszahlen und Kundenbewertungen beeinflussen alle, welcher Schreibtisch zuerst erscheinen sollte. Das gleiche Problem tritt in einer Unternehmens-Wissensdatenbank auf, wo Version, letzte Aktualisierung und Quelle eines Dokuments ebenso wichtig sein können wie die semantische Relevanz.</p>
<p>Einige dieser Anforderungen gehören in einen Filter. Wenn der Käufer einen Höchstpreis oder eine Mindestbewertung festlegt, können Sie Produkte außerhalb dieser Grenzen ausschließen. Ranking ist anders: Mehrere Artikel können in Frage kommen, und Signale wie Preispräferenz, Bewertungen und Verkaufszahlen bestimmen ihre Reihenfolge.</p>
<p>Entwickler haben dieses Ranking oft in der Anwendung selbst durchgeführt. Sie rufen Kandidaten aus der Vektordatenbank ab, berechnen Merkmale für jeden einzelnen, rufen ein Ranking-Modell auf und sortieren die Ergebnisse neu. Wenn Sie schon einmal einen deutlich größeren Top-K aus Milvus abgerufen haben, nur um ihn in Ihrem eigenen Code nach Bewertung oder Listungsdatum neu zu sortieren, kennen Sie die Kosten: zusätzliche Datenübertragung, einen zusätzlich zu wartenden Dienst und Kandidaten, die gar nicht erst in den Top-K gelangen. <strong>Milvus 3.0 führt Function Chain ein, das Merkmalsberechnung, Score-Kombination und Modell-Reranking direkt in die Suchanfrage integriert.</strong> Sie können Business-Ranking während der Suche anwenden, ohne einen separaten Ranking-Workflow in Ihrer Anwendung zu pflegen. Es funktioniert zusammen mit Filtern in derselben Suchanfrage: Der Filter grenzt die Kandidaten ein, und Function Chain bestimmt ihre Reihenfolge.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Abbildung 3: Mit Function Chain ruft Milvus Kandidaten ab, berechnet Geschäftsmerkmale, bewertet sie mit XGBoost und liefert neu sortierte Ergebnisse – alles in einer einzigen Anfrage.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Reranking in die Datenbank verlagern<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn Sie nach den drei besten Ergebnissen fragen, könnten die ersten drei allein nach semantischer Ähnlichkeit A, B und C sein. Sobald Sie Produktattribute einbeziehen, könnten die drei besten E, C und A sein. Wenn die Anwendung nur A, B und C erhält, hat sie nie die Möglichkeit, E zu bewerten.</p>
<p>Wenn die Ranking-Logik innerhalb der Datenbank läuft, können Sie diese Signale auf einen größeren Pool anwenden, bevor er auf die Ergebnisse eingegrenzt wird, die die Anwendung erhält. Ein besser passender Artikel wie E kann es dann in die Auswahl schaffen. Die Anwendung hat außerdem weniger Kandidaten zu übertragen und weniger Schritte zu koordinieren.</p>
<p>Beginnen wir mit einem einfachen Beispiel: <strong>Reranking von Kandidaten durch Kombination von semantischer Relevanz und Artikel-Aktualität</strong>. Ein roher Listungszeitstempel zeichnet nur auf, wann ein Artikel gelistet wurde. Er liegt nicht auf derselben Skala wie ein Ähnlichkeitswert und kann nicht ausdrücken, wie schnell ältere Artikel an Gewicht verlieren sollten. Das Beispiel verwendet daher <code translate="no">decay</code>, um den Listungszeitstempel in einen <code translate="no">freshness</code>-Wert zwischen 0 und 1 umzuwandeln, und verwendet dann <code translate="no">num_combine</code>, um die semantische Relevanz mit 0,8 und die <code translate="no">freshness</code> mit 0,2 zu gewichten.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>Die beiden <code translate="no">.map()</code>-Aufrufe erfüllen unterschiedliche Aufgaben. Der erste wendet exponentiellen Abfall auf <code translate="no">release_epoch</code> an und speichert das Ergebnis in <code translate="no">freshness</code>. Bei einer Skala von 180 Tagen erhält ein vor 180 Tagen gelisteter Artikel einen Aktualitätswert von 0,5.</p>
<p>Der zweite <code translate="no">.map()</code>-Aufruf liest den ursprünglichen <code translate="no">$score</code> und die neu berechnete <code translate="no">freshness</code>, bildet ihre gewichtete Summe und schreibt sie zurück in <code translate="no">$score</code>. Da die Kette auf der L0-Stufe läuft, sortiert Milvus die Kandidaten anschließend eigenständig nach dem neuen <code translate="no">$score</code> neu.</p>
<p><code translate="no">freshness</code> existiert nur innerhalb der Kette, sodass Sie es nicht vorab in der Collection speichern müssen. Um ein weiteres Ranking-Signal hinzuzufügen, fügen Sie einen weiteren <code translate="no">.map()</code>-Schritt hinzu und verwenden Sie Merkmale wieder, die früher in der Kette berechnet wurden.</p>
<p>Bevor Sie Gewichte festlegen, prüfen Sie den Score-Bereich und die Ranking-Richtung Ihrer Vektorsuchergebnisse, insbesondere wenn Sie verschiedene <a href="https://milvus.io/docs/metric.md">Distanzmetriken</a> verwenden.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">Was Function Chain berechnen kann<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Über <code translate="no">decay</code> und <code translate="no">num_combine</code> hinaus unterstützt Function Chain auch Rundung und modellbasiertes Scoring:</p>
<table>
<thead>
<tr><th>Fähigkeit</th><th>Verwendung</th><th>Stufen</th></tr>
</thead>
<tbody>
<tr><td>Numerische Signale kombinieren (<code translate="no">num_combine</code>)</td><td>Klicks und Verkäufe zu einem Popularitätswert kombinieren oder verschiedene Gewichte für Relevanz- und Qualitätswerte zuweisen.</td><td>L0, L1, L2</td></tr>
<tr><td>Decay anwenden (<code translate="no">decay</code>)</td><td>Zeit-, Entfernungs- oder Preispräferenzen in kontinuierliche Werte umwandeln. Je weiter ein Ergebnis vom bevorzugten Wert entfernt ist, desto niedriger ist sein Score.</td><td>L0, L1, L2</td></tr>
<tr><td>Numerische Werte runden (<code translate="no">round_decimal</code>)</td><td>Werte auf die Anzahl der Dezimalstellen runden, die die nächste Berechnung benötigt.</td><td>L0, L1, L2</td></tr>
<tr><td>Mit XGBoost bewerten (<code translate="no">xgboost</code>)</td><td>Kandidaten mit einem trainierten XGBoost-Modell über mehrere strukturierte Merkmale bewerten und Beziehungen erfassen, die feste Gewichte nicht einfach ausdrücken können.</td><td>L0</td></tr>
<tr><td>Text neu sortieren (<code translate="no">rerank_model</code>)</td><td>Einen unterstützten Reranking-Dienst verwenden, um zu bewerten, wie gut der Text jedes Kandidaten die Anfrage beantwortet.</td><td>L2</td></tr>
</tbody>
</table>
<p>Decay ist nützlich, wenn sich eine Präferenz allmählich ändert. In der Nachrichtensuche zum Beispiel können ältere Artikel Schritt für Schritt an Gewicht verlieren, statt eine harte Grenze zu erreichen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Abbildung 4: Exponentieller Abfall wandelt das Produktalter in einen Aktualitätswert um: 1,00 bei neuer Listung, 0,50 bei 180 Tagen und 0,25 bei 360 Tagen.</span>
  </span>
</p>
<p>Dasselbe Muster gilt für andere numerische Felder wie Entfernung und Preis. Die Abstimmung von Referenzpunkt, Abfallskala und Gewicht formt unterschiedliche Ranking-Richtlinien. Eine Suche über historische Aufzeichnungen kann sich auf ein Datum konzentrieren, das dem Nutzer wichtig ist, während eine Suche nach aktuellen Nachrichten der Aktualität mehr Gewicht geben kann.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">Von selbstgeschriebenen Regeln zu modellbasiertem Reranking<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Selbstgeschriebene Regeln reichen oft aus, wenn Sie wenige Signale mit klaren Beziehungen haben. Sobald das Ranking viele Merkmale umfasst, die auf nichtlineare Weise interagieren, fällt es festen Gewichten schwer, das tatsächliche Geschäftsziel zu erfassen.</p>
<p>Function Chain kann ein trainiertes XGBoost-Modell ausführen und so die Merkmalsberechnung mit dem Modell-Scoring verbinden. In der E-Commerce-Suche können Sie <code translate="no">num_combine</code> verwenden, um aus Klicks und Verkäufen Popularität abzuleiten, <code translate="no">decay</code> verwenden, um Preispräferenz und Aktualität zu bewerten, und diese Merkmale zusammen mit dem semantischen Score und der Bewertung an XGBoost übergeben, um einen neuen Ranking-Score zu erzeugen.</p>
<p>Sie können das XGBoost-Modell offline trainieren, im UBJ-Format exportieren, als Dateiressource in Milvus registrieren und die Inferenz auf der L0-Stufe ausführen. Das Modell verarbeitet direkt die in der Kette berechneten Merkmale, sodass die Anwendung die Kandidatendaten nicht neu zusammensetzen muss. Der Artikel <a href="https://milvus.io/docs/rerank-with-xgboost.md">Rerank with XGBoost</a> führt Sie durch die Schritte.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Abbildung 5: Function Chain wandelt Produktfelder in Merkmale um (Preisaffinität, Aktualität und Popularität) und übergibt sie zusammen mit dem semantischen Score und der Bewertung an ein XGBoost-Modell.</span>
  </span>
</p>
<p>Über XGBoost hinaus können Sie <code translate="no">rerank_model</code> verwenden, um ein unterstütztes Text-Reranking-Modell oder einen Dienst wie einen Cross-Encoder, Voyage AI oder Cohere aufzurufen. Diese Modelle lesen die Anfrage und den Text jedes Kandidaten gemeinsam, sodass sie genauer bestimmen können, welche Passage die Frage tatsächlich beantwortet.</p>
<p>Die beiden Modelltypen decken unterschiedliche Anforderungen ab. XGBoost eignet sich besser zum Kombinieren strukturierter Geschäftsmerkmale, während Text-Reranker sich darauf konzentrieren, wie gut der Inhalt zur Anfrage passt. Wählen Sie die Funktionen und Modelle, die zu Ihrem Ranking-Ziel passen.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Auswählen, wann das Reranking läuft: L0, L1 oder L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Neben der Wahl, wie ein Kandidat bewertet wird, ermöglicht Function Chain auch die Wahl, wann er bewertet wird. Eine Milvus-Suche läuft in Stufen ab: Jeder QueryNode durchsucht seine Segmente und kombiniert deren Ergebnisse, dann kombiniert der Proxy die Ergebnisse aller QueryNodes. Function Chain kann an drei Punkten in diesem Ablauf ansetzen:</p>
<table>
<thead>
<tr><th>Stufe</th><th>Wo sie läuft</th><th>Verwendung</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>Auf jedem Segment, bevor der QueryNode die Segmentergebnisse kombiniert</td><td>Kandidaten früh neu bewerten, damit Geschäftssignale entscheiden, welche überleben, oder mit XGBoost bewerten.</td></tr>
<tr><td>L1</td><td>Auf jedem QueryNode, nachdem er seine Segmentergebnisse kombiniert hat</td><td>Kandidaten lokal neu sortieren oder eingrenzen, bevor sie nach oben gesendet werden. Erfordert Milvus 3.0.1 oder höher.</td></tr>
<tr><td>L2</td><td>Im Proxy, nachdem die Ergebnisse aller QueryNodes kombiniert wurden</td><td>Finales Multi-Signal-Ranking anwenden oder ein externes Rerank-Modell aufrufen.</td></tr>
</tbody>
</table><p>L0 und L1 werden ausgeführt, bevor Milvus die Ergebnisse global zusammenführt, und Milvus sortiert die Kandidaten nach jedem dieser Schritte neu nach <code translate="no">$score</code>. Die Einführung eines Business-Scores in einem früheren Stadium kann daher ändern, welche Kandidaten die endgültigen Top-K erreichen. Denken Sie zurück an Schreibtisch E: Wenn Preis und Bewertung ihn unter die ersten drei bringen sollten, müssen diese Signale angewendet werden, solange E noch im Pool ist.</p>
<p>L2 wird ausgeführt, nachdem Milvus die Ergebnisse zusammengeführt hat. Es verfeinert das Ranking über den kombinierten Kandidatenpool, der größer als die endgültigen Top-K sein kann, kann aber Kandidaten, die in einem früheren Stadium entfernt wurden, nicht wiederherstellen. Für die meisten Ranking-Richtlinien reicht eine einzelne L2-Kette aus. Greifen Sie auf L0 oder L1 zurück, wenn ein Signal ändern soll, welche Kandidaten überleben.</p>
<p>Bei der Aktualitätsregel und dem nativen XGBoost-Scoring oben führt Milvus die Berechnung auf dem Server durch. Die Anwendung sendet eine einzige Suchanfrage mit einer Function Chain und erhält neu gerankte Ergebnisse. Wenn Sie eine externe Reranking-API verwenden, führt Milvus diesen Aufruf im Namen der Anwendung aus. Die Anwendung sendet weiterhin nur eine Anfrage, aber der externe Aufruf fügt seine eigene Netzwerklatenz und Inferenzkosten hinzu.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Abbildung 6: Die Orchestrierung auf Anwendungsseite erfordert einen separaten Reranking-Dienst und einen zusätzlichen Roundtrip. Mit der Function Chain sendet die Anwendung eine Suchanfrage und Milvus gibt neu gerankte Ergebnisse zurück.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain oder ein integrierter Ranker?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wenn Sie bereits eine Milvus-Rerank-Funktion verwenden, z. B. den Weighted-, RRF-, Decay-, Boost- oder Model-Ranker, funktioniert diese weiterhin. Ein integrierter Ranker ist die einfachere Wahl, wenn eine Standardstrategie Ihre Anforderungen abdeckt. Function Chain ist für den Fall gedacht, dass das Ranking über einen einzelnen Schritt hinauswächst:</p>
<ul>
<li><p>Sie möchten mehrere Signale nacheinander kombinieren, z. B. Aktualität, Beliebtheit und den semantischen Score.</p></li>
<li><p>Sie möchten nach der Fusion der <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">Hybridsuche</a> Business-Scoring oder ein externes Rerank-Modell anwenden (Milvus 3.0.3 oder höher).</p></li>
<li><p>Sie möchten Kandidaten frühzeitig, auf L0 oder L1, neu bewerten oder eingrenzen oder sie mit XGBoost bewerten.</p></li>
</ul>
<p>Es gelten einige Regeln. Function Chain erfordert Milvus 3.0 oder höher. In einer normalen Suchanfrage kann sie nicht mit einem integrierten Ranker, einem Such-Iterator oder <code translate="no">order_by</code> kombiniert werden. Und anders als der Decay-Ranker gibt <code translate="no">fn.decay</code> nur den Decay-Faktor zurück, sodass Sie ihn über <code translate="no">num_combine</code> selbst mit <code translate="no">$score</code> kombinieren. Wie Sie einen vorhandenen Ranker umwandeln, erfahren Sie auf der Seite <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Auswahl zwischen Function Chain und Rerank-Funktionen</a>.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Über die E-Commerce-Suche hinaus<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain kommt immer dann zum Einsatz, wenn Signale über die semantische Ähnlichkeit hinaus dabei helfen sollen, Ergebnisse zu sortieren. In der Nachrichten- und Community-Suche helfen Veröffentlichungszeitpunkt, Inhaltsqualität und Beliebtheit dabei, Beiträge zu ranken.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Abbildung 7: Nachrichtensuche, die Artikel nach Aktualität, Beliebtheit und Übereinstimmung mit den Interessen der Leser rankt.</span>
  </span>
</p>
<p>In einer Unternehmens-Wissensdatenbank können Dokumentversion, Aktualisierungszeitpunkt und Glaubwürdigkeit der Quelle ebenso wichtig sein wie die semantische Relevanz.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Abbildung 8: Wissensdatenbank-Suche, bei der zwei Anleitungen gleichermaßen relevant sind und die neueste Version zuerst gerankt werden soll.</span>
  </span>
</p>
<p>Für den Abruf von Agent-Tools kann das Ranking gewichten, wann jedes Tool angewendet wird, seine historische Erfolgsrate und seine Aufrufkosten. Beim Speicherabruf sind die Aktualität eines Datensatzes und seine Nähe zur aktuellen Aufgabe wichtiger. In allen diesen Szenarien liefert der Abruf die Kandidaten, während Geschäftsmerkmale und Modelle die endgültige Reihenfolge bestimmen.</p>
<p>Sie können ein rein semantisches Ranking direkt mit signalbasiertem Reranking in der E-Commerce-Suchdemo vergleichen: <a href="https://demos.milvus.io/function-chain-rerank/">Probieren Sie die Function-Chain-Demo aus</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Fazit<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die semantische Suche findet, was relevant ist. Function Chain ermöglicht es Ihnen, innerhalb derselben Suchanfrage zu entscheiden, was zuerst kommt, und zwar mithilfe der Signale, die Ihr Unternehmen bereits verfolgt. Beginnen Sie mit einer einfachen Regel wie Aktualität, wechseln Sie zu XGBoost, wenn die Signale zunehmen, und wählen Sie die Stufe danach aus, ob ein Signal entscheiden soll, welche Kandidaten überleben, oder nur, wie die endgültigen Ergebnisse sortiert werden.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Testen Sie Function Chain mit Ihrer eigenen Suche<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Probieren Sie die Function-Chain-Demo aus</a>, um zu sehen, wie Geschäftssignale das Ranking verändern.</p></li>
<li><p>Folgen Sie der Anleitung <a href="https://milvus.io/docs/get-started-with-function-chain.md">Erste Schritte mit Function Chain</a>, um Ihre erste Kette zu erstellen, und lesen Sie die <a href="https://milvus.io/docs/function-chain-reference.md">Function-Chain-Referenz</a> für alle Operatoren und Stufenregeln.</p></li>
<li><p>Treten Sie der <a href="https://milvus.io/slack">Milvus-Slack-Community</a> bei, um Ihr Ranking-Setup zu teilen und Fragen zu stellen.</p></li>
<li><p>Buchen Sie eine <a href="https://milvus.io/office-hours">kostenlose Milvus-Office-Hours-Sitzung</a>, um Ihre Ranking-Anforderungen mit unseren Ingenieuren durchzugehen.</p></li>
</ul>
