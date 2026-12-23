---
id: gpu-vs-cpu-vector-search-dgx-spark.md
title: >
 Is a GPU Always Faster Than a CPU for Vector Search? A Milvus Benchmark on DGX Spark
author: Jack Li
date: 2026-12-16
cover: assets.zilliz.com/search_cover_e2e386c16f.png
tag: Engineering
recommend: false
publishToMedium: false
tags: Milvus, vector database
meta_keywords: GPU vs CPU vector search, GPU vector search, CAGRA vs HNSW, Milvus GPU index, DGX Spark
meta_title: >
 GPU vs CPU Vector Search: Milvus Benchmark on DGX Spark
desc: >
 We benchmarked 4 Milvus indexes on DGX Spark. CPU HNSW won single-query latency; GPU brute force led exact search and batches. Here's what to test first.
origin: https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md
---

If your [RAG pipeline](https://zilliz.com/learn/Retrieval-Augmented-Generation) already runs embeddings and LLM inference on a GPU, should vector search run there too?

Saying yes feels natural, and many Milvus users try it. Some are then surprised: they switch to a GPU index, keep sending one query at a time, and search gets no faster, sometimes slower. We hear a version of this question often in the [Milvus community](https://milvus.io/community): "We've already paid for the GPU. Will a GPU index also search faster than a CPU index?"

To answer it, we benchmarked four Milvus indexes on an [NVIDIA DGX Spark](https://www.nvidia.com/en-us/products/workstations/dgx-spark/) with 1 million 768-dimensional vectors, sending either one query vector per request or 256 at once. The answer depends on how your queries arrive and which index you use.

Here's what we'd test first for each workload (NQ is the number of query vectors in one request):

- **One query per request, approximate results acceptable: start with [CPU HNSW](https://milvus.io/docs/hnsw.md).** It and [GPU CAGRA](https://milvus.io/docs/gpu-cagra.md) both reached about 99.3% recall, and CPU HNSW averaged 6.6 ms per request vs. 7.9 ms for GPU CAGRA.

- **One query per request, exact results required: start with [GPU brute force](https://milvus.io/docs/gpu-brute-force.md) if you have a GPU.** Both it and [CPU FLAT](https://milvus.io/docs/flat.md) return the exact top K. GPU brute force averaged 57.5 ms per request vs. 102.5 ms for CPU FLAT.

- **Large batches ready to submit together (NQ = 256): start with GPU brute force.** It returned exact results at about 4,495 query vectors per second, the highest throughput of the four indexes. If approximate results are fine, compare GPU CAGRA, which reached about 1,748 per second.

That raises a question. With one query per request, why was the CPU faster with a graph index, while the GPU was faster with a full scan? To explain it, we need to look at which vectors each index compares, and which of those comparisons can run at the same time. We'll start with the principles, then walk through the benchmark behind these three conclusions.

Already moved to a GPU index and saw no speedup? Skip to [**What to Check If a GPU Index Is No Faster Than CPU**](https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md#What-to-Check-If-a-GPU-Index-Is-No-Faster-Than-CPU).

## Why CPU Is Sometimes Faster Than GPU for Vector Search

### How FLAT, IVF, and graph indexes decide the work

[Vector search](https://zilliz.com/learn/vector-similarity-search) finds the K vectors most similar to a query vector, known as the top-K results. The index decides which vectors to compare and how; the CPU or GPU carries out the comparisons.

FLAT is brute-force search. It compares the query vector with every vector in the collection, then keeps the K closest.

![Figure 1: FLAT compares the query vector with every vector, then keeps the K closest](https://assets.zilliz.com/1_163eed2f84.png)

Zoom in on a single comparison, between q and A. A distance is computed dimension by dimension and then summed, so even one comparison splits into work that can run in parallel.

Comparing against the whole collection can mean a lot of computation. An [IVF index](https://milvus.io/docs/ivf-flat.md) cuts it down by grouping similar vectors into clusters ahead of time. A query usually searches only the few nearest clusters, and the comparisons inside them can still run in parallel.

Graph indexes, including HNSW ([Malkov and Yashunin, 2018](https://arxiv.org/abs/1603.09320)) and CAGRA ([Ootomo et al., 2024](https://arxiv.org/abs/2308.15136)), search by following connections step by step. Each round compares a set of candidate vectors that are likely close to the query, then decides where to go next. Comparisons within a round can run at the same time, but which vectors the next round visits depends on this round's results.

So the index determines both which vectors get checked and how much of that work can run at once.

### What CPUs and GPUs are each good at

![Figure 2: How a CPU and a GPU handle the same set of vector comparisons](https://assets.zilliz.com/2_102011a14e.png)

A CPU's general-purpose cores handle work that involves decisions, such as choosing which vectors to visit next in a graph search based on the last round's results. A GPU runs the same kind of operation across many compute units at once, such as computing distances for a batch of vectors.

That's why hardware alone doesn't settle the question. HNSW on a CPU visits only part of the collection, so it can beat a GPU that scans every vector. **The index decides how much work there is; the processor decides how that work gets done.**

### How batching gives the GPU more parallel work

So far we've looked at one query vector at a time. That's the pattern in knowledge-base Q&A: a user asks a question, and the system runs one search. Other workloads already have a batch of vectors in hand, such as generating recommendations for a group of users overnight. Those vectors can go to Milvus together in [one search request](https://milvus.io/docs/single-vector-search.md). NQ is simply the number of vectors you pass in `data`:

```python
from pymilvus import MilvusClient

client = MilvusClient(uri="http://localhost:19530")

# NQ = 1: one query vector per request
client.search(collection_name="docs", data=[query_vector], limit=100)

# NQ = 256: 256 query vectors in one request, each with its own top 100
client.search(collection_name="docs", data=query_vectors[:256], limit=100)
```

![Figure 3: With NQ = 4, comparisons can also run in parallel across queries. NQ is the number of query vectors in one request.](https://assets.zilliz.com/3_f4e4116ac2.png)

In a batched request, each query still finds its own top K, but the second query doesn't have to wait for the first to finish. The request now holds many more distance computations that can run at the same time.

CPUs and GPUs can both use that extra parallelism, but a GPU has many more compute units. When one query can't keep them busy, other queries in the batch can. That suggests a hypothesis: switching from single queries to batches should raise GPU throughput more than CPU throughput.

Batching also spreads each request's startup and scheduling overhead across many queries. The catch: if queries arrive one at a time, waiting for later ones to fill a batch makes the earliest users wait longer.

## How We Ran the Benchmark

### Index pairs and recall targets

|Search type|CPU index|GPU index|Recall target|
|---|---|---|---|
|Exact (full scan)|FLAT|GPU_BRUTE_FORCE|100%|
|Approximate (graph)|HNSW|GPU_CAGRA|Above 99%|

Both exact indexes compare every vector in the collection. Both approximate indexes search a graph, though HNSW and CAGRA use different algorithms, so we required both to exceed 99% recall before comparing speed. Each index ran at two batch sizes, NQ = 1 and NQ = 256, with the same index parameters at both sizes and a concurrency of 4.

### Test environment

|Item|Configuration|
|---|---|
|Hardware|NVIDIA DGX Spark (GB10): 20-core Arm CPU, 128 GB unified memory|
|Software|Milvus 3.0.5-gpu, PyMilvus 2.6.17|
|Data|1M indexed vectors, 1,000 query vectors; Cohere embeddings, 768-dim Float32|
|Distance|[L2 distance](https://milvus.io/docs/metric.md), with all vectors normalized|
|Search|Top K = 100, no filter, IDs only|
|Requests|NQ = 1 or 256, concurrency = 4|
|Resource limits|12-CPU quota, 32 GiB container memory, 16 GiB Milvus GPU memory pool|

The CPU quota caps CPU time at the equivalent of 12 fully loaded cores; the operating system decides which cores do the work. DGX Spark's CPU and GPU share physical memory, and the GPU memory pool limit is set in the [Milvus GPU configuration](https://milvus.io/docs/configure_gpu.md).

### How we measured

- **Runs.** Each configuration warmed up first, then ran three timed rounds. Each round lasted at least 60 seconds and completed at least 30 successful requests, cycling through the same set of query vectors.

- **Recall@100.** Measured separately from the timed runs: for each of the 1,000 query vectors, we counted how many of its exact top 100 results came back, then averaged.

- **Throughput (QPS).** Query vectors processed per second. A completed batch of 256 counts as 256.

- **Latency.** Time from the client calling the search API to receiving and processing the full result, with the client on the same machine. At NQ = 256, this is the time for the whole batch.

All four indexes used the same data, resource limits, and client program.

## Benchmark Results: CPU vs. GPU Throughput and Latency

Figures 4 and 5 show the mean throughput of the three rounds. Error bars mark the lowest and highest round.

### Exact search: GPU brute force is faster at both batch sizes

CPU FLAT and GPU brute force both returned the exact top 100 for all 1,000 query vectors, for 100% recall.

![Figure 4: Query vectors per second, CPU FLAT vs. GPU brute force, at NQ = 1 and NQ = 256](https://assets.zilliz.com/4_7e7a9466f5.png)

GPU brute force was already faster with single queries (69.4 vs. 39.0 QPS), and the gap widened sharply with batches (4,495.1 vs. 66.0 QPS). At NQ = 256, the run logs show CPU FLAT using nearly all of the container's CPU quota, and CPU throttling kicked in during the test.

### Graph search: CPU HNSW wins single queries, GPU CAGRA wins batches

CPU HNSW reached 99.255% recall at both batch sizes, and GPU CAGRA about 99.28%. With recall that close, comparing their throughput is fair.

![Figure 5: Query vectors per second, CPU HNSW vs. GPU CAGRA, at NQ = 1 and NQ = 256](https://assets.zilliz.com/5_8fad28653b.png)

CPU HNSW was faster with single queries (598.4 vs. 499.1 QPS), and GPU CAGRA was faster with batches of 256 (1,748.2 vs. 905.8 QPS). Still, at NQ = 256, GPU brute force processed about 4,495 query vectors per second, well above GPU CAGRA's 1,748.

### Request latency: how long each request takes

Batching raises throughput. But for a user waiting on results, how long does one request take?

**Mean request latency (ms), averaged over three rounds**

|Index|NQ = 1|NQ = 256 (whole batch)|
|---|---|---|
|CPU FLAT|102.5|15,256.6|
|GPU brute force|57.5|227.3|
|CPU HNSW|6.6|1,130.3|
|GPU CAGRA|7.9|584.6|

If an online service has to collect requests into a batch first, users also wait for the batch to fill, on top of these times.

## What the Results Mean

From NQ = 1 to NQ = 256, GPU throughput rose more than CPU throughput in both pairs, as the hypothesis predicted.

Single queries depend on the index. Even with one query vector, a full scan makes a million vector comparisons, enough parallel work for the GPU to pay off. With a graph index, each round hands the GPU only a small set of comparisons before the next step, and CPU HNSW was faster for single queries.

On this DGX Spark, the Milvus container could use CPU time equal to 12 fully loaded cores. Against that budget, GPU brute force delivered about 68.1× the throughput of CPU FLAT at NQ = 256.

Why did brute force beat CAGRA on the same GPU once queries were batched? Brute force repeats the same distance computation over and over. Once a block of dataset vectors is loaded, every query in the batch can use it. CAGRA computes fewer distances, but every step reads neighboring vectors from the graph and then filters the next candidates. In this 1-million-vector test, that overhead outweighed the savings from computing fewer distances. Brute-force work grows with the size of the collection, so don't assume the same result at much larger scales.

A note on scope: these are end-to-end Milvus request times at a concurrency of 4 on a desktop-class GB10. On cloud GPUs (NVIDIA T4 and A10G), [earlier Milvus tests](https://zilliz.com/blog/Milvus-introduces-GPU-index-CAGRA) found CAGRA ahead even at a batch size of 1, so test on your own hardware and traffic.

## How to Choose Between CPU and GPU Indexes in Milvus

### Match the index to your query pattern

For single queries, start with one question: if one of the 10 nearest vectors goes missing from the results, can your application accept that? If not, you need exact search.

1. **Single queries, approximate results acceptable.** Example: knowledge-base Q&A, where each user question triggers one search. Start with CPU HNSW, and check whether it returns enough relevant documents in time at peak traffic. It also leaves the GPU free for embeddings and LLM inference.

2. **Single queries, exact results required.** Example: finding the 10 images closest to a query by vector distance, with none missing. If you have a GPU, start with GPU brute force and use CPU FLAT as the baseline.

3. **Large query batches.** Example: generating recommendation candidates overnight, with all query vectors ready. Start with GPU brute force. In this 1-million-vector test, it returned exact results with the highest throughput of the four indexes. If approximate results are acceptable, compare GPU CAGRA.

|Query pattern|Index to test first|
|---|---|
|Single queries, approximate OK|CPU HNSW|
|Single queries, exact required|GPU brute force (baseline: CPU FLAT)|
|Large batches|GPU brute force (if approximate is OK, also test GPU CAGRA)|

### Size memory and GPU memory

Start with the raw vectors. One million 768-dimensional Float32 vectors at 4 bytes per dimension take about 3.07 GB. Then leave room for index structures, temporary query memory, and Milvus itself; don't size a machine on raw vectors alone. For GPU indexes, the [Milvus docs](https://milvus.io/docs/gpu_index.md) put GPU_CAGRA at about 1.8× the raw data and GPU_BRUTE_FORCE at about the size of the raw data.

On DGX Spark, the CPU and GPU draw from the same physical memory. With a discrete GPU, budget its memory separately.

If the same GPU also runs your [embedding model](https://zilliz.com/glossary/vector-embeddings) or LLM, test the model and search together, since they share compute and memory. If you already own the GPU, it's worth a try, but judge it by whether the whole application responds faster. This benchmark didn't cover models and search running together.

### Validate on your own workload

Once you've shortlisted indexes and confirmed you have enough memory, test with your own data and requests:

- **Recall.** Use your real query vectors, top K, and [filter conditions](https://milvus.io/docs/filtered-search.md), and check that results meet your requirements.

- **Latency and throughput.** For single queries, watch wait times and request success rates at peak. For batch jobs, also watch whole-batch time and query vectors per second. If your service batches requests, count the time spent filling a batch.

- **Cost.** If both CPU and GPU meet your requirements, compare total cost at your expected traffic.

## What to Check If a GPU Index Is No Faster Than CPU

If you moved from HNSW to a GPU index and single-query search got no faster, you're seeing the same pattern as this benchmark. With one query vector per request and only a few requests in flight, a graph search can't give the GPU enough parallel work. The [Milvus GPU index documentation](https://milvus.io/docs/gpu_index.md) says the same: a GPU index won't necessarily cut latency compared with a CPU index, and peak GPU throughput takes heavy request pressure or many query vectors.

Before tuning index parameters, check four things:

1. **Can you send query vectors in batches?** If your queries are ready together, as in an offline job or an evaluation run, pass them in one `search` call. In this test, going from NQ = 1 to NQ = 256 raised GPU CAGRA throughput about 3.5× and GPU brute-force throughput about 65×.

2. **How many requests are in flight at once?** Concurrent requests also give the GPU more work. We held concurrency at 4. If your production traffic runs much higher, benchmark at that load before you decide.

3. **Do you need exact results?** Then the GPU can help even one query at a time. GPU brute force answered single exact queries in 57.5 ms, vs. 102.5 ms for CPU FLAT.

4. **If none of these applies, serve with CPU HNSW and use the GPU elsewhere.** It can run your embedding model or LLM, or build the index: Milvus can [build a GPU_CAGRA index on the GPU and serve searches on the CPU](https://milvus.io/blog/faster-index-builds-and-scalable-queries-with-gpu-cagra-in-milvus.md) through its `adapt_for_cpu` option. We didn't test that mode here.

## Conclusion

We ran basic tests of two Milvus GPU indexes, GPU_BRUTE_FORCE and GPU_CAGRA, against their CPU counterparts on a single DGX Spark. Whether the GPU wins depends on how many query vectors each request carries and on the index: CPU HNSW served single approximate queries fastest, while GPU brute force led exact search and batch throughput at 1 million vectors.

Milvus also offers the [GPU_IVF_FLAT index](https://milvus.io/docs/gpu-ivf-flat.md) and the [GPU_IVF_PQ index](https://milvus.io/docs/gpu-ivf-pq.md), each with its own trade-offs. Data size, NQ, concurrency, and recall targets vary too much to cover every case in one post. Over the past seven years, we've helped many teams run Milvus in production. If you have a specific workload or question, we'd love to hear from you.

## Compare CPU and GPU Indexes on Your Own Data

- [Run the GPU build of Milvus](https://milvus.io/docs/install_standalone-docker-compose-gpu.md). As in this benchmark, it runs both CPU and GPU indexes, so you can test HNSW, FLAT, GPU_CAGRA, and GPU_BRUTE_FORCE on the same setup with your own queries.

- Join the [Milvus Slack community](https://milvus.io/slack) to ask questions and compare benchmark notes with other developers.

- [Book a free Milvus Office Hours session](https://milvus.io/office-hours) to walk through your workload with our engineers.
