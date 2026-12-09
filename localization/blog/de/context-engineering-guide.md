---
id: context-engineering-guide.md
title: 'Context Engineering für KI-Agenten: Ein praktischer Leitfaden'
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
  Context-Engineering erklärt: wie es sich vom Prompt-Engineering unterscheidet,
  warum Agent-Kontext scheitert, ein Token-Budget und wie man den Select-Schritt
  auf Milvus aufbaut.
origin: 'https://milvus.io/blog/context-engineering-guide.md'
---
<p><strong>Context-Engineering ist die Arbeit, die entscheidet, welche Tokens ein LLM bei jedem Aufruf sieht: Anweisungen, Tool-Definitionen, abgerufenes Wissen, Erinnerungen, Gesprächszustand und Notizen. Prompt-Engineering stimmt die Formulierung einer einzelnen Anweisung ab; Context-Engineering baut das System, das alles darum herum zusammenstellt, kürzt und auffrischt – Schritt für Schritt, innerhalb eines festen Token-Budgets.</strong></p>
<p><em>Zuletzt aktualisiert: November 2026</em></p>
<p>Ein Agent, der 50 Schritte läuft, tätigt 50 Modellaufrufe, jeder mit einem anderen Kontext. Viele Agent-Fehler sind nicht „das Modell ist nicht intelligent genug“, sondern „dem Modell wurden die falschen Dinge gezeigt“: 40 Tool-Schemas, die es nicht brauchte, ein veralteter Fehler aus Schritt 3, eine Zusammenfassung, die genau die eine Einschränkung wegließ, die wichtig war. Dieser Leitfaden behandelt, was in den Agent-Kontext einfließt, wie er scheitert, die Lösungen, ein durchgerechnetes Token-Budget und wie man den Auswahlschritt auf <a href="https://milvus.io/docs/quickstart.md">Milvus</a> aufbaut: Schema, Schreibpfad und der Lese-Pfad pro Schritt.</p>
<p><strong>Wichtigste Erkenntnisse</strong></p>
<ul>
<li>Context-Engineering entscheidet, <em>was das Modell sieht</em>; Prompt-Engineering entscheidet, <em>wie eine Anweisung formuliert wird</em>. Ersteres enthält Letzteres.</li>
<li>Längerer Kontext ist nicht kostenlos. Chroma maß über 18 Modelle hinweg sinkende Genauigkeit bei wachsendem Input, selbst bei einfachen Aufgaben (<a href="https://www.trychroma.com/research/context-rot">Chroma, Juli 2025</a>).</li>
<li>Schlechter Kontext scheitert auf benennbare Weise: Context Rot, Vergiftung, Ablenkung, Verwirrung und Konflikt. Jede hat eine andere Lösung.</li>
<li>Die meisten Techniken fallen in vier Bewegungen: Kontext ausschreiben, wieder auswählen, komprimieren oder in einem separaten Fenster isolieren.</li>
<li>Gib jeder Komponente ein Token-Budget und behalte Spielraum. Retrieval (Tools, Dokumente, Erinnerungen, Code) ist der Weg, um die dynamischen Teile klein zu halten.</li>
</ul>
<h2 id="What-is-context-engineering" class="common-anchor-header">Was ist Context-Engineering?<button data-href="#What-is-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Context-Engineering ist die Praxis, die gesamte Menge an Tokens zu kuratieren, die ein LLM zur Inferenzzeit erhält, damit der nächste Schritt wahrscheinlich gelingt. Anthropic beschreibt es als Strategien zum „Kuratieren und Pflegen der optimalen Token-Menge“ während der Inferenz (<a href="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents">Anthropic, 29. September 2025</a>).</p>
<p>Der Begriff verbreitete sich im Juni 2025. Shopify-CEO Tobi Lütke <a href="https://x.com/tobi/status/1935533422589399127">schrieb</a>, dass er „Context-Engineering“ dem Prompt-Engineering vorziehe, weil es die Kernkompetenz besser benenne: dem Modell alles zu geben, was es braucht, damit die Aufgabe plausibel lösbar ist. Andrej Karpathy <a href="https://x.com/karpathy/status/1937902205765607626">stimmte eine Woche später zu</a> und beschrieb industrielle LLM-Anwendungen als das Füllen des Kontextfensters mit genau den richtigen Informationen für den nächsten Schritt.</p>
<p>Für Agenten ist es wichtiger als für Chatbots, wegen der Schleife: Ein Agent stellt bei jedem Tool-Aufruf Kontext zusammen, und jedes Tool-Ergebnis wird zum Input für den nächsten Aufruf. Was immer du hereinlässt, potenziert sich.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-1.png" alt="Vergleich: Prompt-Engineering stimmt einen einzelnen Aufruf ab (Anweisung, Modell, Antwort); Context-Engineering baut den Kontext bei jedem Schritt einer Agent-Schleife neu auf, wobei Anweisungen fest bleiben, Tools, Wissen und Erinnerungen bei jedem Schritt neu ausgewählt werden und jedes Tool-Ergebnis zum Zustand des nächsten Schritts hinzugefügt wird" class="doc-image" id="comparison:-prompt-engineering-tunes-a-single-call-(instruction,-model,-answer);-context-engineering-rebuilds-the-context-on-every-step-of-an-agent-loop,-where-instructions-stay-fixed,-tools,-knowledge-and-memory-are-re-selected-each-step,-and-each-tool-result-is-added-to-the-next-step's-state">
    <span>Vergleich: Prompt-Engineering stimmt einen einzelnen Aufruf ab (Anweisung, Modell, Antwort); Context-Engineering baut den Kontext bei jedem Schritt einer Agent-Schleife neu auf, wobei Anweisungen fest bleiben, Tools, Wissen und Erinnerungen bei jedem Schritt neu ausgewählt werden und jedes Tool-Ergebnis zum Zustand des nächsten Schritts hinzugefügt wird</span>
  </span>

<em>Abbildung 1. Ein einzelner Prompt gegenüber einem Kontext, der bei jedem Schritt neu aufgebaut wird. Konzeptionell.</em></p>
<h2 id="Context-engineering-vs-prompt-engineering-what-is-the-difference" class="common-anchor-header">Context-Engineering vs. Prompt-Engineering: Was ist der Unterschied?<button data-href="#Context-engineering-vs-prompt-engineering-what-is-the-difference" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prompt-Engineering optimiert den Anweisungstext. Context-Engineering optimiert den gesamten Input und das System, das ihn erzeugt. Man schreibt weiterhin gute Prompts innerhalb eines context-engineerten Systems; man hört nur auf zu erwarten, dass der Prompt Informationen trägt, die er nicht tragen kann.</p>
<table>
<thead>
<tr><th></th><th>Prompt-Engineering</th><th>Context-Engineering</th></tr>
</thead>
<tbody>
<tr><td>Kernfrage</td><td>Wie sollte ich das formulieren?</td><td>Was sollte das Modell bei diesem Schritt sehen?</td></tr>
<tr><td>Arbeitseinheit</td><td>Ein Prompt oder eine Vorlage</td><td>Jeder Modellaufruf in einem mehrschrittigen Lauf</td></tr>
<tr><td>Hauptinputs</td><td>Anweisungen, Beispiele, Ausgabeformat</td><td>Anweisungen + Tools + abgerufene Daten + Erinnerungen + Verlauf + Notizen</td></tr>
<tr><td>Typisches Scheitern</td><td>Mehrdeutige oder unzureichend spezifizierte Anweisung</td><td>Fehlende Tatsache, irrelevante Tokens, veralteter oder widersprüchlicher Zustand</td></tr>
<tr><td>Verwendete Werkzeuge</td><td>Prompt-Vorlagen, Few-Shot-Beispiele, Evals</td><td>Retrieval, Vektorsuche, Zusammenfasser, Speicher für Erinnerungen, Sub-Agenten, Token-Zähler, Traces</td></tr>
<tr><td>Wie du debugst</td><td>Prompt neu schreiben und erneut ausführen</td><td>Den zusammengestellten Kontext in einem Trace untersuchen, dann die Pipeline reparieren, die ihn gebaut hat</td></tr>
</tbody>
</table>
<p>Eine Faustregel: Wenn die Aufgabe mit Informationen gelöst werden kann, die du in einen einzelnen Prompt einfügen kannst, ist Prompt-Engineering genug. Sobald der Agent externes Wissen, Kontinuität über mehrere Gesprächsrunden oder mehr Tools braucht, als bequem hineinpassen, verlagert sich der Engpass auf den Kontext.</p>
<h2 id="What-goes-into-an-agents-context-window" class="common-anchor-header">Was kommt in das Kontextfenster eines Agenten?<button data-href="#What-goes-into-an-agents-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Das Kontextfenster eines Agenten hat sechs Teile, plus reservierten Platz für die Antwort. Einige sind statisch und ändern sich selten; der Rest wird pro Schritt von deinem Code zusammengestellt.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-2.png" alt="Diagramm eines Agent-Kontextfensters: Prompt-Dateien, ein Tool-Registry, ein Wissensindex, ein Speicher für Erinnerungen, ein Sitzungsprotokoll und ein Notizspeicher speisen sechs gestapelte Blöcke im Fenster (Anweisungen, Tool-Definitionen, abgerufenes Wissen, Erinnerungen, Gesprächszustand, Notizblock), wobei unten Platz für die Ausgabe reserviert ist." class="doc-image" id="diagram-of-an-agent-context-window:-prompt-files,-a-tool-registry,-a-knowledge-index,-a-memory-store,-a-session-log-and-a-notes-store-feed-six-stacked-blocks-in-the-window-(instructions,-tool-definitions,-retrieved-knowledge,-memory,-conversation-state,-scratchpad)-with-output-space-reserved-at-the-bottom.">
    <span>Diagramm eines Agent-Kontextfensters: Prompt-Dateien, ein Tool-Registry, ein Wissensindex, ein Speicher für Erinnerungen, ein Sitzungsprotokoll und ein Notizspeicher speisen sechs gestapelte Blöcke im Fenster (Anweisungen, Tool-Definitionen, abgerufenes Wissen, Erinnerungen, Gesprächszustand, Notizblock), wobei unten Platz für die Ausgabe reserviert ist.</span>
  </span>

<em>Abbildung 2. Die sechs Teile des Agent-Kontexts und woher jeder stammt. Türkisfarbene Teile werden typischerweise von einem Vektorindex bereitgestellt.</em></p>
<ol>
<li><strong>Anweisungen.</strong> System-Prompt, Rolle, Regeln, Ausgabeformat und Projektdateien wie <code translate="no">AGENTS.md</code> oder <code translate="no">CLAUDE.md</code>. Über eine Sitzung hinweg stabil, also setze sie an den Anfang: Anbieter, die Prompt-Caching unterstützen, verwenden ein unverändertes Präfix wieder.</li>
<li><strong>Tool-Definitionen.</strong> Name, Beschreibung und JSON-Schema für jedes aufrufbare Tool. Diese sind leicht zu unterschätzen: Verbinde ein paar MCP-Server und du kannst dutzende Schemas bei jedem Aufruf mitliefern.</li>
<li><strong>Abgerufenes Wissen.</strong> Dokumentation, Tickets, Code-Ausschnitte, Datenbankzeilen, die für diesen Schritt abgerufen wurden.</li>
<li><strong>Erinnerungen.</strong> Fakten und Präferenzen, die die Sitzung überdauern: was der Benutzer letzte Woche entschieden hat, welcher Ansatz bereits fehlgeschlagen ist. Die Speicherseite behandeln wir in <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory After Anthropic’s „Dreaming“ Essay</a>.</li>
<li><strong>Gesprächszustand.</strong> Benutzerbeiträge, die eigenen Nachrichten des Agenten, Tool-Aufrufe und Tool-Ergebnisse. Dies ist der Teil, der mit jeder Runde wächst.</li>
<li><strong>Notizblock.</strong> Der Plan des Agenten, To-do-Liste und Arbeitsnotizen, idealerweise als ein einziger Datensatz geführt, den er neu schreiben kann, statt verstreut im Verlauf.</li>
</ol>
<p>Der verbleibende Raum ist für die Ausgabe des Modells, einschließlich etwaiger Reasoning-Tokens. Plane niemals, das Fenster zu 100 % zu füllen.</p>
<h2 id="Why-do-long-contexts-fail" class="common-anchor-header">Warum scheitern lange Kontexte?<button data-href="#Why-do-long-contexts-fail" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lange Kontexte scheitern, weil Modelle nicht jedes Token gleich nutzen und weil schlechte Tokens, einmal im Fenster, weitere Schritte weiterhin beeinflussen. Fünf benannte Fehlermodi decken das meiste ab, was schiefgeht.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-3.png" alt="Fünf Karten, die Kontext-Fehlermodi beschreiben: Context Rot (Genauigkeit fällt bei wachsendem Input), Vergiftung, Ablenkung, Verwirrung und Konflikt, jeweils mit einem Beispiel und einer Lösung." class="doc-image" id="five-cards-describing-context-failure-modes:-context-rot-(accuracy-falls-as-input-grows),-poisoning,-distraction,-confusion-and-clash,-each-with-an-example-and-a-fix.">
    <span>Fünf Karten, die Kontext-Fehlermodi beschreiben: Context Rot (Genauigkeit fällt bei wachsendem Input), Vergiftung, Ablenkung, Verwirrung und Konflikt, jeweils mit einem Beispiel und einer Lösung.</span>
  </span>

<em>Abbildung 3. Context Rot ist der allgemeine Effekt der Länge; die anderen vier beschreiben, welche Art von schlechtem Token hineingeraten ist.</em></p>
<p><strong>Context Rot.</strong> Der Begriff stammt aus Chromas technischem Bericht <a href="https://www.trychroma.com/research/context-rot"><em>Context Rot: How Increasing Input Tokens Impacts LLM Performance</em></a> (Hong, Troynikov, Huber; 14. Juli 2025). Über 18 Modelle hinweg wurde die Leistung bei wachsendem Input weniger zuverlässig, selbst bei einfachen Abrufaufgaben. Distraktoren machten es schlimmer, und bei LongMemEval erzielte jedes Modell mit einem fokussierten Prompt von etwa 300 Tokens ein höheres Ergebnis als mit dem vollständigen Prompt von etwa 113k Tokens. Ein älteres Ergebnis weist in dieselbe Richtung: Modelle rufen Informationen am Anfang und Ende eines langen Inputs besser ab als in der Mitte (<a href="https://arxiv.org/abs/2307.03172">Liu et al., „Lost in the Middle“, 2023</a>). Für einen tieferen Blick darauf, warum Context Rot entsteht und welche Retrieval-Strategien dagegen helfen, siehe <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">Keeping AI Agents Grounded: Context Engineering Strategies that Prevent Context Rot</a>.</p>
<p>Die anderen vier Namen stammen aus Drew Breunigs Beitrag <a href="https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html"><em>How Long Contexts Fail</em></a> (22. Juni 2025), der den DeepMind-Gemini-2.5-Bericht zitiert, um auf die Vergiftung hinzuweisen:</p>
<ul>
<li><strong>Kontext-Vergiftung.</strong> Eine Halluzination oder falsche Tatsache gelangt in den Kontext und wird immer wieder referenziert. Der Gemini-2.5-Pokémon-Agent verfolgte unmögliche Ziele, nachdem Fehlinformationen über den Spielzustand in seine Notizen gelangt waren.</li>
<li><strong>Kontext-Ablenkung.</strong> Der Verlauf wird so lang, dass sich das Modell auf ihn statt auf sein Training stützt und vergangene Aktionen wiederholt. Breunig zitiert den Gemini-Agenten ab etwa 100k Tokens (anekdotisch) und eine Databricks-Studie, bei der die Korrektheit von Llama 3.1 405b um etwa 32k Tokens zu sinken begann.</li>
<li><strong>Kontext-Verwirrung.</strong> Überflüssiger Inhalt, oft zu viele Tools, senkt die Antwortqualität. In einer Studie, die er zitiert, scheiterte ein quantisiertes Llama 3.1 8b an einer Aufgabe mit 46 verfügbaren Tools und war mit 19 erfolgreich.</li>
<li><strong>Kontext-Konflikt.</strong> Teile des Kontexts widersprechen sich, typischerweise ein früher falscher Versuch neben späteren korrekten Informationen. Als Microsoft- und Salesforce-Forscher Benchmark-Prompts auf mehrere Gesprächsrunden aufteilten, fiel die Leistung im Durchschnitt um 39 % (<a href="https://arxiv.org/abs/2505.06120">Laban et al., 2025</a>).</li>
</ul>
<p>Behandle diese als Debugging-Vokabular: Öffne den Trace, lies den genauen Kontext des fehlgeschlagenen Schritts und benenne, welchen der fünf Modi du dir ansiehst.</p>
<h2 id="Context-engineering-techniques-that-work" class="common-anchor-header">Context-Engineering-Techniken, die funktionieren<button data-href="#Context-engineering-techniques-that-work" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Fast jede Technik tut eines von vier Dingen: Sie schreibt Kontext aus dem Fenster hinaus, wählt ihn wieder hinein, komprimiert ihn oder isoliert ihn in einem separaten Fenster. Diese Gruppierung stammt aus LangChains <a href="https://www.langchain.com/blog/context-engineering-for-agents"><em>Context Engineering for Agents</em></a> (2. Juli 2025); der Leitfaden von Anthropic beschreibt dieselben Techniken als Kompaktierung, Notizen, Sub-Agenten und Just-in-time-Abruf.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-4.png" alt="A four-column map of techniques: write (structured notes, memory writes, offloaded tool output, rules files), select (just-in-time loading, knowledge, tool, memory and code retrieval), compress (compaction, tool-result clearing, trimming, output filters), isolate (sub-agents, sandboxes, state fields, per-tenant scoping), with the failure modes each addresses." class="doc-image" id="a-four-column-map-of-techniques:-write-(structured-notes,-memory-writes,-offloaded-tool-output,-rules-files),-select-(just-in-time-loading,-knowledge,-tool,-memory-and-code-retrieval),-compress-(compaction,-tool-result-clearing,-trimming,-output-filters),-isolate-(sub-agents,-sandboxes,-state-fields,-per-tenant-scoping),-with-the-failure-modes-each-addresses.">
    <span>Eine vierspaltige Übersicht der Techniken: Schreiben (strukturierte Notizen, Speicherschreibvorgänge, ausgelagerte Tool-Ausgaben, Regeldateien), Auswählen (Just-in-time-Laden, Wissens-, Tool-, Speicher- und Codeabruf), Komprimieren (Kompaktierung, Löschen von Tool-Ergebnissen, Kürzen, Ausgabefilter), Isolieren (Sub-Agenten, Sandboxes, Zustandsfelder, mandantenbezogene Abgrenzung), jeweils mit den Fehlermodi, die sie adressieren.</span>
  </span>

<em>Abbildung 4. Techniken, gruppiert nach ihrer Wirkung auf das Kontextfenster. Türkise Elemente sind Workloads für Vektordatenbanken.</em></p>
<h3 id="Retrieval-and-just-in-time-loading-select" class="common-anchor-header">Retrieval und Just-in-time-Laden (auswählen)</h3><p>Halten Sie leichte Referenzen im Kontext, wie Dateipfade, IDs oder Suchanfragen, und laden Sie den Inhalt nur dann, wenn der Agent ihn benötigt. Codierungsagenten machen das mit <code translate="no">grep</code> und Dateilesevorgängen. Für alles, was nicht über einen exakten Namen adressierbar ist (ein Designdokument, das „Rate Limiting“ diskutiert, ohne Ihren Suchbegriff zu verwenden, eine Erinnerung von vor drei Wochen, das richtige Tool unter 200), benötigen Sie semantischen Abruf: Betten Sie die Abfrage ein, durchsuchen Sie einen Index und legen Sie die besten paar Ergebnisse in den Kontext. Hybrider Abruf, der dichte Vektoren mit <a href="https://milvus.io/docs/full-text-search.md">BM25-Volltextsuche</a> kombiniert, erfasst sowohl Paraphrasen als auch exakte Bezeichner.</p>
<p>Abruf ist auch das wichtigste Mittel gegen Verwirrung. Weniger, relevantere Chunks schlagen mehr Chunks.</p>
<h3 id="Compaction-and-summarization-compress" class="common-anchor-header">Kompaktierung und Zusammenfassung (komprimieren)</h3><p>Wenn die Historie einen Schwellenwert erreicht, fassen Sie sie zusammen und arbeiten mit der Zusammenfassung weiter. Anthropic empfiehlt, mit der leichtesten Form zu beginnen: dem Löschen alter Tool-Ergebnisse, auf die der Agent bereits reagiert hat. Kompaktierung ist verlustbehaftet, und eine schlechte Zusammenfassung kann jeden späteren Schritt vergiften. Behalten Sie daher die letzten Turns wörtlich bei, halten Sie Entscheidungen und offene Fragen explizit fest und testen Sie Ihren Zusammenfassungs-Prompt an Traces, wie Sie alles andere testen.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-5.png" alt="Before and after compaction: at the 75% trigger the window holds instructions, knowledge, long verbatim older turns and tool results already used; after clearing consumed tool results and summarizing older turns, it holds a short summary of decisions and open questions, references to cleared results, recent turns verbatim, and free space" class="doc-image" id="before-and-after-compaction:-at-the-75%-trigger-the-window-holds-instructions,-knowledge,-long-verbatim-older-turns-and-tool-results-already-used;-after-clearing-consumed-tool-results-and-summarizing-older-turns,-it-holds-a-short-summary-of-decisions-and-open-questions,-references-to-cleared-results,-recent-turns-verbatim,-and-free-space">
    <span>Vor und nach der Kompaktierung: Beim Erreichen der 75-%-Schwelle enthält das Fenster Anweisungen, Wissen, lange wörtlich erhaltene ältere Turns und bereits verwendete Tool-Ergebnisse; nach dem Löschen verbrauchter Tool-Ergebnisse und dem Zusammenfassen älterer Turns enthält es eine kurze Zusammenfassung von Entscheidungen und offenen Fragen, Verweise auf gelöschte Ergebnisse, letzte Turns wörtlich und freien Speicherplatz.</span>
  </span>

<em>Abbildung 5. Kompaktierung, zuerst der leichteste Schritt. Höhen illustrativ.</em></p>
<h3 id="Sub-agents-and-isolation-isolate" class="common-anchor-header">Sub-Agenten und Isolation (isolieren)</h3><p>Geben Sie einem Sub-Agenten eine fokussierte Aufgabe mit einem eigenen sauberen Fenster und lassen Sie nur ein kondensiertes Ergebnis zurückgeben. Anthropic berichtet, dass Sub-Agenten, die mit Zehntausenden von Token explorieren, typischerweise 1.000 bis 2.000 Token an den Haupt-Agenten zurückgeben. Isolation ist das stärkste Mittel gegen Konflikt: Die fehlgeschlagenen Versuche bleiben im Fenster des Sub-Agenten und erreichen niemals das Hauptfenster. Der Preis sind mehr Token insgesamt und das Risiko, beim Übergabepunkt Details zu verlieren.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-6.png" alt="A lead agent sends focused tasks to three sub-agents (search the codebase, read the design docs, reproduce the failure); each explores in its own window with tens of thousands of tokens and returns a 1,000 to 2,000 token result, so dead ends never reach the lead window" class="doc-image" id="a-lead-agent-sends-focused-tasks-to-three-sub-agents-(search-the-codebase,-read-the-design-docs,-reproduce-the-failure);-each-explores-in-its-own-window-with-tens-of-thousands-of-tokens-and-returns-a-1,000-to-2,000-token-result,-so-dead-ends-never-reach-the-lead-window">
    <span>Ein Haupt-Agent sendet fokussierte Aufgaben an drei Sub-Agenten (Codebasis durchsuchen, Designdokumente lesen, Fehler reproduzieren); jeder erkundet in seinem eigenen Fenster mit Zehntausenden von Token und gibt ein Ergebnis von 1.000 bis 2.000 Token zurück, sodass Sackgassen das Hauptfenster nie erreichen.</span>
  </span>

<em>Abbildung 6. Isolation mit Sub-Agenten.</em></p>
<h3 id="Tool-selection-via-retrieval-select" class="common-anchor-header">Tool-Auswahl über Abruf (auswählen)</h3><p>Anstatt bei jedem Aufruf jedes Tool-Schema zu senden, indexieren Sie Tool-Beschreibungen und rufen die wenigen ab, die zur aktuellen Anfrage passen. Das RAG-MCP-Papier berichtete eine Tool-Auswahlgenauigkeit von 43,13 % gegenüber einer Baseline von 13,62 %, wenn die vollständige Tool-Liste im Prompt stand, während die Prompt-Token um mehr als die Hälfte reduziert wurden (<a href="https://arxiv.org/abs/2505.03275">Gan und Sun, Mai 2025</a>). Kombinieren Sie semantische Übereinstimmung mit harten Filtern: Berechtigungen, Mandant, Risikostufe. Das untenstehende Design zeigt, wie.</p>
<h3 id="Structured-notes-write" class="common-anchor-header">Strukturierte Notizen (schreiben)</h3><p>Lassen Sie den Agenten seinen Plan und seine Arbeitsnotizen außerhalb des Fensters aufbewahren und sie bei Bedarf erneut lesen. Notizen überstehen die Kompaktierung, und das Notizbuch wird zu einem kleinen Datensatz, den der Agent neu schreibt, anstatt zu einem ständig wachsenden Protokoll. Für Erinnerungen, die über Sitzungen hinweg bestehen müssen, schreiben Sie dauerhafte Fakten mit Herkunft (wer, wann, aus welcher Quelle) in einen Speicher, damit eine falsche Notiz gefunden und entfernt werden kann. In unserem <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Artikel über Agenten-Speicher</a> wird ein Milvus-Design dafür gezeigt: ein Append-only-Ereignisprotokoll und ein kuratiertes Wiki, das offline neu aufgebaut wird.</p>
<h3 id="Matching-techniques-to-failures" class="common-anchor-header">Techniken auf Fehlermodi abstimmen</h3><table>
<thead>
<tr><th>Symptom in der Ablaufspur</th><th>Wahrscheinlicher Fehlermodus</th><th>Erster Ansatz</th></tr>
</thead>
<tbody>
<tr><td>Falsches Tool ausgewählt oder ein Tool aufgrund eines ähnlichen Namens halluziniert</td><td>Verwirrung</td><td>Top-k-Tools abrufen; Tool-Beschreibungen präzisieren</td></tr>
<tr><td>Agent wiederholt eine Aktion, die es bereits versucht hat</td><td>Ablenkung</td><td>Verbrauchte Tool-Ergebnisse löschen; früher kompaktieren</td></tr>
<tr><td>Agent zitiert eine „Tatsache“, die aus einem eigenen früheren Fehler stammt</td><td>Vergiftung</td><td>Vor dem Schreiben von Notizen oder Speicher validieren; mit einer sauberen Zusammenfassung neu starten</td></tr>
<tr><td>Die endgültige Antwort vermischt eine frühe falsche Vermutung mit späteren Belegen</td><td>Konflikt</td><td>Fehlgeschlagene Versuche entfernen; Erkundung in einen Sub-Agenten verlagern</td></tr>
<tr><td>Qualität nimmt ab, je länger die Sitzung dauert, ohne dass ein einzelnes schlechtes Element vorliegt</td><td>Verfall</td><td>Kompaktierungsschwelle senken; weniger, bessere Chunks abrufen</td></tr>
</tbody>
</table>
<h2 id="How-to-budget-tokens-across-the-context-window" class="common-anchor-header">So budgetieren Sie Token im Kontextfenster<button data-href="#How-to-budget-tokens-across-the-context-window" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Geben Sie jeder Komponente ein explizites Token-Budget, messen Sie es bei jedem Aufruf und reservieren Sie Spielraum für Ausgabe und Spitzen. Ohne Budget verdrängen die wachsenden Teile (Tool-Ergebnisse und Historie) stillschweigend die wichtigen Teile (Anweisungen und abgerufene Belege).</p>
<p>Hier ist ein durchgerechnetes Beispiel für ein 128K-Token-Fenster. Die Aufteilungen sind ein Ausgangspunkt, den Sie anhand Ihrer eigenen Traces anpassen sollten, keine gemessenen Optima.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-7.png" alt="A to-scale stacked bar of a 128K-token window: instructions 2K, tool definitions 4K, retrieved knowledge 24K, memory 3K, conversation state 16K, scratchpad 3K, current tool results 20K, output reserve 16K and 40K headroom, with a compaction trigger at 96K." class="doc-image" id="a-to-scale-stacked-bar-of-a-128k-token-window:-instructions-2k,-tool-definitions-4k,-retrieved-knowledge-24k,-memory-3k,-conversation-state-16k,-scratchpad-3k,-current-tool-results-20k,-output-reserve-16k-and-40k-headroom,-with-a-compaction-trigger-at-96k.">
    <span>Maßstabsgerechter gestapelter Balken eines 128K-Token-Fensters: Anweisungen 2K, Tool-Definitionen 4K, abgerufenes Wissen 24K, Speicher 3K, Gesprächszustand 16K, Notizblock 3K, aktuelle Tool-Ergebnisse 20K, Ausgabereserve 16K und 40K Spielraum, mit Kompaktierungsauslöser bei 96K.</span>
  </span>

<em>Abbildung 7. Illustratives Token-Budget, maßstabsgerecht gezeichnet. Die Kompaktierung wird bei 75 % des Fensters ausgelöst.</em></p>
<table>
<thead>
<tr><th>Komponente</th><th style="text-align:right">Budget (Token)</th><th style="text-align:right">Anteil</th><th>So bleibt es im Budget</th></tr>
</thead>
<tbody>
<tr><td>Anweisungen</td><td style="text-align:right">2.000</td><td style="text-align:right">1,6 %</td><td>Kurzer System-Prompt; Details in Dateien, die bei Bedarf geladen werden</td></tr>
<tr><td>Tool-Definitionen</td><td style="text-align:right">4.000</td><td style="text-align:right">3,1 %</td><td>Top-k abgerufene Tools, nicht jedes verbundene Tool</td></tr>
<tr><td>Abgerufenes Wissen</td><td style="text-align:right">24.000</td><td style="text-align:right">18,8 %</td><td>Hybride Suche, 8–12 neu bewertete Chunks</td></tr>
<tr><td>Speicher</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3 %</td><td>Nach Benutzer und Aktualität gefiltert, dedupliziert</td></tr>
<tr><td>Gesprächszustand</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5 %</td><td>Laufende Zusammenfassung plus die letzten paar Turns wörtlich</td></tr>
<tr><td>Notizblock / Plan</td><td style="text-align:right">3.000</td><td style="text-align:right">2,3 %</td><td>Ein Notizdatensatz, den der Agent neu schreibt</td></tr>
<tr><td>Aktuelle Tool-Ergebnisse</td><td style="text-align:right">20.000</td><td style="text-align:right">15,6 %</td><td>Große Ausgaben kürzen; nach Verwendung löschen</td></tr>
<tr><td>Ausgabereserve</td><td style="text-align:right">16.000</td><td style="text-align:right">12,5 %</td><td><code translate="no">max_tokens</code>, einschließlich Reasoning</td></tr>
<tr><td>Spielraum</td><td style="text-align:right">40.000</td><td style="text-align:right">31,3 %</td><td>Fängt Spitzen ab; Kompaktierung greift vor der Grenze</td></tr>
<tr><td><strong>Gesamt</strong></td><td style="text-align:right"><strong>128.000</strong></td><td style="text-align:right"><strong>100 %</strong></td><td></td></tr>
</tbody>
</table>
<p>Zählen Sie mit dem Token-Zähler Ihres Anbieters und protokollieren Sie die Zahlen pro Komponente mit jedem Trace, anstatt zu schätzen. Formulieren Sie Schwellenwerte als durchsetzbare Regeln („bei 75 % kompaktieren“, „höchstens 12 abgerufene Chunks“) und nicht als „Kontext klein halten“. Der Spielraum ist gewollt: Angesichts des Kontextverfalls ist ein leeres letztes Drittel billiger, als zu debuggen, was passiert, wenn es sich füllt. Wir haben noch keine gemessenen Zahlen pro Komponente veröffentlicht; protokollieren Sie Ihre eigenen und passen Sie die Aufteilungen entsprechend an.</p>
<h2 id="Where-does-vector-search-fit-in-context-engineering" class="common-anchor-header">Wo passt die Vektorsuche in das Context Engineering?<button data-href="#Where-does-vector-search-fit-in-context-engineering" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Vektorsuche ist der „Auswählen“-Schritt für alles, was Sie nicht über einen exakten Schlüssel nachschlagen können. In Agentensystemen taucht sie an vier Stellen auf, die alle die dynamischen, pro Schritt anfallenden Teile des obigen Budgets bedienen.</p>
<table>
<thead>
<tr><th>Verwendung</th><th>Was indexiert wird</th><th>Üblicherweise benötigter Filter</th><th>Hinweise</th></tr>
</thead>
<tbody>
<tr><td>Tool-Abruf</td><td>Tool-Name + -Beschreibung</td><td>Berechtigungen, Risikostufe, Mandant</td><td>Größter Gewinn, sobald Sie mehr als ein paar Dutzend Tools haben</td></tr>
<tr><td>Wissensabruf</td><td>Dokument-, Ticket- und Wiki-Chunks</td><td>Produkt, Version, Zugriffsebene</td><td>Hybrid aus dichten Vektoren + BM25 hilft bei exakten Bezeichnern</td></tr>
<tr><td>Speicherabruf</td><td>Fakten, Entscheidungen, Episodenzusammenfassungen</td><td>Benutzer-ID, Zeitraum</td><td>Siehe den <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Artikel über Agenten-Speicher</a></td></tr>
<tr><td>Codesuche</td><td>Funktionen und Datei-Chunks</td><td>Repo, Branch, Pfad</td><td>Ergänzt <code translate="no">grep</code>, ersetzt es nicht</td></tr>
</tbody>
</table>
<p>Zwei Eigenschaften sind hier wichtiger als rohe Geschwindigkeit. Erstens: <strong>Gefilterte Suche</strong>: Abruf für Agenten bringt fast immer einen Geltungsbereich mit sich (dieser Benutzer, dieser Mandant, schreibgeschützte Tools), und die <a href="https://milvus.io/docs/filtered-search.md">gefilterte Suche in Milvus</a> wendet skalare Filter als Teil der Vektorabfrage an. Für benutzerbezogenen Speicher im großen Maßstab halten der <a href="https://milvus.io/docs/use-partition-key.md">Partitionsschlüssel</a> und die <a href="https://milvus.io/docs/multi_tenancy.md">Multi-Tenancy-Strategien</a> die Daten jedes Mandanten getrennt. Zweitens: <strong>Hybrider Abruf</strong>: Milvus kann dichte und sparse (BM25) Suchen in einer einzigen Anfrage ausführen und sie mit einem Reranker wie RRF zusammenführen, wie unter <a href="https://milvus.io/docs/multi-vector-search.md">Multi-Vektor-Hybridsuche</a> beschrieben.</p><h2 id="How-to-build-the-select-step-on-Milvus" class="common-anchor-header">So erstellen Sie den Auswahlschritt auf Milvus<button data-href="#How-to-build-the-select-step-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Der Auswahlschritt ist ein kleiner Dienst, der vor jedem Modellaufruf läuft: Er entscheidet, welche Tools, Dokumente und Erinnerungen in das Fenster gelangen, und er setzt das oben genannte Token-Budget durch. Im Folgenden wird eine Möglichkeit gezeigt, ihn mit Milvus als einzigem Speicher zu erstellen. Es ist ein Referenzdesign, kein benchmark-validiertes System.</p>
<h3 id="Architecture" class="common-anchor-header">Architektur<button data-href="#Architecture" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-8.png" alt="Architecture of a context assembler: for each agent step, a query is built from the user message and the current plan step; the assembler retrieves tools from a tool_registry collection with a policy filter, knowledge from a knowledge_chunks collection with hybrid search and keyword match, and memory from the memory_wiki and memory_events collections; a budget step keeps each component under its token limit, orders stable parts first, and sends the assembled context to the model while logging per-component token counts" class="doc-image" id="architecture-of-a-context-assembler:-for-each-agent-step,-a-query-is-built-from-the-user-message-and-the-current-plan-step;-the-assembler-retrieves-tools-from-a-tool_registry-collection-with-a-policy-filter,-knowledge-from-a-knowledge_chunks-collection-with-hybrid-search-and-keyword-match,-and-memory-from-the-memory_wiki-and-memory_events-collections;-a-budget-step-keeps-each-component-under-its-token-limit,-orders-stable-parts-first,-and-sends-the-assembled-context-to-the-model-while-logging-per-component-token-counts">
    <span>Architektur eines Context-Assemblers: Für jeden Agent-Schritt wird eine Abfrage aus der Benutzernachricht und dem aktuellen Planschritt erstellt; der Assembler ruft Tools aus einer tool_registry-Collection mit einem Policy-Filter ab, Wissen aus einer knowledge_chunks-Collection mit Hybridsuche und Schlüsselwortabgleich und Erinnerungen aus den Collections memory_wiki und memory_events; ein Budget-Schritt hält jede Komponente unter ihrem Token-Limit, ordnet stabile Teile zuerst ein und sendet den zusammengesetzten Kontext an das Modell, während die Token-Anzahl pro Komponente protokolliert wird</span>
  </span>

<em>Abbildung 8. Ein Context-Assembler auf Milvus. Konzeptionell.</em></p>
<p>Für jeden Schritt geht der Assembler wie folgt vor:</p>
<ol>
<li><strong>Erstellt eine Abfrage</strong> aus der neuesten Benutzernachricht und dem aktuellen Planschritt des Agenten, nicht aus der gesamten Historie.</li>
<li><strong>Wählt Tools</strong> aus <code translate="no">tool_registry</code> aus, gefiltert nach Richtlinie.</li>
<li><strong>Wählt Wissen</strong> aus <code translate="no">knowledge_chunks</code> aus, nach Bedeutung und exakter Kennung.</li>
<li><strong>Wählt Erinnerungen</strong> aus den beiden Memory-Collections, die in <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Agent Memory nach dem Essay „Dreaming“ von Anthropic</a> beschrieben werden: das Wiki nach Richtung durchsuchen, das Ereignisprotokoll nach Details durchforsten.</li>
<li><strong>Wendet das Budget an</strong>: Jede Komponente wird auf ihr Limit gekürzt, stabile Teile kommen zuerst, damit das Prefix-Caching funktioniert, und die Token-Anzahl pro Komponente wird zusammen mit dem Trace protokolliert.</li>
</ol>
<h3 id="Schema" class="common-anchor-header">Schema<button data-href="#Schema" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p><code translate="no">tool_registry</code>, eine Zeile pro aufrufbarem Tool:</p>
<table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">tool_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Server plus Tool-Name, sodass die erneute Registrierung eines Servers einen Upsert durchführt, statt zu duplizieren</td></tr>
<tr><td><code translate="no">server</code></td><td>VARCHAR</td><td>MCP-Server oder Funktionsgruppe, zu der das Tool gehört</td></tr>
<tr><td><code translate="no">description</code></td><td>VARCHAR, Analyzer und Abgleich aktiviert</td><td>Name plus Beschreibung; Eingabe für BM25 und Schlüsselwortabgleich</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding der <code translate="no">description</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Von der <a href="https://milvus.io/docs/full-text-search.md">BM25-Funktion</a> von Milvus generiert</td></tr>
<tr><td><code translate="no">risk</code></td><td>VARCHAR</td><td><code translate="no">read</code> oder <code translate="no">write</code>; der wichtigste Policy-Filter</td></tr>
<tr><td><code translate="no">allowed_roles</code></td><td>ARRAY aus VARCHAR</td><td>Welche Agent-Rollen oder Mandanten das Tool sehen dürfen</td></tr>
<tr><td><code translate="no">enabled</code></td><td>BOOL</td><td>Deaktiviert ein Tool, ohne es zu löschen</td></tr>
<tr><td><code translate="no">token_cost</code></td><td>INT64</td><td>Tokens, die die vollständige Definition im Prompt kostet, einmalig bei der Registrierung gezählt</td></tr>
<tr><td><code translate="no">spec</code></td><td>JSON</td><td>Die vollständige Tool-Definition, die an das Modell übergeben wird</td></tr>
</tbody>
</table>
<p><code translate="no">knowledge_chunks</code>, eine Zeile pro Chunk aus Dokumentation, Tickets oder Code:</p>
<table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">chunk_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Dokument-ID plus Chunk-Position</td></tr>
<tr><td><code translate="no">doc_id</code>, <code translate="no">source</code></td><td>VARCHAR</td><td>Woher der Chunk stammt, für Zitate und erneute Aufnahme</td></tr>
<tr><td><code translate="no">product</code>, <code translate="no">version</code></td><td>VARCHAR</td><td>Bereichsfilter; alte Versionen bleiben durchsuchbar, bleiben aber außerhalb der Standardergebnisse</td></tr>
<tr><td><code translate="no">access_level</code></td><td>VARCHAR</td><td>Wer ihn sehen darf; wird bei jeder Abfrage gefiltert</td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, Analyzer und Abgleich aktiviert</td><td>Der Chunk; Eingabe für BM25 und Schlüsselwortabgleich</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>Vektoren</td><td>Embedding und BM25 für die Hybridsuche</td></tr>
<tr><td><code translate="no">identifiers</code></td><td>ARRAY aus VARCHAR</td><td>Fehlercodes, Ticketnummern und Symbolnamen, die bei der Aufnahme extrahiert werden, für exakte Suchabfragen</td></tr>
<tr><td><code translate="no">token_count</code></td><td>INT64</td><td>Tokens, die der Chunk kostet, bei der Aufnahme gezählt</td></tr>
<tr><td><code translate="no">updated_at</code></td><td>INT64</td><td>Aktualität, für Tie-Breaks und Prüfungen auf veraltete Inhalte</td></tr>
</tbody>
</table>
<p>Zwei Felder leisten den Großteil der Arbeit. <strong><code translate="no">token_count</code> und <code translate="no">token_cost</code></strong> ermöglichen es dem Assembler, ein Budget zu füllen, indem er gespeicherte Zahlen aufsummiert, statt Kandidaten bei jedem Aufruf zu tokenisieren. <strong>Die Policy-Felder</strong> (<code translate="no">risk</code>, <code translate="no">allowed_roles</code>, <code translate="no">access_level</code>) verwandeln Berechtigungen in eine <a href="https://milvus.io/docs/filtered-search.md">gefilterte Suche</a>: Ein Diagnoseschritt, der nach <code translate="no">risk == &quot;read&quot;</code> filtert, sieht niemals ein Schreib-Tool, egal wie ähnlich dessen Beschreibung ist. Bei vielen Mandanten sorgen ein <a href="https://milvus.io/docs/use-partition-key.md">Partitionsschlüssel</a> auf dem Mandantenfeld und die <a href="https://milvus.io/docs/multi_tenancy.md">Multi-Tenancy-Strategien</a> dafür, dass die Daten der einzelnen Mandanten getrennt bleiben.</p>
<h3 id="Write-path" class="common-anchor-header">Schreibpfad<button data-href="#Write-path" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ul>
<li><strong>Tools</strong> werden geschrieben, wenn sich ein MCP-Server verbindet oder ändert. Der Assembler bettet Name plus Beschreibung ein, zählt die Tokens der vollständigen Definition und führt einen Upsert anhand der <code translate="no">tool_id</code> durch. Die Registrierung kommt selten vor, daher ist das kostengünstig.</li>
<li><strong>Wissen</strong> wird über eine Pipeline aufgenommen: Chunking, Embedding, Token-Zählung, Insert. Ein großer Erstladeprozess läuft als Massenimport schneller (der <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-Connector</a> schreibt Parquet und importiert es); spätere Aktualisierungen erfolgen als Inserts oder Upserts anhand der <code translate="no">chunk_id</code>.</li>
<li><strong>Erinnerungen</strong> werden vom Agenten während der Arbeit in ein Nur-Anhängen-Ereignisprotokoll geschrieben und offline kuratiert. Dieses Design wird im <a href="https://milvus.io/blog/agent-memory-dreaming-retrieval.md">Memory-Artikel</a> behandelt.</li>
</ul>
<h3 id="Read-path-what-happens-on-every-step" class="common-anchor-header">Lesepfad: Was bei jedem Schritt passiert<button data-href="#Read-path-what-happens-on-every-step" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><ol>
<li><strong>Tools.</strong> Führen Sie eine <a href="https://milvus.io/docs/multi-vector-search.md">Hybridsuche</a> (Dense plus BM25, fusioniert mit RRF) auf <code translate="no">tool_registry</code> durch, gefiltert nach <code translate="no">enabled</code>, <code translate="no">risk</code> und Rolle. Gehen Sie die Ergebnisse in der Reihenfolge durch und fügen Sie Tools hinzu, solange die Summe der <code translate="no">token_cost</code> unter dem Tool-Budget bleibt (im obigen Beispiel 4.000 Tokens). Nehmen Sie immer ein kleines <code translate="no">search_tools</code>-Meta-Tool auf, damit der Agent nach weiteren Tools fragen kann, wenn die Top-Ergebnisse nichts Passendes liefern.</li>
<li><strong>Wissen.</strong> Führen Sie eine Hybridsuche auf <code translate="no">knowledge_chunks</code> durch, gefiltert nach Produkt, Version und Zugriffsstufe. Wenn die Anfrage eine exakte Kennung enthält (einen Fehlercode, einen Funktionsnamen, eine Ticketnummer), führen Sie zusätzlich eine wörtliche Suche durch, damit der Chunk, der sie enthält, nie durch eine höher bewertete Paraphrase verloren geht. Ein einfacher <a href="https://milvus.io/docs/keyword-match.md">Schlüsselwortabgleich</a> allein reicht nicht aus: Der Analyzer kann <code translate="no">PAY-1042</code> in <code translate="no">pay</code> und <code translate="no">1042</code> zerlegen und ein beliebiges Token abgleichen. Extrahieren Sie Kennungen bei der Aufnahme in ein <code translate="no">identifiers</code>-<a href="https://milvus.io/docs/array_data_type.md">Array-Feld</a> und filtern Sie danach, oder verwenden Sie <a href="https://milvus.io/docs/phrase-match.md">Phrasenabgleich</a> oder ein <code translate="no">LIKE</code>-Muster auf dem NGRAM-indizierten Text. Führen Sie ein Reranking durch und fügen Sie dann Chunks hinzu, solange die Summe der <code translate="no">token_count</code> unter dem Wissensbudget bleibt.</li>
<li><strong>Erinnerungen.</strong> Durchsuchen Sie das Memory-Wiki nach dem relevanten Thema und führen Sie dann ein grep im Ereignisprotokoll innerhalb der Ereignisse aus, die diese Seite zitiert – innerhalb des Erinnerungsbudgets.</li>
<li><strong>Zusammenbauen.</strong> Setzen Sie Anweisungen und Tool-Definitionen zuerst, da sie sich am wenigsten ändern, danach Wissen, Erinnerungen, Gesprächszustand und das Scratchpad. Protokollieren Sie die Token-Anzahl jeder Komponente zusammen mit dem Trace.</li>
<li><strong>Bei Bedarf komprimieren.</strong> Wenn die Gesamtsumme den Komprimierungsauslöser überschreitet (im Beispiel 75 % des Fensters), leeren Sie zuerst die verbrauchten Tool-Ergebnisse und fassen Sie dann ältere Turns zusammen.</li>
</ol>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/context-engineering-guide-9.png" alt="Worked example of filling a 4,000-token tool budget: hybrid search ranks read-only tools, a write tool is removed by the filter, the assembler adds stored token costs in rank order and stops before the tool that would cross 4,000, sending six tools totalling 3,850 tokens plus a search_tools meta-tool" class="doc-image" id="worked-example-of-filling-a-4,000-token-tool-budget:-hybrid-search-ranks-read-only-tools,-a-write-tool-is-removed-by-the-filter,-the-assembler-adds-stored-token-costs-in-rank-order-and-stops-before-the-tool-that-would-cross-4,000,-sending-six-tools-totalling-3,850-tokens-plus-a-search_tools-meta-tool">
    <span>Arbeitsbeispiel zum Füllen eines 4.000-Token-Tool-Budgets: Die Hybridsuche ordnet schreibgeschützte Tools ein, ein Schreib-Tool wird durch den Filter entfernt, der Assembler addiert die gespeicherten Token-Kosten in Rangfolge und stoppt vor dem Tool, das 4.000 überschreiten würde, und sendet sechs Tools mit insgesamt 3.850 Tokens plus ein search_tools-Meta-Tool</span>
  </span>

<em>Abbildung 9. Füllen des Tool-Budgets anhand gespeicherter Token-Kosten. Beispielhafte Zahlen.</em></p>
<p>Dasselbe Muster deckt auch die Codesuche ab: Indizieren Sie Funktionen und Datei-Chunks mit Repository, Branch und Pfad als Filtern und verwenden Sie den Schlüsselwortabgleich für Symbolnamen. Bei strukturiertem Code sind Symbolindizes und einfaches <code translate="no">grep</code> nach wie vor der billigste erste Schritt; die semantische Suche hat ihren Platz in großen oder unvertrauten Repositories. Unsere Übersicht über <a href="https://milvus.io/blog/claude-code-context-management-tools.md">Open-Source-Tools für das Kontextmanagement von Claude Code</a> vergleicht beide Ansätze.</p>
<p><strong>Warum überhaupt Tools abrufen?</strong> Mit einem Dutzend Tools könnten Sie sie alle senden. Das Muster zahlt sich aus, sobald verbundene MCP-Server Sie in dutzende oder Hunderte von Tools treiben – genau dorther stammen die obigen Verwirrungsergebnisse. Wir haben noch keinen eigenen Benchmark zur Tool-Auswahl durchgeführt, daher sind die obigen RAG-MCP-Zahlen die beste öffentliche Referenz für die Größe des Effekts.</p>
<h2 id="A-checklist-for-context-engineering-in-production" class="common-anchor-header">Eine Checkliste für Context Engineering in der Produktion<button data-href="#A-checklist-for-context-engineering-in-production" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li>Protokollieren Sie den zusammengesetzten Kontext für jeden Modellaufruf – mit Token-Zahlen pro Komponente.</li>
<li>Budgetieren Sie jede Komponente und komprimieren Sie deutlich unterhalb der Fenstergröße.</li>
<li>Setzen Sie stabile Inhalte an den Anfang, damit das Prefix-Caching funktioniert.</li>
<li>Rufen Sie Tools, Dokumente und Erinnerungen pro Schritt mit Bereichsfiltern ab.</li>
<li>Leeren Sie verbrauchte Tool-Ergebnisse; verschieben Sie große Ausgaben aus dem Fenster und behalten Sie eine Referenz.</li>
<li>Validieren Sie, bevor Sie Notizen oder Erinnerungen schreiben, und bewahren Sie die Provenienz.</li>
<li>Verlagern Sie rauschhafte Exploration in Sub-Agenten.</li>
<li>Klassifizieren Sie einen Fehler (Verfall, Vergiftung, Ablenkung, Verwirrung, Konflikt), bevor Sie Prompts ändern.</li>
</ol>
<p>Agenten, die über mehrere Sitzungen laufen, benötigen außerdem ein dauerhaftes Gedächtnis – ein Speicherproblem ebenso wie ein Kontextproblem. <strong><a href="https://cloud.zilliz.com/signup">Erstellen Sie den Auswahlschritt und das Agent Memory auf Zilliz Cloud – kostenlose Stufe –</a></strong>, oder führen Sie <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> lokal in Docker aus.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-context-engineering-in-simple-terms" class="common-anchor-header">Was ist Context Engineering in einfachen Worten?<button data-href="#What-is-context-engineering-in-simple-terms" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Context Engineering bedeutet, auszuwählen, was ein KI-Modell bei jedem Aufruf sieht. Für einen Agenten heißt das, die Anweisungen, Werkzeugdefinitionen, abgerufenen Dokumente, Erinnerungen, den Gesprächsverlauf und Notizen auszuwählen, die in das Kontextfenster gehen, und alles andere herauszulassen. Das Ziel ist es, dem Modell genügend Informationen für den nächsten Schritt zu geben, ohne es in irrelevanten oder widersprüchlichen Tokens zu begraben.</p>
<h3 id="Is-context-engineering-replacing-prompt-engineering" class="common-anchor-header">Ersetzt Context Engineering das Prompt Engineering?</h3><p>Nein. Prompt Engineering ist ein Teil des Context Engineering. Sie benötigen weiterhin klare, gut strukturierte Anweisungen, aber in Agentensystemen machen die Anweisungen in der Regel nur einen kleinen Teil der Tokens aus. Der größte Teil des Kontexts besteht aus Werkzeugdefinitionen, abgerufenen Daten und Verlauf. Die meisten Qualitätsprobleme entstehen also durch das, was ausgewählt und behalten wird – das ist der Teil der Arbeit, der zum Context Engineering gehört.</p>
<h3 id="What-is-context-rot" class="common-anchor-header">Was ist Context Rot?</h3><p>Context Rot ist der Rückgang der LLM-Genauigkeit, wenn die Eingabelänge wächst, selbst wenn die Aufgabe einfach bleibt. Chroma prägte den Begriff in einem technischen Bericht vom Juli 2025, in dem 18 Modelle getestet wurden und festgestellt wurde, dass die Leistung bei längeren Eingaben und ablenkendem Inhalt unzuverlässiger wird. Die praktische Lehre daraus ist, weniger, aber relevantere Tokens zu senden, anstatt sich auf ein großes Kontextfenster zu verlassen. Weitere Details finden Sie in <a href="https://milvus.io/blog/keeping-ai-agents-grounded-context-engineering-strategies-that-prevent-context-rot-using-milvus.md">KI-Agenten geerdet halten</a>.</p>
<h3 id="How-big-should-my-agents-context-be" class="common-anchor-header">Wie groß sollte der Kontext meines Agenten sein?</h3><p>Dimensionieren Sie ihn nach Budget, nicht nach dem Maximum des Modells. Ein brauchbarer Ausgangspunkt ist, explizite Token-Limits pro Komponente festzulegen (Anweisungen, Werkzeuge, abgerufenes Wissen, Speicher, Verlauf, Notizen, Ausgabe) und eine Kompaktierung bei etwa 70–80 % des Fensters auszulösen, wobei der Rest als Puffer bleibt. Messen Sie dann die tatsächlichen Token-Anzahlen pro Komponente in Ihren Traces und passen Sie entsprechend an.</p>
<h3 id="How-does-a-vector-database-help-with-context-engineering" class="common-anchor-header">Wie hilft eine Vektordatenbank beim Context Engineering?</h3><p>Eine Vektordatenbank übernimmt den Schritt „Auswählen“ für Inhalte, die nicht über einen exakten Schlüssel nachgeschlagen werden können. Sie ruft die wenigen relevanten Werkzeuge, Dokumentabschnitte, Code-Snippets oder Erinnerungen für den aktuellen Schritt ab – gefiltert nach Benutzer, Mandant oder Berechtigung –, sodass nur diese das Modell erreichen. Dadurch bleiben die dynamischen Teile des Kontexts klein, was Kontextverwirrung und Context Rot entgegenwirkt.</p>
<h3 id="Should-I-use-sub-agents-or-compaction-for-long-tasks" class="common-anchor-header">Sollte ich für lange Aufgaben Sub-Agenten oder Kompaktierung verwenden?</h3><p>Verwenden Sie Kompaktierung, wenn die Historie eines einzelnen Agenten wächst, die Arbeit aber ein einziger Strang bleibt; sie erhält die Kontinuität, allerdings auf Kosten einiger Details. Verwenden Sie Sub-Agenten, wenn die Aufgabe trennbare Teile hat, etwa das Durchsuchen einer Codebasis oder das Lesen vieler Dokumente, denn jeder Sub-Agent arbeitet in einem sauberen Fenster und liefert nur ein kurzes Ergebnis zurück. Viele Produktionsagenten nutzen beides.</p>
