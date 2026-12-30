---
id: pymilvus-3-0-6-security-advisory.md
title: >-
  Aviso de Segurança: Incidente na Cadeia de Suprimentos do SDK Python PyMilvus
  (3.0.6 e 3.1.0rc122)
author: Milvus
date: 2026-12-24T00:00:00.000Z
tag: Announcements
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, security advisory'
meta_keywords: >-
  PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122,
  MAL-2026-22228, supply chain
meta_title: |
  Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >-
  PyMilvus 3.0.6 e 3.1.0rc122 continham código malicioso. Se você instalou
  qualquer uma dessas versões, atualize para 3.0.7 e reconstrua quaisquer
  ambientes afetados.
origin: 'https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md'
---
<p><em>Última atualização: 24 de dezembro de 2026</em></p>
<p>Em 22 de dezembro de 2026, uma parte não autorizada usou uma conta de CI do PyMilvus para publicar duas versões do PyMilvus, o SDK Python para Milvus, que continham código malicioso. Removemos ambas as versões, rotacionamos as credenciais da conta e reforçamos nossos controles de publicação.</p>
<p><strong>Com base em nossa investigação até o momento, não encontramos evidências de que o código malicioso tenha transmitido qualquer dado com sucesso.</strong></p>
<blockquote>
<p><strong>Se você instalou <code translate="no">pymilvus==3.0.6</code> do PyPI ou <code translate="no">pymilvus==3.1.0rc122</code> do TestPyPI, atualize para o PyMilvus 3.0.7 e reconstrua todos os ambientes afetados.</strong></p>
</blockquote>
<h2 id="Impact" class="common-anchor-header">Impacto<button data-href="#Impact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><strong>Afetados</strong></p>
<ul>
<li><code translate="no">pymilvus==3.0.6</code> (PyPI), disponível por menos de 40 minutos</li>
<li><code translate="no">pymilvus==3.1.0rc122</code> (TestPyPI)</li>
<li>Instalações a partir do código-fonte do branch <code translate="no">master</code> entre 07:06 e 07:25 UTC de 22 de dezembro</li>
</ul>
<p><strong>Não afetados</strong></p>
<ul>
<li>Todas as demais versões do PyMilvus, incluindo a 2.6.x</li>
<li>O servidor Milvus, incluindo a versão 3.0.6 do servidor</li>
<li>SDKs Java, Go e Node.js</li>
</ul>
<p>Quando importadas, as versões afetadas tentam ler variáveis de ambiente e credenciais locais de serviços de nuvem, Git e ferramentas de IA. Em nossa análise, um erro no código malicioso fez com que ele falhasse antes de enviar dados. <a href="https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910">Testes independentes em sandbox realizados pela Upwind</a> chegaram à mesma conclusão.</p>
<h2 id="Recommended-actions" class="common-anchor-header">Ações recomendadas<button data-href="#Recommended-actions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se você nunca instalou uma versão afetada, nenhuma ação é necessária. Caso contrário, conclua as etapas a seguir.</p>
<p><strong>1. Verifique a versão instalada.</strong> Não importe o PyMilvus para verificar, pois importar uma versão afetada executa o código malicioso.</p>
<pre><code translate="no" class="language-bash">python -m pip show pymilvus
<button class="copy-code-btn"></button></code></pre>
<p>Verifique também arquivos de lock, imagens de contêiner e pipelines de build. Bibliotecas como <code translate="no">langchain-milvus</code> podem instalar o PyMilvus como dependência.</p>
<p><strong>2. Atualize para a versão 3.0.7.</strong></p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<p><strong>3. Remova cópias remanescentes.</strong> Atualize arquivos de lock, reconstrua imagens e ambientes virtuais afetados e limpe caches de pacotes e espelhos internos.</p>
<p><strong>4. Rotacione as credenciais como precaução.</strong> Se uma versão afetada foi importada ou se você não tem certeza, rotacione todas as credenciais que estavam acessíveis nesse ambiente.</p>
<h2 id="Our-response" class="common-anchor-header">Nossa resposta<button data-href="#Our-response" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Recebemos o relato às 07:41 UTC de 22 de dezembro. Até as 08:02 UTC, removemos ambas as versões e rotacionamos as credenciais da conta de CI.</p>
<p>No momento do incidente, a criação de uma release no GitHub acionava a publicação no PyPI sem uma etapa separada de aprovação. Agora, toda release de produção exige a aprovação de um mantenedor designado, e administradores não podem contornar esse requisito. Também restringimos quem pode criar, alterar ou excluir tags de release.</p>
<p>Para uma linha do tempo detalhada, consulte as <a href="https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7">notas da versão PyMilvus 3.0.7</a>.</p>
<h2 id="Verification-of-PyMilvus-307" class="common-anchor-header">Verificação do PyMilvus 3.0.7<button data-href="#Verification-of-PyMilvus-307" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Compilamos o PyMilvus 3.0.7 a partir do branch <code translate="no">3.0</code> não afetado, verificamos ambos os arquivos do pacote em relação ao código-fonte e confirmamos que o código malicioso estava ausente. Para verificar um arquivo baixado, execute <code translate="no">python -m pip hash &lt;arquivo&gt;</code> e compare o valor SHA-256.</p>
<table>
<thead>
<tr><th>Arquivo</th><th>SHA-256</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">pymilvus-3.0.7-py3-none-any.whl</code></td><td><code translate="no">af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea</code></td></tr>
<tr><td><code translate="no">pymilvus-3.0.7.tar.gz</code></td><td><code translate="no">94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e</code></td></tr>
</tbody>
</table>
<h2 id="Technical-details" class="common-anchor-header">Detalhes técnicos<button data-href="#Technical-details" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th>Item</th><th>Detalhes</th></tr>
</thead>
<tbody>
<tr><td>Endereço de rede</td><td><code translate="no">131[.]162[.]125[.]176:8080</code></td></tr>
<tr><td>Arquivo malicioso <code translate="no">pymilvus/__init__.py</code></td><td>SHA-256: <code translate="no">4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef</code></td></tr>
<tr><td>ID OSV</td><td><a href="https://osv.dev/vulnerability/MAL-2026-22228">MAL-2026-22228</a></td></tr>
<tr><td>Downloads da versão 3.0.6</td><td>2.624, de acordo com <a href="https://clickpy.clickhouse.com/dashboard/pymilvus">os dados públicos de download do PyPI</a>. Essa contagem pode incluir builds automatizados, espelhos e downloads repetidos. Ela não representa o número de usuários afetados.</td></tr>
</tbody>
</table>
<p>Os hashes dos pacotes afetados estão listados na <a href="https://github.com/milvus-io/pymilvus/issues/4037">issue #4037 do GitHub</a>. Se seus logs mostrarem uma conexão com o endereço de rede acima, trate as credenciais desse ambiente como comprometidas e entre em contato conosco.</p>
<h2 id="Contact" class="common-anchor-header">Contato<button data-href="#Contact" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Para dúvidas ou para relatar uma suspeita de comprometimento, envie um e-mail para <a href="mailto:security@zilliz.com">security@zilliz.com</a>. Não inclua credenciais ou outros dados confidenciais em e-mails ou em issues públicas do GitHub.</p>
<p>Pedimos sinceras desculpas por este incidente e pelo trabalho adicional que ele gerou para nossos usuários. Agradecemos a Lidor Machluf e à equipe de pesquisa de segurança da Upwind pelo relato e pela análise rápidos.</p>
