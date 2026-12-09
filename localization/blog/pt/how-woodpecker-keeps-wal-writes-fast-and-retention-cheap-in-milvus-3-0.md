---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Como o Woodpecker Mantém as Escritas WAL Rápidas e a Retenção Barata no Milvus
  3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Explore como o modo de serviço Woodpecker no Milvus 3.0 separa gravações WAL
  rápidas da retenção de logs com replicação direta, leituras locais e
  armazenamento de objetos.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>O log write-ahead (WAL) sempre foi um ato de equilíbrio entre três objetivos: durabilidade, latência e custo.</p>
<p>Sistemas de log distribuídos tradicionais, como Kafka, Pulsar e BookKeeper, tornaram-se componentes fundamentais para bancos de dados e plataformas de streaming. Eles fornecem replicação confiável e persistência escalável, mas muitos desses sistemas foram projetados em torno de premissas da era dos data centers. Embora tenham evoluído para suportar implantações em nuvem, o tráfego de replicação, a retenção local e a recuperação continuam sendo fatores de custo significativos.</p>
<p>Os ambientes de nuvem introduzem um conjunto diferente de restrições. Um banco de dados executado entre zonas de disponibilidade precisa considerar mais do que a corretude da replicação. O tráfego de rede entre AZs afeta diretamente os custos operacionais. A capacidade local de SSD é cara se comparada ao armazenamento de objetos. A recuperação e o dimensionamento precisam funcionar com eficiência em ambientes onde os nós podem ser substituídos dinamicamente.</p>
<p>Esse problema nos levou a desenvolver o <strong>Woodpecker</strong>, o serviço WAL nativo do Milvus projetado para implantações em nuvem. Do RocksMQ em implantações autônomas ao Kafka e Pulsar em clusters distribuídos, o Milvus evoluiu continuamente sua arquitetura de WAL. O Woodpecker aproveita lições de sistemas de log distribuídos como o BookKeeper, mas redesenha o caminho de dados em torno do armazenamento e da rede na nuvem.</p>
<p>O Milvus suporta dois modos do Woodpecker:</p>
<ul>
<li><strong>Modo incorporado (disponível no Milvus 2.6+):</strong> otimizado para sobrecarga mínima de infraestrutura.</li>
<li><strong>Modo Service (disponível no Milvus 3.0+):</strong> projetado para oferecer baixa latência mantendo os custos de infraestrutura baixos.</li>
</ul>
<p>Este artigo começa com o caminho de escrita do modo incorporado e, em seguida, examina como o modo Service reduz a latência de escrita e controla os custos de armazenamento e de rede entre AZs.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">O modo incorporado grava diretamente no armazenamento de objetos<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O caminho incorporado é propositalmente pequeno. Um cliente Woodpecker dentro do Milvus coleta as escritas em memória e descarrega um lote para o armazenamento de objetos. O Etcd mantém os metadados do log. Nenhum servidor de log dedicado fica entre o cliente e o armazenamento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 1. O modo incorporado armazena em buffer as escritas dentro do Milvus e envia lotes diretamente para o armazenamento de objetos.</em></p>
<p>Para cargas de trabalho que valorizam a taxa de transferência mais do que a latência de uma escrita individual, esse é um arranjo econômico. Ele elimina o custo computacional e operacional de um cluster de mensageria separado. O WAL ainda consome memória e incorre em cobranças de armazenamento e requisições, mas há muito pouca infraestrutura adicional para executar.</p>
<p>A janela de lote define o limite. Uma escrita não pode ser concluída até que seu lote chegue ao armazenamento de objetos. Reduzir essa espera exige um local diferente para confirmar a escrita, que é o que o <strong>modo Service do Woodpecker</strong> oferece.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">O modo Service conclui escritas em LogStores replicados<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O modo Service posiciona réplicas do LogStore entre o cliente Woodpecker e o armazenamento de objetos. O cliente grava nas réplicas, aguarda um quórum e pode concluir a operação de append antes que o log tenha sido enviado ao armazenamento de objetos. Isso mantém o upload para o armazenamento de objetos fora do caminho de confirmação da escrita.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figura 2. As réplicas do LogStore confirmam novas escritas; os segmentos rotacionados são enviados ao armazenamento de objetos compartilhado.</em></p>
<p>Adicionar réplicas gera seus próprios custos. O Woodpecker os limita permitindo que o cliente coordene a replicação diretamente, escolhendo réplicas próximas para leituras e removendo rapidamente os segmentos concluídos dos discos locais.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">O cliente coordena a replicação em uma única ida e volta</h3><p>Em um caminho de escrita mediado por broker, o cliente primeiro envia o payload para um broker ou líder. Esse nó o encaminha para as réplicas e aguarda as confirmações necessárias. O salto inicial ocorre antes do trabalho de replicação e pode cruzar, por conta própria, um limite de zona de disponibilidade.</p>
<p>O Woodpecker usa replicação conduzida pelo cliente. Seu cliente envia o payload diretamente às réplicas em paralelo e coleta as confirmações delas. A replicação por quórum leva uma única ida e volta de rede (RTT), evitando a etapa extra de encaminhamento por um broker ou líder.</p>
<p>Com três réplicas em três zonas de disponibilidade (AZs) e o cliente em uma dessas zonas, duas cópias do payload cruzam os limites das AZs. Um caminho mediado por broker pode incorrer nessas mesmas transferências de replicação, mais a transferência inicial do cliente para o broker. A replicação direta remove esse salto adicional sem reduzir o número de réplicas.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">Os leitores escolhem uma réplica próxima e a acessam diretamente</h3><p>Quando o log tem réplicas entre AZs, um leitor muitas vezes tem os dados de que precisa por perto. Enviar a solicitação por um broker remoto adiciona um salto de rede e potencialmente uma cobrança entre AZs, mesmo quando uma réplica local poderia atendê-la.</p>
<p>O cliente do Woodpecker usa informações de topologia para escolher a réplica disponível mais próxima e faz a leitura diretamente dela. Quando uma réplica elegível está disponível na AZ do leitor, a leitura permanece local. O cliente pode recorrer a uma réplica remota quando a réplica local não puder atender à solicitação.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">A rotação de segmentos mantém o histórico retido fora dos discos locais</h3><p>As réplicas do LogStore oferecem um local rápido para aceitar escritas. Manter horas ou dias de dados de log ali recriaria o custo de armazenamento que o armazenamento de objetos pretende evitar.</p>
<p>O Woodpecker divide um fluxo de log em segmentos e acompanha o ciclo de vida de cada segmento, inclusive se seus dados estão mantidos localmente ou no armazenamento de objetos. Quando um segmento é rotacionado, você pode enviar o segmento concluído como um todo. Seu estado identifica onde os dados estão, portanto movê-lo para o armazenamento de objetos faz parte do ciclo de vida normal do log.</p>
<p>Isso difere de adicionar uma camada remota abaixo de um log gerenciado principalmente em discos locais. Esse design precisa manter mapeamentos e metadados entre os dois armazenamentos. O Woodpecker gerencia o posicionamento no nível do segmento e envia os segmentos rotacionados prontamente, deixando os discos locais para armazenar escritas recentes e segmentos cujos uploads ainda não foram concluídos.</p>
<p>A janela de retenção é importante mesmo em alta taxa de transferência. A 1 GB/s, atrasar os uploads por apenas uma hora deixa 3,6 TB de dados lógicos nos discos locais antes da replicação, usando unidades decimais. Rotacionar segmentos continuamente permite que os uploads acompanhem a ingestão. A taxa de transferência de upload ainda importa: se os uploads ficarem para trás, os segmentos pendentes continuarão a ocupar espaço local.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Um nó com falha não exige a cópia de todo o seu histórico de log</h3><p>Quando um nó possui um log retido grande, substituí-lo pode exigir copiar esse histórico dos nós sobreviventes. Esse trabalho compete pelo disco e pela largura de banda de rede deles e pode gerar cobranças entre AZs. Substituir muitos nós de uma vez cria uma operação de cópia muito maior, o que é especialmente arriscado quando instâncias spot podem ser reclamadas.</p>
<p>O Woodpecker mantém os segmentos retidos no armazenamento de objetos compartilhado. Durante o failover, as réplicas sobreviventes podem enviar os dados de log pendentes para que a recuperação da réplica prossiga sem esperar copiar todo o histórico de log de um nó para um substituto.</p>
<p>O armazenamento retido, portanto, escala por meio do armazenamento de objetos, e a recuperação evita o gargalo de largura de banda de reconstruir históricos completos por meio de cópias nó a nó. Substituições em grande escala de nós também evitam os picos de disco e rede causados pela recópia desses históricos. As réplicas locais continuam responsáveis pelas escritas recentes; seus discos não precisam carregar todo o período de retenção.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Escritas em milissegundos com menores custos de rede e retenção<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Em uma implantação representativa de três réplicas entre AZs, o modo Service mantém a latência de escrita na faixa dos milissegundos em hardware equivalente, comparável em ordem de grandeza a um WAL tradicional com três réplicas em disco local. A economia vem dos bytes que não precisam mais de um salto de rede extra nem de armazenamento de longo prazo em discos replicados.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">Tráfego entre AZs</h3><p>Considere uma implantação de três AZs com uma réplica por AZ e um cliente em uma dessas zonas. Se o broker ou líder tem a mesma probabilidade de estar em qualquer AZ, o salto inicial de escrita cruza um limite de AZ com probabilidade 2/3. A replicação então adiciona duas cópias do payload entre AZs. Para leituras, a comparação assume a seleção de réplicas sem preferência pela AZ do leitor.</p>
<table>
<thead>
<tr><th><strong>Caminho</strong></th><th><strong>Baseline mediado por broker</strong></th><th><strong>Modo Service do Woodpecker</strong></th></tr>
</thead>
<tbody>
<tr><td>Escrita</td><td>2 + 2/3 cópias do payload entre AZs em média</td><td>2 cópias do payload entre AZs</td></tr>
<tr><td>Leitura</td><td>2/3 das leituras cruzam AZs em média</td><td>Leituras locais quando uma réplica elegível na mesma AZ está disponível</td></tr>
</tbody>
</table>
<p>O caminho de escrita economiza, em média, 2/3 de uma transferência de payload, ou 25% do tráfego de payload entre AZs do baseline. No caminho de leitura, a localidade evita as transferências que as leituras remotas do baseline incorreriam.</p>
<p>A uma taxa constante de 20 MB/s, um mês de 30 dias contém 51,840 GB de escritas (unidades decimais). Com uma tarifa de transferência assumida de $0.01/GB em cada extremidade de uma transferência entre AZs, a economia no caminho de escrita é:</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691.20 por mês</p>
<p>Se as leituras também sustentarem 20 MB/s e puderem usar todas as réplicas locais, o mesmo cálculo gera outros $691.20 por mês em tráfego de leitura evitado. Esses valores descrevem a topologia especificada e as premissas de roteamento; outros posicionamentos de réplicas e políticas de roteamento alteram a comparação.</p>
<h3 id="Retained-storage" class="common-anchor-header">Armazenamento retido</h3><p>Uma taxa constante de 20 MB/s produz 5,184 GB de dados lógicos de log em 72 horas. Reter esse volume em três réplicas gp3 exige 15,552 GB de capacidade provisionada. Reter o mesmo histórico no S3 Standard é cobrado como uma única cópia lógica. Usando tarifas ilustrativas de <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0.023/GB-month para S3 Standard resulta em:</p>
<table>
<thead>
<tr><th><strong>Abordagem de armazenamento</strong></th><th><strong>Volume de armazenamento retido</strong></th><th><strong>Custo mensal de capacidade</strong></th></tr>
</thead>
<tbody>
<tr><td>Três réplicas gp3</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>Uma cópia lógica no S3 Standard</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>
<p>Nessas tarifas, a diferença de custo de capacidade é de cerca de $1,747 por mês, com três réplicas gp3 custando aproximadamente 15.7 vezes mais por GB lógico. As tarifas são ilustrativas, e não uma cotação atual da AWS; os preços reais dependem da região e da data.</p><p>O volume retido depende da ingestão, das configurações de retenção e do progresso do consumidor. O modo de serviço também precisa de computação do LogStore, capacidade local para dados recentes e uploads pendentes, e requisições ao armazenamento de objetos. A tabela isola o custo de reter o mesmo histórico nos dois meios de armazenamento.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Implantar o modo de serviço com o Helm chart do Milvus<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O modo de serviço é executado como pods dedicados em uma implantação distribuída do Milvus e pode ser escalado independentemente dos outros componentes do Milvus. Com o repositório Helm do Milvus configurado, o seguinte comando o habilita:</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> faz o Milvus sair do caminho embutido, e <code translate="no">woodpecker.enabled=true</code> informa ao chart que deve implantar o serviço dedicado. O par de imagens acima segue a recomendação do <a href="https://milvus.io/docs/woodpecker.md">guia de implantação do Woodpecker</a>.</p>
<p>O chart implanta o serviço WAL junto com o Milvus, eliminando a necessidade de instalar e manter um cluster Kafka ou Pulsar separado. A capacidade do LogStore pode então ser ajustada à carga de escrita independentemente dos outros componentes do Milvus.</p>
<custom-h1>Experimente o Woodpecker na sua carga de escrita</custom-h1><p>Os dois modos do Woodpecker colocam o reconhecimento de gravação em lugares diferentes. O modo embutido aguarda um lote chegar ao armazenamento de objetos e mantém a infraestrutura WAL dedicada ao mínimo. O modo de serviço reconhece as gravações por meio de réplicas e depois usa o armazenamento de objetos para retenção e recuperação. A replicação direta e as leituras locais evitam que o serviço adicional introduza saltos de rede desnecessários.</p>
<p>Se a sua carga de trabalho precisa de baixa latência de gravação entre AZs, experimente o modo de serviço do Woodpecker no Milvus 3.0. A <a href="https://milvus.io/docs/woodpecker.md">documentação do Woodpecker</a> cobre implantação e ajuste, e as <a href="https://milvus.io/docs/release_notes.md">notas da versão do Milvus 3.0</a> cobrem o lançamento mais amplo. Para discutir sua taxa de ingestão, requisitos de latência ou topologia de implantação com a equipe, participe da <a href="https://discord.com/invite/8uyFbECzPX">comunidade Milvus no Discord</a>.</p>
<custom-h1></custom-h1>
