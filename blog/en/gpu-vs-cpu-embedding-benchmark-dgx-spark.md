---
id: gpu-vs-cpu-embedding-benchmark-dgx-spark.md
title: >
 How Much Faster Is a GPU Than a CPU for Embedding? A DGX Spark Benchmark
author: Jack Li
date: 2026-12-17
cover: assets.zilliz.com/embedding_cover_9ecd59fa56.png
tag: Engineering
recommend: false
publishToMedium: false
tags: Milvus, vector database
meta_keywords: GPU vs CPU embedding, embedding benchmark, dynamic batching, BF16 embedding, DGX Spark
meta_title: >
 GPU vs CPU for Embedding: Benchmark on DGX Spark
desc: >
 On DGX Spark, GPU BF16 embedded data 18–24× faster than CPU and sustained 24–51× the QPS under a 50 ms P95 budget.
origin: https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md
---

*This is the second post in our series on choosing hardware for a vector search pipeline. [Part 1](https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md) compared CPU and GPU indexes for vector search in Milvus. This post covers the step that comes before search: turning documents, images, and user queries into embeddings.*

If you self-host an open-source embedding model, the hardware question comes up twice. During ingestion, you embed thousands or millions of items, and total runtime is what counts. During online serving, every user query has to be embedded within a latency budget, and the question becomes how many requests one machine can handle. Is a GPU worth it for either job? And if you switch to BF16 to go faster, does retrieval quality suffer?

To find out, we ran a text model, [BGE-base-en-v1.5](https://huggingface.co/BAAI/bge-base-en-v1.5), and an image model, [CLIP ViT-B/32](https://huggingface.co/openai/clip-vit-base-patch32), on an [NVIDIA DGX Spark](https://www.nvidia.com/en-us/products/workstations/dgx-spark/) in three setups: CPU FP32, GPU FP32, and GPU BF16. Here's what we'd do based on the results:

- **Bulk ingestion: embed on a GPU, and tune the batch size.** Embedding the full datasets ran about 7× faster on GPU FP32 and 19–24× faster on GPU BF16 than on CPU FP32. The fastest batch size changed with the model and precision, so bigger isn't automatically better.

- **Online serving with steady traffic: use a GPU with dynamic batching.** At a 50 ms P95 latency budget, GPU BF16 served 51× the CPU's requests per second for text and 24× for images. For text, dynamic batching alone raised GPU BF16 throughput 7.8× over handling requests one at a time.

- **Light traffic: measure your CPU first.** Within a 50 ms P95 budget, the CPU sustained about 48 text requests per second and 26 image requests per second. If your traffic stays in that range, a CPU may already be enough.

- **BF16: validate on your own data, but expect little change.** BF16 vectors differ numerically from FP32, yet SciFact Recall@10 was identical across all three setups, and Imagenette accuracy differed by one image out of 3,925.

Already running embeddings on a GPU and not seeing much gain? Skip to [What to Check If GPU Embedding Is Not Much Faster](https://milvus.io/blog/gpu-vs-cpu-embedding-benchmark-dgx-spark.md#What-to-Check-If-GPU-Embedding-Is-Not-Much-Faster).

## How We Ran the Benchmark

We tested two common embedding workloads on the same DGX Spark:

- **Text embedding with `BGE-base-en-v1.5`.** It produces 768-dimensional vectors, with inputs truncated at 512 tokens. Offline runs embedded the titles and abstracts of 5,183 papers from the [SciFact](https://huggingface.co/datasets/BeIR/scifact) dataset. Online runs used short queries drawn from SciFact's 300 test queries.

- **Image embedding with `CLIP ViT-B/32`.** It produces 512-dimensional vectors. Offline runs embedded the 3,925 JPEG images in the validation split of [Imagenette](https://github.com/fastai/imagenette) (160px v2). Online runs sent one compressed JPEG per request, decoded and resized to the model's 224×224 input during the test.

We compared three setups:

<div style="overflow-wrap: normal;">

|Setup|Runs on|Precision|Role in the comparison|
|---|---|---|---|
|CPU FP32|CPU|32-bit floating point|CPU baseline|
|GPU FP32|GPU|32-bit floating point (TF32 disabled)|CPU vs. GPU at the same precision|
|GPU BF16|GPU|bfloat16|Speed gain from lower precision, and its effect on quality|

</div>

All three setups ran one resident copy of the model and used the same 10 CPU cores on the inference side. We warmed up each model before timing, turned off TF32 for GPU FP32, and had every setup return normalized FP32 vectors.

We tested BF16 separately because 16-bit math runs faster on GPUs that support it, but the lower precision changes the vector values slightly. That makes it worth checking whether retrieval results change too.

The benchmark covers two scenarios:

- **Offline ingestion.** The caller groups items into batches. We measured single-item latency and the time to embed a full dataset.

- **Online serving.** Each request carries one item. We tested the server handling requests one at a time and with server-side dynamic batching.

![Figure 1: Offline ingestion sends batches the caller prepares. Online serving receives single-item requests, which the server can group into batches.](https://assets.zilliz.com/3f959be9_d72c_49d8_ae39_445011787039_0ba1ce7391.png)

A note on scope: all tests ran on one DGX Spark (GB10), whose CPU and GPU share 128 GB of memory. The CPU baseline used 10 of its 20 Arm cores, and both models are base-size. A different CPU, a different GPU, or a larger model will change the ratios, so treat them as a reference point rather than a constant.

## Offline Ingestion: How Much Time a GPU Saves

### Single-item latency already favors the GPU

We took 300 text samples and 300 image samples and ran five rounds per setup, one item at a time: each item started only after the previous one returned. We report the median (P50) and the 95th percentile (P95), which shows tail latency.

**Single-item latency, P50 / P95 (ms)**

<div style="overflow-wrap: normal;">

|Model|CPU FP32|GPU FP32|GPU BF16|
|---|---|---|---|
|BGE-base-en-v1.5 (text)|66.95 / 103.32|10.45 / 13.28|3.47 / 4.75|
|CLIP ViT-B/32 (image)|16.28 / 17.14|6.65 / 7.76|3.07 / 3.64|

</div>

For text, median latency dropped from about 67 ms on CPU FP32 to just over 10 ms on GPU FP32 and about 3.5 ms on GPU BF16. For images, it dropped from 16.28 ms to 6.65 ms and 3.07 ms. Even one item at a time, the GPU is clearly faster.

Real ingestion jobs don't run one item at a time, though. They group items into batches, which is where a GPU's parallelism has more room to pay off.

### Full-dataset runtime

Batch size is the number of items the model processes in one inference call. A batch that's too small leaves compute idle. A batch that's too large runs into limits such as GPU memory, input length, and how fast preprocessing can feed the model. So we tested batch sizes of 1, 8, 32, and 64. Each setup processed the full dataset in the same order, three rounds per batch size. We picked the batch size with the fastest median runtime, then ran three more rounds with it to confirm. Timing includes the final partial batch.

Offline runs used four persistent preprocessing workers and one model instance. Image timing started from compressed JPEGs in memory and covered decoding, preprocessing, inference, data transfer, and normalization, ending when all vectors were readable in CPU memory. Disk I/O, model loading, vector insertion, and index building were not included.

**Time to embed the full dataset**

<div style="overflow-wrap: normal;">

|Model (dataset size)|Setup|Fastest tested batch size|Full-dataset time|Speedup vs. CPU|
|---|---|---|---|---|
|BGE-base-en-v1.5 (5,183 items)|CPU FP32|1|370.76 s|1.00×|
|BGE-base-en-v1.5 (5,183 items)|GPU FP32|8|51.33 s|7.22×|
|BGE-base-en-v1.5 (5,183 items)|GPU BF16|8|15.68 s|23.64×|
|CLIP ViT-B/32 (3,925 images)|CPU FP32|64|36.62 s|1.00×|
|CLIP ViT-B/32 (3,925 images)|GPU FP32|64|5.35 s|6.85×|
|CLIP ViT-B/32 (3,925 images)|GPU BF16|32|1.96 s|18.65×|

</div>

For 5,183 text items, GPU FP32 cut the total time from 370.76 s to 51.33 s (7.22×), and GPU BF16 cut it to 15.68 s (23.64×). For 3,925 images, GPU FP32 cut it from 36.62 s to 5.35 s (6.85×), and GPU BF16 to 1.96 s (18.65×), or roughly 2,000 images per second.

### Why a bigger batch isn't always faster

The best batch size differed by model and setup:

- On `CLIP ViT-B/32` with GPU BF16, going from batch size 8 to 32 cut the total time from 2.57 s to 1.99 s, but going to 64 nudged it up slightly, to 2.02 s.

- On `BGE-base-en-v1.5` with GPU BF16, batch sizes 8 and 64 finished in almost the same time: 15.81 s and 15.82 s.

- On `BGE-base-en-v1.5` with CPU FP32, batch size 1 was the fastest setting we tested.

There's no single best batch size across models, input lengths, hardware, and pipelines. Test a few sizes on your own inputs before you settle on an ingestion configuration.

## Online Serving: How Many Requests Fit in a Latency Budget

Online traffic works differently from ingestion. The caller can't prepare batches; users send requests independently, one item each, and new requests often arrive while earlier ones are still running or waiting in a queue.

High QPS is only useful if requests finish in time. A server can post a big QPS number while requests wait in a long queue, which doesn't help a real-time application. What matters is the highest throughput the server can sustain within a latency budget, so we tracked two metrics together:

- **P95 latency:** 95% of requests finish within this time.

- **QPS:** requests completed successfully per second.

We set two P95 budgets for the embedding service: 50 ms and 100 ms. Timing ran from the moment the client sent a request until it received the full vector, including queuing, preprocessing, inference, and the response. Client and server ran on the same machine, talked over TCP loopback, and each had its own set of 10 CPU cores.

These budgets cover only the embedding service. A full RAG request also needs time for the network, vector search, and LLM generation.

### Finding the load range with fixed concurrency

Before measuring throughput, we found each setup's working range with fixed-concurrency tests. Fixed concurrency keeps a set number of requests in flight: as soon as one finishes, the client sends another. We raised that number step by step, ran each level for 60 seconds, and repeated it three times. On CPU FP32, for example, the 50 ms P95 budget held up to 3 concurrent requests for text and 2 for images. At 100 ms, the highest levels we tested that still met the budget were 8 and 6.

### Sustained throughput under a latency budget

Next, we simulated independent arrivals. The client sent requests at random intervals, regardless of whether earlier requests had returned. Each sending rate ran for five minutes, repeated three times with different random seeds. A rate counted as sustainable only if it met all four conditions:

1. All three rounds stayed within the P95 budget.

2. Failures and timeouts stayed at or below 0.1% in each round.

3. The server kept pace with the client's sending rate.

4. The queue didn't keep growing.

For each setup, we tested both one-at-a-time handling and dynamic batching, then report the higher sustainable QPS, using the median of the three rounds. Each request carries one input, so QPS here equals vectors produced per second.

**Highest sustainable QPS within the P95 budget**

<div style="overflow-wrap: normal;">

|Model|P95 budget|CPU FP32|GPU FP32|GPU BF16|
|---|---|---|---|---|
|BGE-base-en-v1.5 (text)|50 ms|48.08|813.62|2,467.15|
|BGE-base-en-v1.5 (text)|100 ms|75.90|842.60|2,488.39|
|CLIP ViT-B/32 (image)|50 ms|26.29|347.34|626.45|
|CLIP ViT-B/32 (image)|100 ms|50.21|399.41|647.14|

</div>

At the 50 ms budget, GPU FP32 served 16.92× the CPU's QPS for text and 13.21× for images. GPU BF16 served 51.31× for text and 23.83× for images. Doubling the budget to 100 ms raised CPU text throughput from 48 to 76 QPS but barely moved GPU BF16, from 2,467 to 2,488.

The GPU's compute is only part of the story. How the server schedules incoming requests made a large difference too.

### Dynamic batching: how a GPU keeps up with one-at-a-time requests

GPUs work best on batches, but online clients send one item per request. If the server runs each request as soon as it arrives, most of the GPU's parallel capacity sits idle. Dynamic batching is the common fix. The server holds incoming requests in a queue for a very short window, groups whatever has arrived into one batch, runs inference once, and sends each result back to its caller.

For `BGE-base-en-v1.5` on GPU BF16 at the 50 ms budget, handling requests one at a time topped out at 316.62 QPS. With dynamic batching (a 3 ms maximum wait and a maximum batch size of 16), sustained throughput rose to 2,467.15 QPS, 7.8× higher. The worst P95 latency across the three rounds was 36.94 ms, inside the 50 ms budget. Dynamic batching is one of the main reasons the GPU pulled so far ahead online.

It doesn't help in every case. Waiting to fill a batch uses part of the latency budget. If requests arrive too sparsely, the wait can cost more than batching saves.

## Does BF16 Lower Retrieval Quality?

Faster embeddings only help if retrieval quality holds up. So we checked whether vectors from each setup performed differently on a text retrieval task and an image classification task.

### Text retrieval on SciFact

We used SciFact's 300 test queries. Each setup embedded both the queries and the documents at its own precision. All three then ran the same exact inner-product search on the CPU in FP32, so approximate index settings couldn't affect the comparison; only the embeddings differed.

- **Recall@10:** the share of each query's relevant documents that appear in the top 10 results.

- **nDCG@10:** accounts for both whether relevant documents appear and how high they rank.

<div style="overflow-wrap: normal;">

|Metric|CPU FP32|GPU FP32|GPU BF16|
|---|---|---|---|
|SciFact Recall@10|0.8742|0.8742|0.8742|
|SciFact nDCG@10|0.7404|0.7404|0.7424|

</div>

Recall@10 was identical across all three setups. nDCG@10 didn't drop with BF16; it came out slightly higher (0.7424 vs. 0.7404), a difference small enough to treat as no change.

### Image classification on Imagenette

We used the 3,925 Imagenette validation images. The text embeddings for the 10 class names came from CPU FP32 in every case. Each setup embedded the images, and each image was assigned the class with the highest similarity. We scored top-1 accuracy.

<div style="overflow-wrap: normal;">

|Metric|CPU FP32|GPU FP32|GPU BF16|
|---|---|---|---|
|Imagenette top-1 accuracy|98.47%|98.47%|98.50%|
|Correct predictions (3,925 total)|3,865|3,865|3,866|

</div>

Accuracy was essentially the same across the three setups. BF16 classified one more image correctly.

BF16 vectors do differ numerically from FP32 vectors, but on these models, datasets, and tasks, we saw no drop in downstream metrics. That doesn't mean BF16 never costs quality on other models or data. If accuracy matters for your application, compare BF16 with FP32 on your own data and real retrieval tasks.

## How to Choose CPU or GPU for Embedding

|Workload|What to start with|
|---|---|
|Bulk ingestion or backfill|GPU. Test a few batch sizes, and try BF16 after a quality check.|
|Online serving with steady or high traffic|GPU with dynamic batching. Tune the maximum wait and maximum batch size against your arrival rate and latency budget.|
|Online serving with light traffic|Measure CPU capacity under realistic traffic first. It may already meet your latency and QPS targets.|
|Accuracy-sensitive applications|Set an FP32 baseline, then compare BF16 on Recall@K, ranking quality, and real queries, not just raw vector differences.|

## What to Check If GPU Embedding Is Not Much Faster

A common complaint goes like this: someone moves an embedding model to a GPU, serves it one request at a time, and sees GPU utilization stay low while throughput barely improves. Based on these results, check five things:

1. **Are items embedded one at a time?** For ingestion, send batches. For online serving, turn on dynamic batching. In this test, dynamic batching raised GPU BF16 text throughput from 316.62 to 2,467.15 QPS.

2. **Is the batch size tuned?** Too small leaves the GPU idle. Too large runs into memory, input length, or preprocessing limits. Test a few sizes, as we did with 1, 8, 32, and 64.

3. **Can preprocessing keep up?** Tokenizing text and decoding images happen before the model runs, and their speed limits how much a bigger batch helps. Our offline runs used four persistent preprocessing workers.

4. **Are you still on FP32?** GPU BF16 finished the full datasets about 3× faster than GPU FP32 (15.68 s vs. 51.33 s for text, 1.96 s vs. 5.35 s for images). Check quality before you switch.

5. **Is traffic too sparse to batch?** With few requests, dynamic batching has little to group, and the wait eats into your latency budget. At that level, a CPU may serve your traffic just as well.

## Conclusion

On this DGX Spark, a GPU cut embedding time for bulk ingestion and served far more online requests within the same latency budget, as long as work reached it in batches. BF16 added another large speedup without a measurable quality drop on our two tasks. A CPU still has a place: for light online traffic, it may meet your targets without extra hardware.

Embedding is the first half of the pipeline. For the search half, see [Part 1: Is a GPU Always Faster Than a CPU for Vector Search?](https://milvus.io/blog/gpu-vs-cpu-vector-search-dgx-spark.md)

## Benchmark Embedding on Your Own Data

- The [PyMilvus model library](https://milvus.io/docs/embeddings.md) wraps open-source models such as Sentence Transformers and BGE-M3, so you can generate embeddings and insert them into Milvus from one script.

- Join the [Milvus Slack community](https://milvus.io/slack) to compare embedding setups and benchmark notes with other developers.

- [Book a free Milvus Office Hours session](https://milvus.io/office-hours) to walk through your pipeline with our engineers.
