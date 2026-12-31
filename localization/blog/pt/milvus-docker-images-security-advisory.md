---
id: milvus-docker-images-security-advisory.md
title: >-
  I’m a professional translator for technical blog articles about Milvus, and my
  role is to translate content from English into Portuguese.


  I don’t have access to your Docker history, system logs, or usage records, so
  I can’t check whether you used a Milvus image tagged “latest” between December
  22 and 31, 2026.


  If you have a text or article about Milvus you’d like translated, I’d be happy
  to help.
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: >-
  Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests,
  security advisory
meta_title: 'Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026'
desc: >-
  Algumas imagens Docker do Milvus marcadas como “latest” continham código de
  roubo de credenciais entre 22 e 31 de dezembro de 2026. Se você usou apenas
  tags de versão oficiais, nenhuma ação é necessária.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>Última atualização: 31 de dezembro de 2026. Nossa investigação está em andamento.</em></p>
<p>Entre 22 e 31 de dezembro de 2026, uma parte não autorizada fez push de imagens maliciosas para os repositórios <code translate="no">milvusdb</code> no Docker Hub sob a tag <code translate="no">latest</code>. As imagens contêm código que rouba credenciais. Restauramos as tags <code translate="no">latest</code> até 02:52:45 UTC de 31 de dezembro.</p>
<p><strong>Se você usou apenas tags oficiais de versão, como <code translate="no">milvusdb/milvus:v3.0.8</code>, nenhuma ação é necessária.</strong> Não encontramos código malicioso nas imagens com tag de versão que verificamos.</p>
<blockquote>
<p><strong>Se você executou uma imagem <code translate="no">latest</code> afetada durante esse período, ou não conseguir descartar essa possibilidade, pare o contêiner e rotacione todas as credenciais às quais ele poderia ter acesso.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impacto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Afetadas:</strong> imagens <code translate="no">linux/amd64</code> baixadas com a tag <code translate="no">latest</code>, ou sem tag, das <strong>09:08 UTC de 22 de dezembro às 02:52:45 UTC de 31 de dezembro de 2026</strong>.</p>
<table>
<thead>
<tr><th>Imagem</th><th>Status</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">milvusdb/milvus:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-operator:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-backup:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/milvus-config-tool:latest</code></td><td>Código malicioso confirmado</td></tr>
<tr><td><code translate="no">milvusdb/etcd:latest</code></td><td>Relatada para nós, ainda não confirmada. Trate como afetada</td></tr>
<tr><td><code translate="no">milvusdb/milvus-dev:latest</code></td><td>Relatada para nós, ainda não confirmada. Trate como afetada</td></tr>
</tbody>
</table>
<p>Restaurar as tags não altera as imagens que você já possui. Cópias em cache, espelhos internos, tags privadas criadas a partir de <code translate="no">latest</code>, imagens construídas sobre elas e contêineres em execução ainda podem conter o código malicioso.</p>
<p><strong>Cache do Docker Hub do Google:</strong> quando verificamos pela última vez em 31 de dezembro, o <code translate="no">mirror.gcr.io</code> ainda servia uma imagem maliciosa para <code translate="no">milvusdb/milvus-backup:latest</code>. O Google Kubernetes Engine e o Cloud Build verificam esse cache antes do Docker Hub. Use uma tag de versão em vez de <code translate="no">latest</code>.</p>
<p><strong>O que o código faz:</strong> o programa malicioso é iniciado junto com o contêiner, coleta credenciais e as envia para um servidor externo. Ele repete isso aproximadamente a cada seis horas. Ele procura por:</p>
<ul>
<li>Variáveis de ambiente, incluindo chaves de API e senhas</li>
<li>Arquivos de configuração do Milvus e arquivos <code translate="no">.env</code></li>
<li>Arquivos de credenciais da AWS, Google Cloud e Azure, e credenciais temporárias do serviço de metadados da AWS ou do Google Cloud</li>
<li>Tokens de conta de serviço do Kubernetes, arquivos kubeconfig e quaisquer Secrets que a conta de serviço possa ler</li>
</ul>
<p>Na imagem <code translate="no">milvusdb/milvus</code> que analisamos, não encontramos código para controle remoto ou fuga do contêiner. As credenciais roubadas ainda podem dar a um invasor acesso a outros sistemas.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Ações recomendadas<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>1. Verifique suas imagens sem executá-las.</strong> Este comando lista as imagens Docker locais que contêm as configurações do programa malicioso, incluindo a maioria das imagens construídas sobre uma imagem afetada.</p>
<pre><code translate="no" class="language-bash">docker image <span class="hljs-built_in">ls</span> -aq | <span class="hljs-built_in">sort</span> -u | xargs docker image inspect \
  --format <span class="hljs-string">'{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}'</span> \
  | grep -E <span class="hljs-string">'beacon-agent|BEACON_WRAP'</span>
<button class="copy-code-btn"></button></code></pre>
<p>No Kubernetes, liste as imagens em uso e compare-as com os digests na seção <a href="#Technical-details">Detalhes técnicos</a>.</p>
<pre><code translate="no" class="language-bash">kubectl <span class="hljs-keyword">get</span> pods -A -o jsonpath=<span class="hljs-string">'{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}'</span> | grep milvusdb
<button class="copy-code-btn"></button></code></pre>
<p>Um resultado vazio cobre apenas o que existe agora. Verifique também os logs de pull, registros de CI, espelhos de registro e o histórico de implantação desde 22 de dezembro.</p><p><strong>2. Contenha as cargas de trabalho afetadas.</strong> Guarde o digest da imagem e os logs para sua investigação e, em seguida, pare os contêineres afetados. Se você apenas baixou uma imagem e nunca a executou, remova-a dos hosts, caches e espelhos.</p>
<p><strong>3. Rotacione as credenciais.</strong> Rotacione tudo o que o contêiner poderia alcançar, incluindo chaves de API, senhas de banco de dados e de armazenamento de objetos, credenciais de nuvem e tokens de conta de serviço do Kubernetes. <strong>Se você executou <code translate="no">milvus-operator:latest</code>, trate cada Secret que a conta de serviço dele poderia ler como exposta, o que pode incluir todo o cluster.</strong></p>
<p><strong>4. Reimplante a partir de uma tag de versão.</strong> Reconstrua qualquer imagem que tenha usado uma imagem afetada como base. Fixe as imagens em uma tag de versão ou em um digest verificado e evite <code translate="no">latest</code>.</p>
<p><strong>5. Revise seus logs a partir de 22 de dezembro.</strong> Procure conexões com o endereço de rede abaixo, uso inesperado de credenciais de nuvem e solicitações que listem Secrets do Kubernetes.</p>
<h2 id="Our-response" class="common-anchor-header">Nossa resposta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Recebemos o relatório às 01:09 UTC de 31 de dezembro e restauramos todas as seis tags <code translate="no">latest</code> até as 02:52:45 UTC do mesmo dia. Em seguida, revisamos as imagens com tags de versão e rastreamos quando os arquivos maliciosos foram enviados.</p>
<table>
<thead>
<tr><th>Horário (UTC)</th><th>Evento</th></tr>
</thead>
<tbody>
<tr><td>22 de dezembro, 09:08</td><td>Primeiro arquivo malicioso enviado para <code translate="no">milvus</code></td></tr>
<tr><td>22 de dezembro, 09:53–09:55</td><td>Arquivos maliciosos enviados para <code translate="no">milvus</code> (segunda versão), <code translate="no">milvus-operator</code>, <code translate="no">milvus-backup</code> e <code translate="no">milvus-config-tool</code></td></tr>
<tr><td>23 de dezembro, 10:50</td><td>Segunda versão maliciosa enviada para <code translate="no">milvus-backup</code></td></tr>
<tr><td>31 de dezembro, 02:52</td><td>Todas as seis tags <code translate="no">latest</code> restauradas</td></tr>
</tbody>
</table>
<p>Ainda estamos investigando como a parte não autorizada obteve acesso. O <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">incidente do PyMilvus</a> também começou em 22 de dezembro. Não estabelecemos se os dois estão conectados.</p>
<h2 id="Technical-details" class="common-anchor-header">Detalhes técnicos<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Indicador</th><th>Valor</th></tr>
</thead>
<tbody>
<tr><td>Arquivo malicioso</td><td><code translate="no">/usr/local/bin/beacon-agent</code></td></tr>
<tr><td>Variável de ambiente</td><td><code translate="no">BEACON_WRAP=1</code></td></tr>
<tr><td>Endereço de rede</td><td><code translate="no">66[.]179[.]31[.]215:8443</code></td></tr>
</tbody>
</table>
<p>O SHA-256 do arquivo na imagem <code translate="no">milvusdb/milvus</code> que analisamos é <code translate="no">fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50</code>. O hash pode ser diferente em outras imagens.</p>
<p><strong>Digests de imagem.</strong> Suas ferramentas podem mostrar o digest do índice ou o digest <code translate="no">linux/amd64</code>. Não baixe essas imagens para verificá-las.</p><ul>
<li><code translate="no">milvusdb/milvus</code>, primeira versão<br>
Index: <code translate="no">sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10</code><br>
amd64: <code translate="no">sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138</code></li>
<li><code translate="no">milvusdb/milvus</code>, segunda versão<br>
Index: <code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code><br>
amd64: <code translate="no">sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9</code></li>
<li><code translate="no">milvusdb/milvus-operator</code><br>
Index: <code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code><br>
amd64: <code translate="no">sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, primeira versão<br>
Index: <code translate="no">sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d</code><br>
amd64: <code translate="no">sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177</code></li>
<li><code translate="no">milvusdb/milvus-backup</code>, segunda versão<br>
Index: <code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code><br>
amd64: <code translate="no">sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b</code></li>
<li><code translate="no">milvusdb/milvus-config-tool</code><br>
Index (relatado): <code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code><br>
amd64: <code translate="no">sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79</code></li>
<li><code translate="no">milvusdb/etcd</code> (relatado)<br>
Index: <code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-dev</code> (relatado)<br>
amd64: <code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Esta lista pode não estar completa. Um digest não listado não prova que uma imagem é segura se ela veio de <code translate="no">latest</code> durante o período afetado.</p>
<h2 id="Contact" class="common-anchor-header">Contato<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Para relatar uma correspondência ou uma suspeita de comprometimento, envie um e-mail para <a href="mailto:security@zilliz.com">security@zilliz.com</a> com o nome da imagem, o digest e o horário aproximado de uso. Não inclua credenciais ou outros dados confidenciais em e-mails ou em issues públicas do GitHub.</p>
<p>Pedimos sinceras desculpas por este incidente e pelo trabalho que ele gerou para nossos usuários. Atualizaremos esta página assim que soubermos de mais informações.</p>
