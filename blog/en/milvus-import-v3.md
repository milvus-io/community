---
id: milvus-import-v3.md
title: >
 Milvus Import V3: Faster Bulk Imports, Fewer I/O Requests
author: Zheng Guan
date: 2026-12-30
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: Milvus, bulk import, vector database
meta_keywords: Milvus Import V3, Milvus bulk import, partition key, Parquet import, multi-tenancy
meta_title: >
 Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >
 Milvus Import V3 cut import time by 79% in our 64-partition test. See how it works and how to upgrade.
origin: https://milvus.io/blog/milvus-import-v3.md
---

Why does Milvus take longer to import the same Parquet files when you add partitions?

If you use `tenant_id` as a [partition key](https://milvus.io/docs/use-partition-key.md), you may have seen this happen. You check the job, and the imported row count matches the total. Minutes later, the status still says `Importing`. With enough files and partitions, the job can even fail.

We started seeing these problems as imports grew from a few gigabytes to hundreds of gigabytes. By then, many teams were using dozens or even hundreds of partitions in a single [multi-tenant collection](https://milvus.io/docs/multi_tenancy.md). In Import V3, we redesigned the bulk import pipeline to address these issues. Starting with Milvus 3.0.7, Import V3 activates by default once your cluster meets the version requirements. Here’s what’s new:

- **Faster bulk imports.** Import V3 spends less time reading source files and cuts the wait after the last row is written. In our test with two shards and 64 partitions, it reduced import time by 79%, from about 84 minutes to 18 minutes. Even with a single partition, the same import took 23% less time.

- **Fewer small segments and storage requests.** We write data in larger batches, producing fewer small segments and sending fewer requests to object storage. If your storage provider charges per request, this can also lower your bill.

- **Better support for large, multi-partition imports.** In our tests, Import V3 completed jobs that had previously failed at higher partition counts, using the same input files and cluster resources.

You can keep using the same files and API calls. Import V3 is part of open-source Milvus, and its [design doc](https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md) on GitHub covers every stage in detail.

## What Changed from Import V2 to Import V3

We call the bulk import pipeline in Milvus 2.x *Import V2*. It worked well when imports were small and collections had few partitions. As both grew, we had to rethink how we organized and wrote the data.

<div style="overflow-wrap: normal;">

|Area|Import V2|Import V3|What this means for you|
|---|---|---|---|
|Segment planning|Each task writes its own segments|Segments are planned across tasks|Fewer small segments|
|Object storage|Frequent small writes|Larger, batched writes|Fewer storage requests|
|Sorting|Sort and rewrite segments after import|Merge pre-sorted fragments|Less waiting after the last row is written|
|Parquet file reads|Two full reads|A footer check and one full read|One fewer pass over the source data|
|Metadata|Statistics for every file and bucket|Per-file row counts, ID ranges, and fragment assignments|Large imports avoid a metadata size limit|
|DataNode resources|Lower memory usage|Higher memory usage and temporary files on disk|Allow for extra memory and local disk space|

</div>

![Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments](https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg)

### Multiple Tasks Can Now Contribute to One Segment

In V3, we separate the work of reading source files from deciding which rows go into each segment. This makes import time less sensitive to the number of partitions.

**So why did it take longer to import the same files into a collection with more partitions in V2?** In V2, DataCoord grouped source files by size and assigned each group to a separate import task. Each task read its files and wrote its own segments.

The tricky part is that a segment can only contain rows belonging to the same shard and partition. We call that combination a *bucket*. Rows for the same bucket can be spread across hundreds of source files.

Say three import tasks each have data for the same four buckets. Even if one segment per bucket would be enough, V2 writes at least 12 segments.

![Three tasks each write a separate segment for each of four buckets](https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png)

With more partitions, each task has more buckets to write to. Its write buffer gets divided among those buckets, leaving less room for each one. As a result, the task flushes smaller batches more frequently. The same amount of data can end up in far more segments and take far more requests to write.

Larger buffers or fewer tasks wouldn’t fix this. The problem was timing: V2 assigned rows to buckets only while each task was writing, after the source files had already been split among tasks that never saw each other’s rows.

In V3, tasks still read their files in parallel. But instead of writing directly to segments, they produce intermediate files called *fragments*.

During **Reshard**, each DataNode groups rows by bucket as it reads the source files. When a bucket buffer fills up, the DataNode sorts the rows by primary key, encodes them, and uploads the fragment in the background while it keeps reading.

![Rows from three files are grouped by bucket and sorted by primary key](https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif)

If you’ve used MapReduce, you’ll recognize the shuffle and sort here, with the bucket as the grouping key.

After the last upload, each task writes a *manifest* listing every fragment’s bucket, row count, and size. Only then does DataCoord mark the task as complete.

During **Planning**, DataCoord collects the manifests from all tasks, groups the fragments by bucket, and adds up their sizes to determine segment boundaries.

For example, **eight 128 MB fragments from the same bucket can fill a 1 GB segment**, even if three different tasks produced them.

![Three tasks produce 11 fragments for bucket B. Eight go into the first segment and three into the next](https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif)

DataCoord assigns a unique ID to each planned segment. It never splits a fragment or shares it across segments. A fragment larger than the target gets its own segment.

This way, the amount of data in each bucket determines how we size the segments, regardless of how many tasks read the source files.

### No Separate Sort and Rewrite

Those fragments have another advantage. They’re already sorted by primary key, the order Milvus needs for indexing and search.

This brings us back to another question from the beginning. **Why does an import job still show `Importing` when the imported row count matches the total?**

In V2, we wrote unsorted segments. Once the last row was written, we still had to read each segment back, sort it by primary key, and write it to object storage again. We call this step *SortCompaction*.

The sorting itself took only a few seconds in our tests. Most of the time went into moving data. And the more small segments we produced, the more times we had to repeat that process.

In V3, each **Import** task gets a list of sorted fragments and merges them into a single segment using a *k-way merge*.

We compare the next row in each fragment and write the one with the smallest primary key. This lets us produce a sorted segment without loading the entire segment into memory.

By default, we merge up to 128 fragments at a time. For larger groups, we merge in stages and keep the intermediate results on local disk. We read each fragment from object storage only once and delete the temporary files when we’re done.

We also reuse the standard segment writer to assign timestamps, collect primary key statistics, build Bloom filters, split large `TEXT` values into separate objects, and record term frequencies for BM25.

**The separate sort and rewrite is gone.** A job can still show `Importing` while it waits for indexes to finish building.

### One Full Read per Parquet File

Planning segments after Reshard also saves us work at the beginning of an import.

In V2, we read each source file twice. The first pass counted the rows and bytes in each bucket so DataCoord could plan the segments. We kept those statistics, discarded the rows, and read the file again during import.

In V3, we get the actual data distribution from the fragment manifests. All we need during **PreImport** is the total row count for each file.

For Parquet and NumPy files, we can get that from the file footer and header, respectively. JSON and CSV files still require a full scan to count the rows.

**Why do we still need PreImport at all?**

Milvus assigns every row an internal ID. With AutoID enabled, it also generates the primary key. If a task fails and another DataNode retries it, both need to assign the same IDs to the same rows.

Knowing the row count lets us reserve a fixed ID range for each file before Reshard starts. We record those ranges in the write-ahead log (WAL) and job metadata, so every retry uses the same IDs.

### Fewer Failures for Large Imports

Dropping the per-bucket statistics also solved another problem we ran into with large imports.

In V2, DataCoord stored those statistics in etcd, the metadata store for Milvus. The size of the statistics table grew with the number of source files multiplied by the number of buckets. In our test with 128 partitions, the table exceeded the 2 MB limit for a single etcd request, and the import failed.

That meant adding partitions alone could cause an import to fail, even if the dataset stayed exactly the same.

V3 eliminates that table. DataCoord only needs to track each file’s row count and ID range, along with the mapping between segments and fragments. This removes one cause of failure when importing data across hundreds of partitions.

**But what happens if a node fails during a merge?**

Another node can retry the merge using the same segment plan. DataCoord ignores late results from earlier attempts, preventing duplicate submissions. Input errors, such as a file that doesn’t match the collection schema, still fail the whole job. Milvus won’t commit a partial import.

### A Fixed Buffer Budget as Partition Counts Grow

More partitions also mean more buckets to buffer during Reshard. How much memory does that take?

Our default target for a fragment is 128 MB. With two shards and 1,024 partitions, we have 2,048 buckets. If we buffered 128 MB for every bucket at once, **a single task would need 256 GB of memory.**

Instead, we give each Reshard task a fixed memory budget for buffering rows. As long as the data fits and the node has enough free memory, everything stays in memory.

When the task reaches its budget, it spills the largest bucket buffer to local disk. Choosing the largest one frees up the most space while keeping smaller buffers in memory.

![In this example, 24 buckets share a 2 GB memory budget. The largest buffer spills to local disk first](https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif)

Once the task finishes reading its source files, it reads back the spilled rows, sorts them together with the remaining rows, and writes the fragments. Temporary files are deleted after use and cleared on restart.

The DataNode also checks available memory after each batch and can spill sooner if memory runs low.

To control how many tasks run concurrently, DataCoord and the DataNode use the same memory estimate for each task. When resources are tight, new tasks wait.

**Import V3 trades memory for fewer I/O requests.** In our benchmark on DataNodes with 32 GB of memory, V3 peaked at 26–30 GB per node, compared with 11–26 GB for V2. Because each task’s buffer budget is fixed, that peak didn’t grow as we went from 1 to 1,024 partitions. You’ll also need some local disk space for spilled rows.

## Bulk Import Benchmarks Across 10 Configurations

We tested Import V2 and V3 on the same dataset and cluster. Across 10 configurations, we varied only the number of shards and partitions.

|Test setup|Value|
|---|---|
|Dataset size|About 111 GB|
|Row count|About 38 million|
|Source files|1,100 Parquet files, submitted as 11 import jobs|
|Schema|13 fields, including a 512-dimensional `FLOAT16_VECTOR` field with a `FLAT` index|
|DataNodes|10, each with 8 CPU cores and 32 GB of memory|
|Shards|1 or 2|
|Partitions|1 to 1,024, using a partition key|
|Target segment size|1 GB|
|Import time|End to end, from submission to `Completed`, including index building|

### 79% Less Import Time at 64 Partitions

With two shards and 64 partitions, Import V3 cut import time by 79%, from about 84 minutes to about 18 minutes.

<div style="overflow-wrap: normal;">

|Shards × partitions|Import V2|Import V3|Time saved|
|---|---|---|---|
|1 × 1|835 s|643 s|23%|
|2 × 64|5,058 s|1,069 s|79%|
|2 × 128|Failed|1,075 s|—|
|2 × 1,024|Failed|1,036 s|—|

</div>

![Import time across all 10 configurations. The striped bars are estimates for the two V2 imports that failed](https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png)

Across all 10 configurations, Import V3 completed each import in roughly 10–18 minutes, even as the partition count increased from 1 to 1,024. In the eight configurations that V2 completed, V3 cut import time by 14% to 79%. At 128 and 1,024 partitions, V2 failed to complete the import. V3 finished both imports in under 18 minutes.

The 64-partition test also showed how fragmented the data could get. In V2, the 1,100 files were split into more than a dozen import tasks, and each task wrote to all 128 buckets. Given the data distribution and our 1 GB target segment size, each bucket needed only one or two segments, about 200 in total. V3 wrote 256, two per bucket. V2 produced about 2,000, averaging just 64 MB each.

### 98% Fewer Object Storage Requests

Despite the difference in import times, both versions transferred about the same amount of data. Each read about 130 GB and wrote about 215 GB.

The difference was how many requests it took. With two shards and 64 partitions, the total dropped from **about 2.17 million requests to 43,000**, a reduction of about 98%. V2 wrote its data in small batches across 2,000 segments, then read back and rewrote every segment during SortCompaction. V3 wrote fragments of up to 128 MB and read each one only once, during the merge.

<div style="overflow-wrap: normal;">

|Shards × partitions|Request type|Import V2|Import V3|Reduction|
|---|---|---|---|---|
|1 × 1|Read|115,000|18,000|84%|
|1 × 1|Write|77,000|23,000|70%|
|2 × 64|Read|1,300,000|21,000|98%|
|2 × 64|Write|870,000|22,000|97%|

</div>

![S3 read requests (left) and write requests (right). The striped bars show estimates for the two failed V2 imports](https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png)

In our two-shard tests, as we increased the partition count from 4 to 64, V3’s read requests rose from 17,000 to 21,000, while write requests held steady at about 22,000.

At 1,024 partitions, V3 made more read and write requests than at 64: about 104,000 reads and 59,000 writes. A segment can’t span buckets, so 2,048 buckets meant at least 2,048 segments, most of them well under 1 GB. Even so, the two imports finished in about the same time.

## Enable and Verify Import V3

Starting with [Milvus 3.0.7](https://milvus.io/docs/release_notes.md#v307), Import V3 is enabled automatically once your cluster meets the version requirements. You can keep using the same files and API calls.

### Upgrading to Import V3

**Before you upgrade, check the available memory and local disk space on each DataNode.** The default settings should work for most deployments.

- **Memory.** With `reshardResidentBucketCap` set to 16 and `fragmentSizeInMB` set to 128, each Reshard task has a buffer budget of 2 GB (16 × 128 MB). Including write buffers and headroom, we estimate **5–6 GB of memory per task**.

- **Local disk.** In a separate test, we imported 40 GB of data across 128 buckets on nodes with 8 GB and 16 GB of memory. The jobs completed successfully, writing about 40–55 GB of temporary data to disk. Check disk usage with your own workload before sizing the volume.

**For a standard upgrade, leave `dataCoord.import.enableImportV3` set to `auto`.** Once all online DataNodes, StreamingNodes, and DataCoords have been running Milvus 3.0.7 or later for one minute, new file imports use V3. Jobs already in progress continue with their original version.

> **Important.** Activation is one-way. Once Import V3 is active, you can’t switch back to V2 or downgrade to an incompatible version. If you need to stay on V2 for now, set `dataCoord.import.enableImportV3` to `false` before V3 activates.

If bulk imports are part of your production workflow, check version compatibility and run a representative import on a test cluster before upgrading.

The following setting forces V3 on and skips the version check. Use it only after confirming that every DataNode, StreamingNode, and DataCoord supports V3.

```yaml
dataCoord:
  import:
    enableImportV3: true
```

### Run and Verify an Import

**If you already use bulk import**, run your existing script against a test collection. Keep the files, shard count, partition count, and index settings the same so you can compare import times before and after the upgrade.

**If you’re new to bulk import**, create a collection, [prepare your data](https://milvus.io/docs/prepare-source-data.md) to match its schema, and upload the files to object storage. Then [submit an import job](https://milvus.io/docs/import-data.md).

Either way, save the job ID and use it to check two things.

1. **Which version ran?** In the DataCoord logs, look for your job ID alongside `import v3 planning packed segment plans`. In Milvus 3.0.7 and 3.0.8, this [INFO message](https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154) confirms that the job reached V3 planning. The progress API itself doesn’t report the import version.

2. **Did the import succeed?** [Check the import progress](https://milvus.io/docs/import-data.md#Check-import-progress) and wait for `Completed`. Verify the row count and compare the elapsed time with your previous run. If the job returns `Failed`, check the `reason` field.

If your imports have slowed down or started failing as you’ve added more partitions, upgrade a test cluster to Milvus 3.0.7 or later and rerun one of them. We’d love to hear how it worked for you. Share your before-and-after numbers with the [Milvus community](https://milvus.io/community).
