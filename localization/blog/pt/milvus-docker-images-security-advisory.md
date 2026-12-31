---
id: milvus-docker-images-security-advisory.md
title: Aviso de segurança para seis imagens Docker do Milvus com a tag latest
author: Milvus
date: 2026-12-31T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, Docker, security advisory'
meta_keywords: 'Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory'
meta_title: Milvus Docker images under investigation | Security advisory
desc: >-
  Estamos investigando um relatório sobre seis imagens do Docker Hub marcadas
  como latest. Verifique seus registros de pull e imagens em cache em relação
  aos digests relatados antes de executá-las.
origin: 'https://milvus.io/blog/milvus-docker-images-security-advisory.md'
---
<p><em>31 de dezembro de 2026 · Investigação em andamento</em></p>
<p>Estamos investigando um relato de possíveis envios não autorizados para seis repositórios <code translate="no">milvusdb</code> no Docker Hub entre 22 e 23 de dezembro de 2026. O relato diz respeito a imagens Linux AMD64 (<code translate="no">linux/amd64</code>) marcadas com a tag <code translate="no">latest</code>. Não confirmamos de forma independente o que as imagens relatadas continham ou se elas expuseram algum dado.</p>
<p><strong>Se você baixou, espelhou, criou a partir ou executou qualquer uma das imagens abaixo a partir de 22 de dezembro, verifique seus registros antes de usar essas imagens novamente.</strong> Inclua implantações que não especificaram tag nem digest e que usaram o padrão <code translate="no">latest</code>. Verifique também runners de CI, espelhos de registry e cópias com tags alteradas.</p>
<h2 id="Which-images-should-I-check" class="common-anchor-header">Quais imagens devo verificar?<button data-href="#Which-images-should-I-check" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>As datas acima se referem aos envios relatados. Não estabelecemos uma janela exata de exposição. Os digests abaixo são identificadores do relato. Uma correspondência justifica uma investigação.</p>
<ul>
<li><code translate="no">milvusdb/milvus:latest</code> (índice)<br>
<code translate="no">sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239</code></li>
<li><code translate="no">milvusdb/etcd:latest</code> (índice)<br>
<code translate="no">sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c</code></li>
<li><code translate="no">milvusdb/milvus-operator:latest</code> (índice)<br>
<code translate="no">sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c</code></li>
<li><code translate="no">milvusdb/milvus-backup:latest</code> (índice)<br>
<code translate="no">sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867</code></li>
<li><code translate="no">milvusdb/milvus-config-tool:latest</code> (índice)<br>
<code translate="no">sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3</code></li>
<li><code translate="no">milvusdb/milvus-dev:latest</code> (manifesto)<br>
<code translate="no">sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567</code></li>
</ul>
<p>Em 31 de dezembro, verificamos que todas as seis tags <code translate="no">latest</code> no Docker Hub apontavam para digests diferentes daqueles relatados acima. Um novo pull não pode informar qual imagem você usou anteriormente. Cópias em cache e imagens criadas a partir delas podem persistir após uma tag ser alterada.</p>
<h2 id="How-to-check-without-starting-a-container" class="common-anchor-header">Como verificar sem iniciar um contêiner<button data-href="#How-to-check-without-starting-a-container" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ol>
<li><p><strong>Preserve seus registros primeiro.</strong> Guarde logs de pull, referências de imagem, registros de build de CI, logs de auditoria do registry e histórico de implantação. Evite baixar ou executar uma imagem suspeita para verificá-la.</p></li>
<li><p><strong>Verifique as cópias locais.</strong> Se você usa Docker, liste as imagens já presentes no host. Este comando não baixa nem inicia imagens. Um resultado vazio não pode descartar o uso anterior.</p>
<pre><code translate="no" class="language-bash">docker image ls --<span class="hljs-built_in">all</span> --digests --no-trunc
<button class="copy-code-btn"></button></code></pre></li>
<li><p><strong>Compare o mesmo tipo de digest.</strong> Um índice multi-plataforma aponta para manifestos de plataforma separados. Um ID de imagem do Kubernetes ou um ID de imagem local do Docker pode ser diferente do digest do índice. Se você tiver apenas um digest de plataforma, use seu registry ou registros de build para identificar o índice pai. Um digest ausente ou de tipo diferente deixa o resultado não resolvido. Consulte <a href="https://docs.docker.com/dhi/explore/security-concepts/digests/">como funcionam os digests de imagem do Docker</a>.</p></li>
</ol>
<h2 id="What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="common-anchor-header">O que fazer se você encontrar uma correspondência ou não puder descartar a exposição<button data-href="#What-to-do-if-you-find-a-match-or-cannot-rule-out-exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pause o uso de qualquer cópia que você não possa verificar. Para novas implantações, use um digest verificado em relação a um registro de lançamento confiável.</p><ul>
<li><strong>Somente puxada ou em cache.</strong> Coloque em quarentena a cópia correspondente e mantenha seus metadados para investigação. Apenas a ação de pull não confirma que um contêiner foi executado.</li>
<li><strong>Usada em um build.</strong> Identifique as imagens derivadas e onde elas foram implantadas. Reconstrua-as em um ambiente limpo. Se uma etapa do build executou código da imagem, aplique a próxima etapa também ao ambiente de build.</li>
<li><strong>Executou a imagem, ou não é possível descartar a execução.</strong> Envolva sua equipe de segurança, isole as cargas de trabalho afetadas e preserve as evidências. Revise os logs de acesso, revogue ou rotacione as credenciais disponíveis para essas cargas de trabalho e implante novamente a partir de uma imagem verificada.</li>
</ul>
<p>Esta investigação é separada do <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">aviso do SDK Python do PyMilvus</a>. Não estabelecemos uma conexão entre os dois relatos.</p>
<h2 id="Contact" class="common-anchor-header">Contato<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Envie um e-mail para <a href="mailto:security@zilliz.com">security@zilliz.com</a> com o nome da imagem, digest, plataforma e horário aproximado de pull ou execução, incluindo o fuso horário. Por favor, omita credenciais, logs brutos e outras informações sensíveis. Atualizaremos esta página à medida que verificarmos mais detalhes.</p>
