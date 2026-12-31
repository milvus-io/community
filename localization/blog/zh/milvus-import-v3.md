---
id: milvus-import-v3.md
title: Milvus Import V3：更快的批量导入，更少的 I/O 请求
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: Milvus Import V3 在我们的 64 分区测试中将导入时间缩短了 79%。了解其工作原理以及如何升级。
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>为什么当你添加分区时，Milvus 导入相同的 Parquet 文件需要更长时间？</p>
<p>如果你使用 <code translate="no">tenant_id</code> 作为 <a href="https://milvus.io/docs/use-partition-key.md">Partition Key</a>，你可能见过这种情况。你查看任务，导入的行数与总数相符。几分钟后，状态仍显示 <code translate="no">Importing</code>。当文件和分区足够多时，任务甚至可能失败。</p>
<p>随着导入量从几个 GB 增长到数百 GB，我们开始遇到这些问题。那时，许多团队已经在单个 <a href="https://milvus.io/docs/multi_tenancy.md">多租户 Collection</a> 中使用了数十甚至数百个分区。在 Import V3 中，我们重新设计了批量导入管道来解决这些问题。从 Milvus 3.0.7 开始，只要你的集群满足版本要求，Import V3 就会默认启用。以下是新增内容：</p>
<ul>
<li><p><strong>更快的批量导入。</strong>Import V3 在读取源文件上花费的时间更少，并缩短了最后一行写入后的等待时间。在我们的测试中，使用两个分片和 64 个分区时，导入时间减少了 79%，从约 84 分钟缩短到 18 分钟。即使只有一个分区，同样的导入也减少了 23% 的时间。</p></li>
<li><p><strong>更少的小 Segment 和存储请求。</strong>我们以更大的批次写入数据，从而产生更少的小 Segment，并向对象存储发送更少的请求。如果你的存储提供商按请求计费，这还可以降低你的费用。</p></li>
<li><p><strong>更好地支持大型、多分区导入。</strong>在我们的测试中，Import V3 使用相同的输入文件和集群资源，完成了之前在更高分区数量下会失败的任务。</p></li>
</ul>
<p>你可以继续使用相同的文件和 API 调用。Import V3 是开源 Milvus 的一部分，其 GitHub 上的 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">设计文档</a> 详细介绍了每个阶段。</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">从 Import V2 到 Import V3 有哪些改变<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们将 Milvus 2.x 中的批量导入管道称为 <em>Import V2</em>。当导入量很小且 Collection 分区很少时，它运行良好。随着两者不断增长，我们不得不重新思考数据的组织和写入方式。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>区域</th><th>Import V2</th><th>Import V3</th><th>这对你意味着什么</th></tr>
</thead>
<tbody>
<tr><td>Segment 规划</td><td>每个任务写入自己的 Segment</td><td>Segment 跨任务进行规划</td><td>更少的小 Segment</td></tr>
<tr><td>对象存储</td><td>频繁的小写入</td><td>更大、批量化的写入</td><td>更少的存储请求</td></tr>
<tr><td>排序</td><td>导入后对 Segment 进行排序并重写</td><td>合并已预排序的片段</td><td>最后一行写入后等待时间更短</td></tr>
<tr><td>Parquet 文件读取</td><td>两次完整读取</td><td>一次页脚检查和一次完整读取</td><td>对源数据少一次扫描</td></tr>
<tr><td>元数据</td><td>每个文件和 bucket 的统计信息</td><td>每个文件的行数、ID 范围及片段分配</td><td>大型导入可避免元数据大小限制</td></tr>
<tr><td>DataNode 资源</td><td>更低的内存使用</td><td>更高的内存使用以及磁盘上的临时文件</td><td>需要预留额外的内存和本地磁盘空间</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>Import V2 会读取每个 Parquet 文件两次并重写每个 Segment。Import V3 会读取每个文件一次，在 Reshard 期间对行进行分组和排序，并将排序后的片段合并为 Segment。</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">多个任务现在可以共同写入同一个 Segment</h3><p>在 V3 中，我们将读取源文件的工作与决定哪些行进入每个 Segment 的工作分离开来。这使得导入时间对分区数量的敏感度降低。</p>
<p><strong>那么，为什么在 V2 中将相同的文件导入到分区更多的 Collection 需要更长时间呢？</strong>在 V2 中，DataCoord 按大小对源文件进行分组，并将每组分配给单独的导入任务。每个任务读取自己的文件并写入自己的 Segment。</p>
<p>棘手之处在于，一个 Segment 只能包含属于同一分片和分区的行。我们将这种组合称为 <em>bucket</em>。同一 bucket 的行可能分布在数百个源文件中。</p>
<p>假设三个导入任务各自都包含相同的四个 bucket 的数据。即使每个 bucket 只需要一个 Segment，V2 也会写入至少 12 个 Segment。</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="三个任务各自为四个桶分别写入一个 segment" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>三个任务各自为四个桶分别写入一个 segment</span>
  </span>
</p>
<p>随着分区增多，每个任务需要写入的桶也更多。其写入缓冲区会被分配到这些桶中，导致每个桶可用的空间更小。因此，任务会更频繁地刷写较小的批次。相同数量的数据最终可能产生远更多的 segment，并需要远更多的写入请求。</p>
<p>更大的缓冲区或更少的任务并不能解决这个问题。问题出在时机上：V2 仅在每个任务写入时把行分配到桶中，而源文件早已被拆分为多个任务，这些任务从未看到彼此的行。</p>
<p>在 V3 中，任务仍然并行读取文件。但不再直接写入 segment，而是生成称为 <em>片段</em> 的中间文件。</p>
<p>在 <strong>Reshard</strong> 阶段，每个 DataNode 在读取源文件时按桶对行进行分组。当某个桶的缓冲区满时，DataNode 会按主键对行进行排序、编码，并在后台上传片段，同时继续读取。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="来自三个文件的行按桶分组并按主键排序" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>来自三个文件的行按桶分组并按主键排序</span>
  </span>
</p>
<p>如果你使用过 MapReduce，你会认出这里的 shuffle 和 sort（洗牌与排序），桶就是分组键。</p>
<p>最后一次上传后，每个任务都会写入一个 <em>清单</em>，列出每个片段的桶、行数和大小。只有到此时，DataCoord 才会将任务标记为完成。</p>
<p>在 <strong>Planning</strong> 阶段，DataCoord 收集所有任务的清单，按桶对片段进行分组，并将它们的大小相加，以确定 segment 的边界。</p>
<p>例如，<strong>来自同一个桶的八个 128 MB 片段可以填满一个 1 GB 的 segment</strong>，即使它们是由三个不同的任务生成的。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="三个任务为桶 B 生成 11 个片段。其中 8 个进入第一个 segment，另外 3 个进入下一个 segment" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>三个任务为桶 B 生成 11 个片段。其中 8 个进入第一个 segment，另外 3 个进入下一个 segment</span>
  </span>
</p>
<p>DataCoord 为每个规划的 segment 分配唯一 ID。它从不拆分片段，也不会让片段跨 segment 共享。大于目标大小的片段会单独占用一个 segment。</p>
<p>这样，每个桶中的数据量决定了我们如何调整 segment 的大小，而不管有多少任务读取源文件。</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">无需单独的排序和重写</h3><p>这些片段还有另一个优势：它们已经按主键排序，这正是 Milvus 进行索引和搜索所需的顺序。</p>
<p>这让我们回到开头提出的另一个问题。<strong>为什么当导入的行数与总数一致时，导入作业仍显示 <code translate="no">Importing</code>？</strong></p>
<p>在 V2 中，我们写入的是未排序的 segment。当最后一行写入后，我们仍需将每个 segment 读回，按主键排序，然后再次写入对象存储。我们将这一步称为 <em>SortCompaction</em>。</p>
<p>在我们的测试中，排序本身只需几秒钟。大部分时间都花在移动数据上。我们产生的小 segment 越多，重复该过程的次数就越多。</p>
<p>在 V3 中，每个 <strong>Import</strong> 任务都会获得一个已排序的片段列表，并使用 <em>k 路合并</em> 将它们合并为单个 segment。</p>
<p>我们比较每个片段中的下一行，并写入主键最小的那一行。这样我们就能在不将整个 segment 加载到内存的情况下，生成已排序的 segment。</p>
<p>默认情况下，我们每次最多合并 128 个片段。对于更大的分组，我们分阶段合并，并将中间结果保存在本地磁盘上。每个片段只从对象存储读取一次，完成后删除临时文件。</p>
<p>我们还复用标准的 segment writer 来分配时间戳、收集主键统计信息、构建布隆过滤器、将较大的 <code translate="no">TEXT</code> 值拆分为独立对象，以及记录 BM25 的词频。</p>
<p>独立的排序和重写步骤已经不复存在。作业仍可能显示 <code translate="no">Importing</code>，只要它还在等待索引构建完成。</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">每个 Parquet 文件只需完整读取一次</h3><p>在 Reshard 之后规划 segment，还为我们节省了导入开始时的工作。</p>
<p>在 V2 中，我们每个源文件读取两次。第一次遍历统计每个桶中的行数和字节数，以便 DataCoord 规划 segment。我们保留这些统计信息，丢弃行数据，并在导入期间再次读取文件。</p>
<p>在 V3 中，我们从片段清单中获取实际的数据分布。在 <strong>PreImport</strong> 阶段，我们只需要每个文件的总行数。</p>
<p>对于 Parquet 和 NumPy 文件，我们可以分别从文件尾部（footer）和头部（header）获取该信息。JSON 和 CSV 文件仍然需要完整扫描来统计行数。</p>
<p><strong>为什么我们仍然需要 PreImport？</strong></p><p>Milvus 为每一行分配一个内部 ID。启用 AutoID 后，它还会生成主键。如果某个任务失败并由另一个 DataNode 重试，两者都需要为相同的行分配相同的 ID。</p>
<p>了解行数后，我们可以在 Reshard 开始前为每个文件预留固定的 ID 范围。我们将这些范围记录在预写日志（WAL）和任务元数据中，因此每次重试都会使用相同的 ID。</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">减少大型导入的失败<button data-href="#Fewer-Failures-for-Large-Imports" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>移除每个桶的统计信息还解决了我们在大型导入中遇到的另一个问题。</p>
<p>在 V2 中，DataCoord 将这些统计信息存储在 Milvus 的元数据存储 etcd 中。统计表的大小会随着源文件数量乘以桶数量而增长。在我们使用 128 个分区的测试中，该表超过了单个 etcd 请求的 2 MB 限制，导致导入失败。</p>
<p>这意味着即使数据集完全不变，仅增加分区也可能导致导入失败。</p>
<p>V3 移除了该表。DataCoord 只需跟踪每个文件的行数和 ID 范围，以及 segments 与 fragments 之间的映射。这消除了跨数百个分区导入数据时的一个失败原因。</p>
<p><strong>但如果某个节点在合并过程中失败会发生什么？</strong></p>
<p>另一个节点可以使用相同的 segment 计划重试合并。DataCoord 会忽略早期尝试的延迟结果，以防止重复提交。输入错误（例如文件与 Collection Schema 不匹配）仍会导致整个任务失败。Milvus 不会提交部分导入。</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">分区数量增长时的固定缓冲区预算<button data-href="#A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>更多的分区也意味着 Reshard 期间需要缓冲更多的桶。这会占用多少内存？</p>
<p>我们默认的 fragment 目标大小为 128 MB。在 2 个分片和 1,024 个分区的情况下，我们有 2,048 个桶。如果我们同时为每个桶缓冲 128 MB，<strong>单个任务将需要 256 GB 内存。</strong></p>
<p>相反，我们为每个 Reshard 任务分配固定的内存预算来缓冲行。只要数据放得下且节点有足够的空闲内存，所有内容都会保留在内存中。</p>
<p>当任务达到预算时，它会将最大的桶缓冲区溢写到本地磁盘。选择最大的缓冲区可以释放最多的空间，同时将较小的缓冲区保留在内存中。</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="在此示例中，24 个桶共享 2 GB 内存预算。最大的缓冲区首先溢写到本地磁盘" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>在此示例中，24 个桶共享 2 GB 内存预算。最大的缓冲区首先溢写到本地磁盘</span>
  </span>
</p>
<p>任务读取完源文件后，它会读回溢写的行，与剩余行一起排序，并写入 fragments。临时文件在使用后被删除，并在重启时清理。</p>
<p>DataNode 还会在每批处理后检查可用内存，如果内存不足，可以更早地溢写。</p>
<p>为了控制并发运行的任务数量，DataCoord 和 DataNode 对每个任务使用相同的内存估算。当资源紧张时，新任务会等待。</p>
<p><strong>Import V3 用内存换取更少的 I/O 请求。</strong> 在我们对 32 GB 内存 DataNodes 的基准测试中，V3 每节点峰值达到 26–30 GB，而 V2 为 11–26 GB。由于每个任务的缓冲区预算是固定的，从 1 个分区扩展到 1,024 个分区时，该峰值并未增长。你还需要一些本地磁盘空间来存放溢写的行。</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">覆盖 10 种配置的批量导入基准测试<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>我们在相同的数据集和集群上测试了 Import V2 和 V3。在 10 种配置中，我们仅更改了分片和分区的数量。</p>
<table>
<thead>
<tr><th>测试设置</th><th>值</th></tr>
</thead>
<tbody>
<tr><td>数据集大小</td><td>约 111 GB</td></tr>
<tr><td>行数</td><td>约 3,800 万</td></tr>
<tr><td>源文件</td><td>1,100 个 Parquet 文件，以 11 个导入任务提交</td></tr>
<tr><td>Schema</td><td>13 个字段，包括一个 512 维的 <code translate="no">FLOAT16_VECTOR</code> 字段，使用 <code translate="no">FLAT</code> 索引</td></tr>
<tr><td>DataNodes</td><td>10 个，每个具有 8 个 CPU 核心和 32 GB 内存</td></tr>
<tr><td>分片</td><td>1 或 2</td></tr>
<tr><td>分区</td><td>1 到 1,024，使用分区键</td></tr>
<tr><td>目标 segment 大小</td><td>1 GB</td></tr>
<tr><td>导入时间</td><td>端到端，从提交到 <code translate="no">Completed</code>，包括索引构建</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">64 个分区时导入时间减少 79%<button data-href="#79-Less-Import-Time-at-64-Partitions" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>在 2 个分片和 64 个分区的情况下，Import V3 将导入时间减少了 79%，从约 84 分钟减少到约 18 分钟。</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>分片 × 分区</th><th>导入 V2</th><th>导入 V3</th><th>节省的时间</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5,058 s</td><td>1,069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>失败</td><td>1,075 s</td><td>—</td></tr>
<tr><td>2 × 1,024</td><td>失败</td><td>1,036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>所有 10 种配置下的导入时间。条纹柱为两次失败的 V2 导入的估算值</span>
  </span>
</p>
<p>在所有 10 种配置下，即使分区数量从 1 增加到 1,024，导入 V3 都大约在 10–18 分钟内完成了每次导入。在 V2 完成的 8 种配置中，V3 将导入时间缩短了 14% 到 79%。在 128 和 1,024 个分区的情况下，V2 无法完成导入。V3 在 18 分钟内完成了这两次导入。</p>
<p>64 分区测试还展示了数据可能变得多么碎片化。在 V2 中，1,100 个文件被拆分为十多个导入任务，每个任务都会写入所有 128 个桶。考虑到数据分布和我们 1 GB 的目标数据段大小，每个桶只需要一到两个数据段，总共约 200 个。V3 写入了 256 个，每个桶两个。V2 则产生了约 2,000 个，平均每个仅 64 MB。</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">对象存储请求减少 98%</h3><p>尽管导入时间存在差异，两个版本传输的数据量大致相同。每个版本都读取了约 130 GB 数据，并写入了约 215 GB 数据。</p>
<p>区别在于所需请求的数量。在两个分片和 64 个分区的情况下，请求总数从<strong>约 217 万次减少到 43,000 次</strong>，减少了约 98%。V2 以小批量方式将数据写入 2,000 个数据段，然后在 SortCompaction 期间回读并重写每个数据段。V3 写入最大 128 MB 的片段，并在合并期间每个片段仅读取一次。</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>分片 × 分区</th><th>请求类型</th><th>导入 V2</th><th>导入 V3</th><th>减少量</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>读取</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>写入</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>读取</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>写入</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>S3 读取请求（左）和写入请求（右）。条纹柱显示两次失败的 V2 导入的估算值</span>
  </span>
</p>
<p>在我们的两分片测试中，当分区数量从 4 增加到 64 时，V3 的读取请求从 17,000 增加到 21,000，而写入请求保持在约 22,000。</p>
<p>在 1,024 个分区的情况下，V3 发出的读取和写入请求比 64 个分区时更多：约 104,000 次读取和 59,000 次写入。一个数据段不能跨多个桶，因此 2,048 个桶意味着至少有 2,048 个数据段，其中大多数远小于 1 GB。即便如此，这两次导入完成的时间大致相同。</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">启用并验证导入 V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>从 <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a> 开始，一旦您的集群满足版本要求，导入 V3 将自动启用。您可以继续使用相同的文件和 API 调用。</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">升级到导入 V3</h3><p><strong>升级前，请检查每个 DataNode 上的可用内存和本地磁盘空间。</strong> 默认设置应适用于大多数部署。</p>
<ul>
<li><p><strong>内存。</strong> 当 <code translate="no">reshardResidentBucketCap</code> 设置为 16、<code translate="no">fragmentSizeInMB</code> 设置为 128 时，每个 Reshard 任务的缓冲区预算为 2 GB（16 × 128 MB）。包括写入缓冲区和余量，我们估算<strong>每个任务需要 5–6 GB 内存</strong>。</p></li>
<li><p><strong>本地磁盘。</strong> 在另一项测试中，我们在内存为 8 GB 和 16 GB 的节点上跨 128 个桶导入了 40 GB 数据。任务成功完成，向磁盘写入了约 40–55 GB 的临时数据。在确定存储卷大小之前，请使用您自己的工作负载检查磁盘使用情况。</p></li>
</ul><p><strong>对于标准升级，请将 <code translate="no">dataCoord.import.enableImportV3</code> 保持为 <code translate="no">auto</code>。</strong> 当所有在线的 DataNodes、StreamingNodes 和 DataCoords 运行 Milvus 3.0.7 或更高版本满一分钟后，新的文件导入将使用 V3。进行中的作业将继续使用原始版本。</p>
<blockquote>
<p><strong>重要。</strong> 激活是单向的。一旦 Import V3 激活，你就无法切换回 V2 或降级到不兼容的版本。如果你目前需要继续使用 V2，请在 V3 激活之前将 <code translate="no">dataCoord.import.enableImportV3</code> 设置为 <code translate="no">false</code>。</p>
</blockquote>
<p>如果批量导入是生产工作流的一部分，请在升级前检查版本兼容性，并在测试集群上运行一次有代表性的导入。</p>
<p>以下设置会强制开启 V3 并跳过版本检查。只有在确认每个 DataNode、StreamingNode 和 DataCoord 都支持 V3 之后，才可以使用该设置。</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">运行并验证导入</h3><p><strong>如果你已经在使用批量导入</strong>，请针对一个测试 Collection 运行现有脚本。保持文件、分片数量、分区数量和索引设置不变，以便比较升级前后的导入时间。</p>
<p><strong>如果你不熟悉批量导入</strong>，请创建一个 Collection，<a href="https://milvus.io/docs/prepare-source-data.md">准备你的数据</a>以匹配其 Schema，并将文件上传到对象存储。然后<a href="https://milvus.io/docs/import-data.md">提交导入作业</a>。</p>
<p>无论采用哪种方式，都要保存作业 ID，并用它来检查两件事。</p>
<ol>
<li><p><strong>哪个版本运行了？</strong> 在 DataCoord 日志中，查找你的作业 ID 旁边的 <code translate="no">import v3 planning packed segment plans</code>。在 Milvus 3.0.7 和 3.0.8 中，这条 <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">INFO 消息</a> 可确认作业已进入 V3 规划阶段。进度 API 本身不会报告导入版本。</p></li>
<li><p><strong>导入是否成功？</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">检查导入进度</a>并等待 <code translate="no">Completed</code>。验证行数，并将耗时与之前运行进行比较。如果作业返回 <code translate="no">Failed</code>，请检查 <code translate="no">reason</code> 字段。</p></li>
</ol>
<p>如果你的导入随着分区数量的增加而变慢或开始失败，请将测试集群升级到 Milvus 3.0.7 或更高版本，然后重新运行其中一个导入。我们很乐意听到你的使用体验。请将你的前后对比数据分享给 <a href="https://milvus.io/community">Milvus 社区</a>。</p>
