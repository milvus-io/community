---
id: jev-vs-llms-in-agentic-search.md
title: Jev vs. LLMs in der agentischen Suche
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
  Wir haben Jev in DeepSearcher, MemSearch und Vector Graph RAG getestet, um zu
  sehen, wo es die Entscheidungslatenz und -kosten verbessert – und wo
  dedizierte Reranker und LLMs weiterhin gewinnen.
origin: 'https://milvus.io/blog/jev-vs-llms-in-agentic-search.md'
---
<p><a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> hat in letzter Zeit viel Aufmerksamkeit erhalten, und ich kann verstehen, warum.</p>
<p>Die meisten LLMs sind darauf ausgelegt, Text zu generieren. <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a>, TypeSafe AIs erstes System-One-Modell, verfolgt einen anderen Ansatz. Gib ihm etwas Kontext und eine Frage, und es liefert direkt eine Entscheidung: eine Auswahl, eine Bewertung oder ein Richtig/Falsch-Urteil. Es muss keine lange Antwort generiert werden, was bedeutet, dass diese Entscheidungen viel schneller und günstiger sein können.</p>
<p>Der erste Anwendungsfall, der mir in den Sinn kam, war die <strong>agentische Suche</strong>.</p>
<p>Suchagenten treffen ständig Entscheidungen. Sollen sie weitersuchen oder aufhören? Welche abgerufenen Erinnerungen sind es wert, behalten zu werden? Welchen Beziehungen sollten sie folgen, um eine Antwort zu finden? Heute werden viele dieser Entscheidungen von Allzweck-LLMs übernommen, obwohl die erwartete Ausgabe oft nur ein Wert oder ein Ja/Nein ist.</p>
<p>Wenn Jev diese Entscheidungen genauso gut treffen kann, aber schneller und kostengünstiger, könnte das verändern, wie wir agentische Suchpipelines aufbauen.</p>
<p>Also habe ich beschlossen, es auf die Probe zu stellen.</p>
<p>Ich habe Jev in drei unserer Open-Source-Projekte integriert—<a href="https://github.com/zilliztech/deep-searcher">DeepSearcher</a>, <a href="https://github.com/zilliztech/memsearch">MemSearch</a> und <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>—und es mit den Modellen verglichen, die bereits in ihren Retrieval-Workflows verwendet werden.</p>
<p>Die drei Experimente umfassten zunehmend schwierigere Aufgaben, von der Entscheidung, wann die Suche beendet werden soll, über das Neubewerten von Erinnerungen bis hin zum Filtern von Beziehungen in Multi-Hop-Retrieval. Die Ergebnisse gaben mir ein viel klareres Bild davon, wo Jev gut funktioniert und wo ein spezialisierteres oder leistungsfähigeres Modell weiterhin sinnvoll ist.</p>
<h2 id="Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="common-anchor-header">Jev vs. LLMs bei der agentischen Suche: Gleicher Recall, Jev trifft Entscheidungen 4x schneller<button data-href="#Jev-vs-LLMs-in-Agentic-Search-Same-Recall-Jev-Makes-4x-Faster-Decisions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Im Jahr 2025 erregte OpenAIs Deep Research große Aufmerksamkeit für die agentische Suche: Statt Informationen nur einmal abzurufen und sofort eine Antwort zu erzeugen, durchsucht ein Agent iterativ und nutzt das, was er gelernt hat, um zu entscheiden, was als Nächstes zu tun ist.</p>
<p>Wir haben DeepSearcher rund um diese Idee gebaut und als Open Source veröffentlicht. So können Agenten private Daten iterativ durchsuchen, um komplexe Fragen zu beantworten. Eine Entscheidung in diesem Prozess ist besonders interessant: <strong>Hat der Agent genügend Belege, um die Suche zu beenden?</strong></p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_1_7901ee76d8.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Normalerweise verwenden wir ein LLM für dieses Urteil. Aber das Modell wird nicht gebeten, die Frage des Benutzers zu beantworten. Es muss nur den aktuellen Suchverlauf betrachten und entscheiden, ob eine weitere Retrieval-Runde notwendig ist.</p>
<p>Das schien eine ideale Aufgabe für Jev zu sein.</p>
<p>Ich habe 100 Multi-Hop-Fragen aus den Evaluierungsdaten von DeepSearcher verwendet und Jev 1.13.0 mit dem DeepSeek-Flash-Dienst verglichen, der in unserem bestehenden Workflow verwendet wird. Beide Modelle erhielten denselben aufgezeichneten Suchverlauf und trafen Stopp-Entscheidungen für dieselben Suchtrajektorien, mit maximal sieben Runden.</p>
<p>Das haben wir herausgefunden.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_2_c5f4d8e910.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Die Retrieval-Ergebnisse waren nahezu identisch. Beide Modelle erreichten 93.25% Recall@5, und Jev benötigte ungefähr dieselbe Anzahl an Suchrunden.</p>
<p>Aber Jev war viel schneller. Die mittlere API-Antwortlatenz sank von 2.23 Sekunden auf 0.55 Sekunden—etwa eine <strong>4x-Verbesserung</strong>. Die geschätzten Kosten der Stopp-Entscheidungen waren ebenfalls etwa <strong>7.5x niedriger</strong>.</p>
<p>Das ist ein ziemlich guter Kompromiss.</p>
<p>Um genau zu sein: Diese Messungen betreffen den Schritt der Stopp-Entscheidung, nicht die gesamte agentische Such-Pipeline. Die Kostenschätzungen schließen Retrieval, die Generierung von Zwischenantworten und andere Modellaufrufe aus. Recall@5 misst zudem den Belegabruf und nicht die Genauigkeit der endgültigen Antwort.</p>
<p>Und obwohl die beiden Modelle den gleichen aggregierten Recall erzielten, trafen sie nicht immer identische Stopp-Entscheidungen. Dennoch lieferte Jev für diese Arbeitslast dieselbe aggregierte Retrieval-Qualität zu einem Bruchteil der Entscheidungslatenz und -kosten.</p>
<p>Ich denke, der Grund liegt auf der Hand. Das Modell muss keine Erklärung generieren oder sich durch eine offene Frage hindurcharbeiten. Die Aufgabe ist immer dieselbe: Ist angesichts der bisher gesammelten Belege genügend Informationen vorhanden, um zu antworten?</p>
<p>Wenn die Frage einmal so formuliert ist, benötigt das System nur noch eine strukturierte Entscheidung.</p>
<p><strong>Für diese Art von eng definierter Entscheidung innerhalb einer Suchschleife würde ich das Allzweck-LLM problemlos durch Jev ersetzen.</strong></p>
<p>Natürlich ist die Entscheidung, wann die Suche beendet werden soll, relativ einfach. Ich wollte sehen, ob Jev ebenso gut abschneiden kann, wenn das Urteil selbst anspruchsvoller wird.</p>
<h2 id="Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="common-anchor-header">Jev vs. LLMs beim Agent-Memory-Reranking: Jev hilft, aber ein dedizierter Reranker gewinnt weiterhin<button data-href="#Jev-vs-LLMs-in-Agent-Memory-Reranking-Jev-Helps-but-a-Dedicated-Reranker-Still-Wins" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir hatten Jev zuvor auf öffentlichen Retrieval-Benchmarks getestet und festgestellt, dass es überraschend gut gegen dedizierte Reranker abschneiden kann, manchmal sogar besser. Aber öffentliche Benchmarks spiegeln nicht immer wider, was mit spezialisierten, anwendungsspezifischen Daten passiert.</p>
<p>Für das zweite Experiment habe ich eine Arbeitslast gewählt, die sich deutlich von gewöhnlichem Dokument-Retrieval unterscheidet: die Suche im Gedächtnis eines Coding-Agenten.</p>
<p>Unser Open-Source-Projekt <a href="https://github.com/zilliztech/memsearch">MemSearch</a> gibt Coding-Agenten wie Claude Code und Codex ein persistentes Gedächtnis. Es speichert Entwicklungsgespräche und gesammelte Erfahrungen in Markdown-Dateien, sodass Agenten auch nach dem Ende einer Sitzung relevanten Kontext abrufen können.</p>
<p>Für diesen Test haben wir die 2,172 vorhandenen Fragen von MemSearch verwendet, die sowohl chinesische Abfragen als auch ihre englischen Übersetzungen abdecken. Wir hielten den initialen Kandidatenabruf mit BGE-M3-Dense-Embeddings fest und verglichen drei Ansätze: das ursprüngliche Embedding-Ranking ohne Reranking, Jev und Voyage rerank-3.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_3_f1006b992e.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev verbesserte die Ergebnisse deutlich.</p>
<p>Es hob Recall@5 von 74.71% auf 79.41% an, ein Zuwachs von 4.70 Prozentpunkten. Es hat also mehr getan, als nur die ursprüngliche Embedding-Reihenfolge zu reproduzieren. Es konnte nützliche Erinnerungen erkennen, die der anfängliche Abruf nicht hoch genug eingestuft hatte. Aber Voyage rerank-3 schnitt immer noch besser ab und erreichte 81.87% Recall@5.</p>
<p>Der Unterschied war bei MRR@10 noch deutlicher: Voyage war wesentlich besser darin, das erste relevante Ergebnis nahe an die Spitze zu setzen. Wir sahen dasselbe allgemeine Muster sowohl auf Chinesisch als auch auf Englisch.</p>
<p>Was mich überraschte, war der Kostenvergleich. Für diese Arbeitslast lagen die geschätzten Reranking-Kosten von Jev bei etwa <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.171</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mo separator="true">,</mo><mi>c</mi><mi>o</mi><mi>m</mi><mi>p</mi><mi>a</mi><mi>r</mi><mi>e</mi><mi>d</mi><mi>w</mi><mi>i</mi><mi>t</mi><mi>h</mi></mrow><annotation encoding="application/x-tex">0.171 per 1,000 queries, compared with</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">0.171</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal">co</span><span class="mord mathnormal">m</span><span class="mord mathnormal">p</span><span class="mord mathnormal">a</span><span class="mord mathnormal">re</span><span class="mord mathnormal">d</span><span class="mord mathnormal" style="margin-right:0.02691em;">w</span><span class="mord mathnormal">i</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span></span></span></span>0.120 für Voyage. Jev war also auch nicht billiger.</p>
<p>Meine Vermutung ist, dass das Reranking von Erinnerungen mehr Überlegung erfordern kann, als es zunächst den Anschein hat. Das Gedächtnis eines Coding-Agenten ist nicht nur eine Sammlung unabhängiger Fakten. Es enthält oft eine Abfolge von Ereignissen: einen Fehler, mehrere versuchte Korrekturen, einen fehlgeschlagenen Ansatz und schließlich eine funktionierende Lösung. Um diese Erinnerungen richtig zu ordnen, muss das Modell möglicherweise verstehen, wie diese Ereignisse miteinander zusammenhängen. Das geht über das Erkennen hinaus, ob zwei Textabschnitte semantisch ähnlich sind.</p>
<p>Dieses Experiment beweist nicht, dass dies der Grund ist, warum Jev zurückfiel, aber es ist eine plausible Erklärung. Jev ist darauf ausgelegt, schnelle Entscheidungen zu treffen, statt einen ausführlichen Überlegungsprozess zu erzeugen, und einige Ranking-Aufgaben können von dieser zusätzlichen Überlegung profitieren.</p>
<p>Fürs Erste <strong>würde ich für diese spezielle Memory-Search-Arbeitslast weiterhin einen dedizierten Reranker wie Voyage wählen.</strong> Er lieferte eine bessere Retrieval-Qualität und geringere geschätzte Kosten.</p>
<p>Das Ergebnis hat mich auch daran erinnert, warum Tests mit echten Anwendungsdaten wichtig sind. Ein Modell, das in einem öffentlichen Benchmark hervorragend aussieht, kann sich ganz anders verhalten, wenn es die unübersichtlichen, stark kontextbezogenen Informationen bewertet, die Ihre Anwendung tatsächlich verwendet.</p>
<p>Das nächste Experiment trieb Jev noch weiter: in eine Retrieval-Aufgabe, bei der das Verständnis der Beziehungen zwischen einzelnen Belegen entscheidend ist, um die richtige Antwort zu erhalten.</p>
<h2 id="Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="common-anchor-header">Jev vs. LLMs beim Multi-Hop-Graph-Retrieval: Jev ist besser als GPT-4o-mini, aber nicht besser als GPT-5-mini<button data-href="#Jev-vs-LLMs-in-Multi-Hop-Graph-Retrieval-Jev-Is-Better-Than-GPT-4o-mini-but-Not-GPT-5-mini" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Unser drittes Projekt, <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, kombiniert Vektorsuche mit Entitätsbeziehungen. Statt sich nur auf einzeln abgerufene Dokumente zu verlassen, kann es Verbindungen zwischen Entitäten verfolgen, um Fragen zu beantworten, die mehrere Informationen erfordern.</p>
<p>In Vector Graph RAG übernahm ursprünglich ein Allzweck-LLM diesen Schritt des Beziehungs-Rankings und -Filters. Es ist auch einer der langsameren Teile der Pipeline. Viele Kandidatenbeziehungen können zurückgegeben werden; die Eingabe kann lang werden, und das Modell muss sie abarbeiten, bevor es seine Auswahl zurückgibt.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_4_d22518a475.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Also habe ich diesen Schritt durch Jev ersetzt und es gegen GPT-4o-mini und GPT-5-mini getestet.</p>
<p>Wir haben jeweils 500 Fragen aus MuSiQue und HotpotQA ausgewertet und dabei für alle verglichenen Modelle dieselben Kandidatenbeziehungen und dasselbe Passage-Retrieval-Setup verwendet.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/jev_vs_llms_in_agentic_search_md_5_4594887903.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Jev übertraf GPT-4o-mini auf beiden Datensätzen.</p>
<p>Auf HotpotQA erreichte es 93.50% Recall@5, nur einen Prozentpunkt hinter GPT-5-mini. Das ist ein respektables Ergebnis für ein Modell, das auf schnelle, strukturierte Entscheidungen ausgelegt ist.</p>
<p>Aber auf MuSiQue wurde der Abstand größer.</p>
<p>Jev erreichte 68.87%, verglichen mit 73.00% bei GPT-5-mini, ein Unterschied von 4.13 Prozentpunkten. Auch die veröffentlichten Ergebnisse von HippoRAG 2 waren höher, auch wenn diese historischen Zahlen aus unterschiedlichen Evaluierungskonfigurationen stammen und kein direkter Kopf-an-Kopf-Vergleich sind.</p>
<p>Das MuSiQue-Ergebnis ist besonders interessant.</p>
<p>Bei dieser Art von Retrieval kann man die Relevanz nicht immer beurteilen, indem man nur eine einzelne Beziehung isoliert betrachtet. Ein Kandidat kann erst dann nützlich werden, wenn man versteht, wie er mit mehreren anderen Fakten verbunden ist.</p>
<p>Ein generatives LLM hat mehr Flexibilität, diese Abhängigkeiten durchzuarbeiten, bevor es entscheidet, was behalten werden soll. Jev erzeugt diese Art von Zwischenüberlegungen nicht.</p>
<p>Das bedeutet nicht unbedingt, dass Jev komplizierte Urteile nicht bewältigen kann. Es deutet jedoch darauf hin, dass <strong>je komplexer die Beziehungen werden, desto wichtiger die Fähigkeit sein kann, über mehrere Belege hinweg zu schlussfolgern, als die reine Entscheidungsgeschwindigkeit.</strong></p>
<p>Bei schwierigen Multi-Hop-Fragen würde ich weiterhin zu einem leistungsfähigeren generativen Modell tendieren.</p>
<h3 id="Does-Jev-make-up-for-the-quality-gap-in-cost-and-latency" class="common-anchor-header">Macht Jev die Qualitätslücke bei Kosten und Latenz wett?</h3><p>Nicht so dramatisch wie im ersten Experiment.</p><p>Wir haben die API-Kosten der Beziehungsfilterungsphase auf ungefähr <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>3.15</mn><mi>p</mi><mi>e</mi><mi>r</mi><mn>1</mn><mo separator="true">,</mo><mn>000</mn><mi>q</mi><mi>u</mi><mi>e</mi><mi>r</mi><mi>i</mi><mi>e</mi><mi>s</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>J</mi><mi>e</mi><mi>v</mi><mo separator="true">,</mo><mi>v</mi><mi>e</mi><mi>r</mi><mi>s</mi><mi>u</mi><mi>s</mi></mrow><annotation encoding="application/x-tex">3.15 per 1,000 queries for Jev, versus</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord">3.15</span><span class="mord mathnormal">p</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord">1</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord">000</span><span class="mord mathnormal" style="margin-right:0.03588em;">q</span><span class="mord mathnormal">u</span><span class="mord mathnormal" style="margin-right:0.02778em;">er</span><span class="mord mathnormal">i</span><span class="mord mathnormal">es</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.09618em;">J</span><span class="mord mathnormal">e</span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">v</span><span class="mord mathnormal">ers</span><span class="mord mathnormal">u</span><span class="mord mathnormal">s</span></span></span></span>3.30 für GPT-4o-mini und $6–9 für GPT-5-mini geschätzt.</p>
<p>Jev war unter diesen Annahmen also deutlich günstiger als GPT-5-mini, aber nur geringfügig günstiger als GPT-4o-mini. Einige HippoRAG-2-Konfigurationen könnten immer noch günstiger sein, hauptsächlich weil ihre Filterprompts viel kürzer sind.</p>
<p><strong>Jevs wichtigster potenzieller Vorteil hier war die Latenz.</strong></p>
<p>Unsere Latenzszenarien schätzten 1,2–4 Sekunden für Jev, verglichen mit 4–10 Sekunden für GPT-4o-mini und 10–30 Sekunden für GPT-5-mini. Dies sind illustrative Schätzungen der API-Antwortzeiten und kein kontrollierter, gemessener Latenz-Benchmark, aber sie zeigen, warum Jev eine Überlegung wert ist, wenn die Antwortzeit eine Rolle spielt.</p>
<p><strong>Würde ich Jev für diese Arbeitslast verwenden? Das hängt davon ab.</strong></p>
<p>Wenn ich die beste Abrufqualität bei schwierigen Multi-Hop-Fragen benötigte, würde ich das stärkere Modell behalten. Wenn ich ein paar Prozentpunkte geringeren Evidenz-Recall zugunsten einer schnelleren Beziehungsauswahl akzeptieren könnte, wäre Jev einen Test wert.</p>
<p>Ich würde auch einen völlig anderen Ansatz in Betracht ziehen: Anstatt eine kompliziertere Beziehungsfilter-Pipeline aufzubauen, könnte man iterative agentische Suche verwenden und Jev die Stopp-Entscheidungen überlassen. Unser erstes Experiment deutet darauf hin, dass dies eine vielversprechende Richtung sein könnte, auch wenn wir eine separate Auswertung benötigen, um die vollständigen Systeme zu vergleichen.</p>
<h2 id="What-These-Experiments-Tell-Me-About-Jev" class="common-anchor-header">Was diese Experimente mir über Jev sagen<button data-href="#What-These-Experiments-Tell-Me-About-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nachdem ich Jev in diesen drei Projekten getestet habe, habe ich ein besseres Gespür dafür, wofür es gut ist. Ich würde es nicht als universellen Ersatz für LLMs verwenden. Seine Leistung hängt stark von der Art der Entscheidung ab, die man von ihm verlangt.</p>
<p>Für mich ist der stärkste Anwendungsfall <strong>hochfrequente semantische Entscheidungen mit kurzen, strukturierten Ausgaben</strong>. Das umfasst die von uns getesteten Suchstopp-Entscheidungen, aber ich sehe auch Potenzial in Query-Routing, Datenfilterung, Qualitätsbewertung, semantischem Caching und Reranking mit spezifischen Geschäftskriterien. Tool-Auswahl, Skill-Aufruf und Browser-Aktionen sind weitere interessante Möglichkeiten.</p>
<p>Diese Anwendungen benötigen natürlich noch ihre eigenen Evaluierungen.</p>
<p>Das Ansprechende daran ist, dass viele dieser Entscheidungen früher separate, aufgabenspezifische Modelle erforderten, wenn wir sie schnell und günstig machen wollten. Mit Jev können wir potenziell ein Modell für verschiedene Entscheidungen wiederverwenden, indem wir den Kontext und die Kriterien ändern, die wir bereitstellen. Das könnte Agentenarchitekturen erheblich vereinfachen.</p>
<p>Gleichzeitig erinnert uns unser MemSearch-Experiment daran, dass ein allgemeines Entscheidungsmodell nicht immer einem spezialisierten vorzuziehen ist. Wenn ein dedizierter Reranker sowohl besser als auch günstiger ist, gibt es wenig Grund, ihn zu ersetzen.</p>
<p><strong>Ich denke, die größte Chance von Jev liegt in den Teilen eines Agenten-Workflows, in denen wir ein LLM nur deshalb verwenden, weil wir ein semantisches Urteil benötigen, nicht weil wir Textgenerierung oder erweitertes Denken brauchen.</strong></p>
<p>Diese Entscheidungen kommen in modernen Agentensystemen ständig vor. Wenn man sie schneller und günstiger macht, könnte das mehr Raum für das teure Denken schaffen, das wirklich ein leistungsstarkes generatives Modell benötigt.</p>
<p>Dorthin werde ich als Nächstes schauen.</p>
<h2 id="Code-Benchmarks-and-Further-Reading" class="common-anchor-header">Code, Benchmarks und weiterführende Literatur<button data-href="#Code-Benchmarks-and-Further-Reading" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Wir haben unsere Evaluierungsarbeit für alle verfügbar gemacht, die die Ergebnisse reproduzieren oder Jev mit ihren eigenen Such-Workloads ausprobieren möchten.</p>
<p>Sie finden das <a href="https://github.com/zilliztech/deep-searcher/blob/master/evaluation/jev_stopping/README.md">DeepSearcher-Stopp-Entscheidungs-Experiment</a>, die <a href="https://github.com/zilliztech/memsearch/pull/758">MemSearch-Reranking-Implementierung und -Evaluierung</a> und das <a href="https://github.com/zilliztech/vector-graph-rag/pull/48">Vector-Graph-RAG-Beziehungs-Reranking-Experiment</a> auf GitHub.</p>
<p>Weitere Hintergrundinformationen zu Jev finden Sie in der <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Einführung von TypeSafe AI</a> und in der <a href="https://docs.typesafe.ai/introduction">API-Dokumentation</a>. Es gibt auch ein interessantes Community-Projekt, <a href="https://github.com/browser-use/jev-ultrafast">jev-ultrafast</a>, das mit Jev für Browser-Agenten experimentiert.</p>
<p>Wenn Sie ein agentisches Suchsystem aufbauen, würde ich mit einer der häufigen, klar definierten Entscheidungen beginnen, die derzeit von einem generativen LLM übernommen werden. Messen Sie, was sich ändert, wenn Sie es durch Jev ersetzen – nicht nur die API-Latenz, sondern auch die Qualität der nachgelagerten Ergebnisse.</p>
<p>Sie werden vielleicht, wie wir, feststellen, dass einige dieser LLM-Aufrufe überhaupt keine LLM-Aufrufe sein müssen.</p>
