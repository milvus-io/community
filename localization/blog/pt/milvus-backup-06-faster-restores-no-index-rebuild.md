---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: 'Milvus Backup 0.6: Restaurações Mais Rápidas, Sem Reconstrução de Índice'
author: Cal Huang
date: 2026-12-18T00:00:00.000Z
cover: assets.zilliz.com/cover_d8a6aeb3c4.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Backup, Milvus backup and restore, Milvus index restore, vector
  database backup, Milvus 3.0
meta_title: |
  Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >-
  O Milvus Backup 0.6 restaura seus índices juntamente com seus dados, para que
  as coleções estejam prontas para serem carregadas imediatamente. Veja o que há
  de novo, como usá-lo e como atualizar.
origin: 'https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md'
---
<p>Quando você restaura uma coleção do Milvus, recuperar os dados é apenas parte da espera. Os índices precisam ser reconstruídos antes que alguém possa pesquisar, e em uma coleção grande isso pode levar muito tempo.</p>
<p><strong>O Milvus Backup 0.6 salva seus índices junto com seus dados.</strong> No Milvus 3.0.1 e versões posteriores, uma restauração traz ambos de volta, e a coleção fica pronta para carregar. Em nosso teste, as restaurações também foram 1.6× mais rápidas.</p>
<p>O Milvus Backup 0.6 também é mais fácil de configurar, com um arquivo de configuração mais claro e predefinições para tarefas comuns de backup.</p>
<h2 id="Whats-new-in-Milvus-Backup-06" class="common-anchor-header">O que há de novo no Milvus Backup 0.6<button data-href="#Whats-new-in-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Your-indexes-come-back-with-your-data" class="common-anchor-header">Seus índices voltam com seus dados</h3><p>Até agora, o Milvus Backup salvava seus dados e a definição de cada índice. Para restaurar uma coleção, o Milvus precisava importar os dados linha por linha e reconstruir os índices. O Milvus Backup 0.6 adiciona um formato de snapshot que inclui os arquivos de índice, então a restauração só exige copiar os arquivos de volta.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/1_8eaba29224.png" alt="Restaurando um backup binlog versus um snapshot" class="doc-image" id="restoring-a-binlog-backup-vs.-a-snapshot-backup">
    <span>Restaurando um backup binlog versus um snapshot</span>
  </span>
</p>
<p>Restauramos as mesmas três coleções em ambos os formatos. Cada uma tinha 10 milhões de vetores com 768 dimensões.</p>
<table>
<thead>
<tr><th></th><th>Formato binlog</th><th>Novo formato de snapshot</th></tr>
</thead>
<tbody>
<tr><td>Tempo de restauração</td><td>505 segundos</td><td>324 segundos</td></tr>
<tr><td>Dados restaurados</td><td>92 GB</td><td>92 GB</td></tr>
<tr><td>Índices restaurados</td><td>Nenhum. Eles ainda precisavam ser reconstruídos.</td><td>32 GB</td></tr>
</tbody>
</table>
<p><em>Testado com Milvus Backup 0.6.0 e Milvus 3.0.1.</em></p>
<p>No Milvus 3.0, o Milvus Backup usa o formato de snapshot por padrão. Esses backups ocupam mais espaço porque incluem os índices e precisam ser restaurados no mesmo serviço de armazenamento. Se você estiver migrando para um provedor de nuvem diferente, adicione <code translate="no">--format binlog</code> ao criar o backup.</p>
<p>No Milvus 2.5 e 2.6, os backups permanecem no formato binlog, mas as restaurações ainda podem ser mais rápidas. O Milvus Backup 0.6.1 e versões posteriores combina muitas tarefas de importação pequenas em menos tarefas, porém maiores.</p>
<h3 id="Setup-is-simpler" class="common-anchor-header">A configuração é mais simples</h3><p><strong>Um arquivo de configuração mais claro.</strong> As configurações agora são agrupadas pelo que controlam: a conexão com o Milvus, o armazenamento que o Milvus usa e o local onde os backups são salvos. Códigos numéricos viraram palavras, então <code translate="no">tlsMode: 1</code> agora é <code translate="no">tlsMode: server</code>. Se uma configuração não se comportar como você espera, o <code translate="no">config show</code> informa o valor dela e de onde veio.</p>
<p><strong>Predefinições para tarefas comuns.</strong> Diga ao comando <code translate="no">create</code> para que serve o backup, e ele escolhe as opções certas:</p>
<ul>
<li><p><code translate="no">--for clone</code> copia dados para outro cluster.</p></li>
<li><p><code translate="no">--for archive</code> mantém um backup a longo prazo, no formato binlog para a maior compatibilidade.</p></li>
<li><p><code translate="no">--for secondary</code> configura um cluster secundário para replicação.</p></li>
</ul>
<p><strong>Barras de progresso.</strong> A partir do Milvus Backup 0.6.1, <code translate="no">create</code>, <code translate="no">restore</code>, <code translate="no">delete</code> e <code translate="no">migrate</code> mostram o progresso no terminal.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2_c6681e1624.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="How-to-use-Milvus-Backup-06" class="common-anchor-header">Como usar o Milvus Backup 0.6<button data-href="#How-to-use-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Estas etapas fazem backup de uma coleção chamada <code translate="no">demo_vectors</code> e a restauram como uma cópia, para que a original não seja alterada. Para restaurar com índices, recomendamos o Milvus 3.0.8 ou posterior.</p>
<h3 id="Step-1-Install-Milvus-Backup" class="common-anchor-header">Etapa 1: Instalar o Milvus Backup</h3><p>Baixe a versão mais recente na <a href="https://github.com/zilliztech/milvus-backup/releases">página de releases</a>, ou use o Homebrew no macOS:</p>
<pre><code translate="no" class="language-bash">brew install zilliztech/tap/milvus-backup
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Set-up-the-configuration-file" class="common-anchor-header">Etapa 2: Configurar o arquivo de configuração</h3><p>Salve a <a href="https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml">configuração de exemplo</a> como <code translate="no">backup-v2.yaml</code>. Em seguida, preencha o endereço do seu Milvus, o armazenamento que o Milvus usa e onde salvar os backups.</p>
<p>Se você já usa o Milvus Backup, converta seu arquivo existente, conforme descrito na seção de atualização abaixo.</p>
<p>Em seguida, verifique se o Milvus Backup consegue se conectar ao Milvus e ao armazenamento:</p>
<pre><code translate="no" class="language-bash">milvus-backup check --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-3-Back-up-the-collection" class="common-anchor-header">Etapa 3: Fazer backup da coleção</h3><pre><code translate="no" class="language-bash">milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --<span class="hljs-built_in">filter</span> demo_vectors
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-4-Restore-a-copy-and-check-it" class="common-anchor-header">Etapa 4: Restaurar uma cópia e verificar</h3><pre><code translate="no" class="language-bash">milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
<button class="copy-code-btn"></button></code></pre>
<p>Isso cria uma coleção chamada <code translate="no">demo_vectors_recover</code>. No Milvus 2.x, adicione <code translate="no">--rebuild_index</code> para reconstruir os índices como parte da restauração.</p>
<p>Carregue a nova coleção, compare a contagem de linhas com a original e execute algumas pesquisas em ambas. Anote o tempo desde o início da restauração até o primeiro resultado de pesquisa, porque é quanto tempo uma recuperação real levaria.</p>
<h2 id="How-to-upgrade-to-Milvus-Backup-06" class="common-anchor-header">Como atualizar para o Milvus Backup 0.6<button data-href="#How-to-upgrade-to-Milvus-Backup-06" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Atualizar o Milvus Backup não altera seu banco de dados Milvus, e você ainda pode restaurar seus backups anteriores. Instale o Milvus Backup 0.6 em um diretório separado e mantenha a versão antiga até testar a nova.</p>
<p>Estas etapas foram escritas para o Milvus Backup 0.5. Se você usa uma versão anterior, siga as mesmas etapas e certifique-se de que consegue restaurar um dos seus backups existentes antes de mudar.</p>
<h3 id="Step-1-Convert-your-configuration-file" class="common-anchor-header">Etapa 1: Converter seu arquivo de configuração</h3><p>O Milvus Backup 0.6 ainda consegue ler seu arquivo de configuração existente, mas o suporte ao formato antigo será removido em uma versão futura. Você não precisa reescrever cada configuração manualmente. Execute o comando de migração:</p>
<pre><code translate="no" class="language-bash">milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Esse comando gera um novo arquivo de configuração e um relatório de migração. O relatório lista quaisquer alterações que exijam ajustes manuais, como mudanças nas variáveis de ambiente. O novo formato aceita apenas credenciais de variáveis de ambiente, como <code translate="no">MILVUS_USER</code> e <code translate="no">MILVUS_PASSWORD</code>, então mova outras configurações para o arquivo.</p>
<p>Após a migração, execute o seguinte comando para ver a configuração efetiva e de onde vem cada valor:</p>
<pre><code translate="no" class="language-bash">milvus-backup config show --config backup-v2.yaml
<button class="copy-code-btn"></button></code></pre>
<p>Se um valor diferir do que você espera, primeiro verifique se uma configuração de prioridade mais alta o substitui. As configurações têm precedência na seguinte ordem, da maior para a menor:</p>
<pre><code translate="no" class="language-plaintext">HTTP request &gt; --<span class="hljs-keyword">set</span> &gt; environment variables &gt; configuration <span class="hljs-keyword">file</span> &gt; <span class="hljs-literal">default</span> values
<button class="copy-code-btn"></button></code></pre>
<h3 id="Step-2-Update-your-scripts" class="common-anchor-header">Etapa 2: Atualizar seus scripts</h3><p>O Milvus Backup 0.6 não aceita mais estes sinalizadores antigos:</p>
<table>
<thead>
<tr><th>Comando</th><th>Sinalizadores removidos</th><th>Use em vez disso</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">create</code></td><td><code translate="no">--colls</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--force</code></td><td><code translate="no">--strategy=skip_flush</code></td></tr>
<tr><td><code translate="no">create</code></td><td><code translate="no">--meta_only</code></td><td><code translate="no">--strategy=meta_only</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--collections</code>, <code translate="no">--databases</code>, <code translate="no">--database_collections</code></td><td><code translate="no">--filter</code></td></tr>
<tr><td><code translate="no">restore</code></td><td><code translate="no">--restore_index</code></td><td><code translate="no">--rebuild_index</code></td></tr>
</tbody>
</table>
<p>Três mudanças não causam erro, então verifique-as você mesmo:</p>
<ul>
<li><p>No <code translate="no">restore</code>, o <code translate="no">--filter</code> recebe o nome da nova coleção, como <code translate="no">demo_vectors_recover</code>, não o original.</p></li>
<li><p>No Milvus 3.0, os novos backups usam o formato de snapshot. Para manter o formato binlog, adicione <code translate="no">--format binlog</code>.</p></li>
<li><p>Coleções externas são ignoradas durante o backup.</p></li>
</ul>
<h3 id="Step-3-Test-one-collection-before-you-switch" class="common-anchor-header">Etapa 3: Teste uma coleção antes de mudar</h3><p>Faça backup e restaure uma única coleção com a nova versão, seguindo as etapas da seção anterior. Assim que a cópia restaurada parecer correta, mova seus jobs agendados para o Milvus Backup 0.6. Seus backups anteriores não são convertidos para o formato de snapshot, então crie um novo backup para restaurações mais rápidas.</p>
<p>O <a href="https://milvus.io/docs/milvus_backup_upgrade.md">guia de atualização</a> cobre mais detalhes, e as <a href="https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0">notas de versão</a> listam todas as mudanças. Já estamos trabalhando para tornar as restaurações de snapshot ainda mais rápidas. Se houver algo que você gostaria de ver a seguir, <a href="https://github.com/zilliztech/milvus-backup/issues">conte para nós no GitHub</a>.</p>
