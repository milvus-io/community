---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: >
 How I Deployed Milvus 3.0 on GKE with Milvus Operator and GCS
author: mangohero
date: 2026-12-30
cover: raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-cover.jpeg
tag: Tutorials
recommend: false
publishToMedium: false
tags: Milvus, Kubernetes, GKE
meta_keywords: deploy Milvus on GKE, Milvus Operator, GCS instead of MinIO, GKE Workload Identity, Woodpecker WAL
meta_title: >
 How I Deployed Milvus 3.0 on GKE with Milvus Operator and GCS
desc: >
 I used GCS and embedded Woodpecker to deploy Milvus on GKE without running MinIO, Kafka, or Pulsar.
origin: https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f
---

*Originally published in Japanese by [@mangohero on Qiita](https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f) as part of the [Milvus Advent Calendar 2026](https://qiita.com/advent-calendar/2026/milvus).*

When I needed to set up vector search, I decided to try hosting Milvus myself on Google Kubernetes Engine (GKE).

With Docker Compose, I could get Milvus running locally in no time. But as soon as I started thinking about deploying a cluster on Kubernetes, I had a few questions.

- Would I have to run MinIO myself?

- Would I need Kafka or Pulsar, too?

- Could I just use Google Cloud Storage (GCS)?

I really didn’t want to keep track of JSON keys for service accounts, either. And honestly, running a database on Kubernetes sounded like a lot of work.

Most of the applications I work with are stateless. I wanted to keep the list of things I’d have to manage as short as possible.

I used **Milvus Operator** to manage the cluster and **Workload Identity** to give it access to **GCS**. Using GCS for storage and **Woodpecker** for the write-ahead log meant I didn’t have to run MinIO, Kafka, or Pulsar. I’ll walk you through how I put them together on GKE, what tripped me up, and how I checked the connection from my computer with both the REST API and the Python SDK.

## What I Built

Here’s what my cluster looked like.

![The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode.](https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png)

|Component|My setup|
|---|---|
|Kubernetes|GKE Standard|
|Milvus|v3.0.6|
|Deployment management|Milvus Operator v1.3.15|
|Proxy|1|
|MixCoord|1|
|DataNode|1|
|StreamingNode|2|
|QueryNode|2|
|Object storage|Google Cloud Storage|
|Write-ahead log (WAL)|Woodpecker in embedded mode|
|Metadata|3 etcd members|
|GCS authentication|Workload Identity|
|Service type|ClusterIP|

I’ve pinned Milvus and Milvus Operator to the versions I tested. If you’re wondering why I ran two StreamingNodes as well as two QueryNodes, I’ll get to that in [**Step 4**](#Why-I-Also-Ran-Two-StreamingNode-Pods).

## Why I Chose This Setup

### Managing the Deployment with Milvus Operator

A Milvus cluster has quite a few moving parts. Does the thought of managing all those Deployments, Services, and StatefulSets yourself make your head spin a little? Mine did.

That’s where [Milvus Operator](https://github.com/zilliztech/milvus-operator) comes in. Once you install it, you can define a Kubernetes custom resource (CR) like this one.

```yaml
apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
```

The Operator reads the CR, then creates and manages the Kubernetes resources Milvus needs. If you already work with Kubernetes, this should feel pretty familiar.

### Using GCS Instead of MinIO

Since I was already on Google Cloud, I wanted to use GCS for object storage. Milvus supports external object storage, so I could point it straight at a GCS bucket. That saved me from setting up MinIO inside the cluster and keeping track of how much disk space it had left.

### Skipping Kafka and Pulsar with Woodpecker

This was my favorite part of the whole setup.

Milvus uses a write-ahead log (WAL) to keep data durable and recover from failures. Distributed deployments have traditionally used Kafka or Pulsar for the WAL.

I went with [Woodpecker](https://milvus.io/docs/woodpecker.md), a cloud-native WAL system. In embedded mode, Woodpecker runs inside the StreamingNode and writes the log to object storage. That meant I could use GCS for the WAL, too.

Here’s what that left me with.

|Component|Did I have to run it in the cluster?|
|---|---|
|Milvus|Yes|
|etcd|Yes|
|MinIO|No|
|Kafka|No|
|Pulsar|No|
|A separate Woodpecker server|No|

Now that was a list I could live with.

## Step 0. Check Your GKE Cluster

I started with an existing GKE Standard cluster. Here’s what you’ll need to follow along.

- A Google Cloud project for testing with the IAM Service Account Credentials API enabled

- A GKE Standard cluster with Workload Identity Federation for GKE enabled

- The `premium-rwo` StorageClass

- The `gcloud` CLI, [the GKE authentication plugin](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en) (`gke-gcloud-auth-plugin`), and `kubectl`

- Permission to configure Identity and Access Management (IAM) and install custom resource definitions (CRDs)

Here are the node pools I used. The node counts are totals for each pool across all zones.

<div style="overflow-wrap: normal;">

|Node pool|Machine type|Nodes|Components|
|---|---|---|---|
|`default-pool`|`e2-standard-2`|3|etcd, Proxy, MixCoord, DataNode, StreamingNode|
|`milvus-query`|`e2-standard-4`|2|QueryNode|

</div>

QueryNodes handle search requests. I gave them their own node pool so I could scale them independently as search traffic grew. Both StreamingNode pods went into `default-pool`. I used pod anti-affinity to keep them on separate Kubernetes nodes.

If you just want to try this out, a single node pool with enough CPU and memory will do. Adjust the `nodeSelector` settings in the YAML in [Step 4](#Step-4-Configure-the-Milvus-Cluster) to match your environment. You’ll still need **at least three eligible Kubernetes nodes** if you want to put each of the three etcd pods on a separate node, as I did.

> **A note on cost.** This is a test setup. GKE nodes, Persistent Disk, and GCS all incur charges. I recommend using a dedicated test project.

### Set the Environment Variables

Update these values for your environment.

```bash
export PROJECT_ID="your-project-id"
export CLUSTER_NAME="your-gke-cluster"
export LOCATION="asia-northeast1"
export REGION="asia-northeast1"
export BUCKET_NAME="your-unique-milvus-bucket"

export NAMESPACE="milvus-demo"
export KSA_NAME="milvus-runtime"
export GSA_NAME="milvus-runtime"
export GSA_EMAIL="${GSA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
```

If you’re using a zonal cluster, set `LOCATION` to the zone name.

Connect to GKE and check the current context, node pools, zones, and StorageClass.

```bash
gcloud container clusters get-credentials "$CLUSTER_NAME" \
  --location="$LOCATION" \
  --project="$PROJECT_ID"
```

```bash
kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
```

If you work with several Kubernetes clusters, take a second to check which one you’re connected to. Finding out you picked the wrong one *after* deploying a database is no fun.

## Step 1. Install Milvus Operator

I used `kubectl apply` with the manifest from the Milvus Operator project. You won’t need to install the Helm CLI locally. The release tag in the URL pins the Operator to the version I tested.

```bash
export OPERATOR_VERSION="v1.3.15"

kubectl apply -f \
  "https://raw.githubusercontent.com/zilliztech/milvus-operator/${OPERATOR_VERSION}/deploy/manifests/deployment.yaml"
```

Wait for the Operator to start, then check that Kubernetes has registered the Milvus resources.

```bash
kubectl -n milvus-operator rollout status deployment/milvus-operator --timeout=5m
kubectl api-resources --api-group=milvus.io
```

You should see something like this.

```plaintext
NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   true         MilvusCluster
milvuses         mi           milvus.io/v1beta1    true         Milvus
milvusupgrades                milvus.io/v1beta1    true         MilvusUpgrade
```

I used the `Milvus` resource under `milvus.io/v1beta1`. You can find the full installation instructions in the [Milvus Operator deployment guide](https://milvus.io/docs/install_cluster-milvusoperator.md).

## Step 2. Create a GCS Bucket for Milvus

Create a dedicated bucket for Milvus in the same region as your GKE cluster.

```bash
gcloud storage buckets create "gs://${BUCKET_NAME}" \
  --project="$PROJECT_ID" \
  --location="$REGION" \
  --uniform-bucket-level-access \
  --public-access-prevention
```

I used the following path for Milvus data.

```plaintext
gs://your-unique-milvus-bucket/milvus-data/
```

## Step 3. Give Milvus Access to GCS with Workload Identity

Now the Milvus pods need a way to authenticate to GCS. I could have generated a JSON key for a service account and stored it in a Kubernetes Secret. I wanted to avoid managing a long-lived key, so I used Workload Identity.

![The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket.](https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png)

### Check That Workload Identity Is Enabled

Start with the cluster.

```bash
gcloud container clusters describe "$CLUSTER_NAME" \
  --location="$LOCATION" \
  --project="$PROJECT_ID" \
  --format="value(workloadIdentityConfig.workloadPool)"
```

If Workload Identity is enabled, you should see a workload pool name like this one.

```plaintext
your-project-id.svc.id.goog
```

Now check the nodes.

```bash
kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
```

Look for `true` on the nodes where you plan to run Milvus.

### Create a Google Service Account

```bash
gcloud iam service-accounts create "$GSA_NAME" \
  --project="$PROJECT_ID" \
  --display-name="Milvus Runtime"
```

### Grant Access to the Bucket

First, let the Google service account (GSA) read bucket metadata and list objects.

```bash
gcloud storage buckets add-iam-policy-binding "gs://${BUCKET_NAME}" \
  --project="$PROJECT_ID" \
  --member="serviceAccount:${GSA_EMAIL}" \
  --role="roles/storage.legacyBucketReader" \
  --condition=None
```

Next, give it read and write access to objects under `milvus-data/`.

```bash
CONDITION="title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/${BUCKET_NAME}/objects/milvus-data/')"

gcloud storage buckets add-iam-policy-binding "gs://${BUCKET_NAME}" \
  --project="$PROJECT_ID" \
  --member="serviceAccount:${GSA_EMAIL}" \
  --role="roles/storage.objectUser" \
  --condition="$CONDITION"
```

There’s a detail worth watching here. GCS grants `storage.objects.list` at the bucket level. Even with the prefix condition above, the account can see object names and the metadata returned when listing objects **across the entire bucket**. That’s why I used a dedicated bucket for Milvus.

See [IAM conditions in Cloud Storage](https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions) for details.

### Create a Kubernetes Service Account

Create the namespace and the Kubernetes service account (KSA) that the Milvus pods will use.

```bash
kubectl create namespace "$NAMESPACE"

kubectl create serviceaccount "$KSA_NAME" \
  --namespace="$NAMESPACE"
```

### Link the Two Service Accounts

Allow the KSA to act as the GSA.

```bash
gcloud iam service-accounts add-iam-policy-binding "$GSA_EMAIL" \
  --project="$PROJECT_ID" \
  --role="roles/iam.workloadIdentityUser" \
  --member="serviceAccount:${PROJECT_ID}.svc.id.goog[${NAMESPACE}/${KSA_NAME}]" \
  --condition=None
```

Then add the annotation to the KSA.

```bash
kubectl annotate serviceaccount "$KSA_NAME" \
  --namespace="$NAMESPACE" \
  "iam.gke.io/gcp-service-account=${GSA_EMAIL}"
```

That took care of authentication. I didn’t have to create a JSON key, an access key, or a secret key.

If you still can’t access GCS, see [**“Where I Got Stuck”**](#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS) below. Google also documents the setup in [Workload Identity Federation for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en).

## Step 4. Configure the Milvus Cluster

Finally, it’s time to configure Milvus!

Save the following as `milvus.yaml`. If you changed `NAMESPACE` or `KSA_NAME` in [Step 0](#Set-the-Environment-Variables), update `metadata.namespace` or `spec.components.serviceAccountName` here to match. If your node pools have different names, update all three `nodeSelector` entries, including the one for etcd. The `sed` command in [Step 5](#Step-5-Deploy-the-Cluster-and-Check-Its-Health) only replaces the bucket name.

```yaml
apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: demo
  namespace: milvus-demo

spec:
  mode: cluster

  components:
    image: milvusdb/milvus:v3.0.6
    serviceAccountName: milvus-runtime

    nodeSelector:
      cloud.google.com/gke-nodepool: default-pool
      iam.gke.io/gke-metadata-server-enabled: "true"

    proxy:
      replicas: 1
      serviceType: ClusterIP
      resources:
        requests:
          cpu: 250m
          memory: 512Mi

    mixCoord:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 1Gi

    dataNode:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    streamingNode:
      replicas: 2

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: streamingnode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    queryNode:
      replicas: 2

      nodeSelector:
        cloud.google.com/gke-nodepool: milvus-query
        iam.gke.io/gke-metadata-server-enabled: "true"

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: querynode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: "2"
          memory: 6Gi
        limits:
          memory: 10Gi

  dependencies:
    msgStreamType: woodpecker

    woodpecker:
      external: false

    storage:
      external: true
      type: S3
      endpoint: storage.googleapis.com:443

    etcd:
      inCluster:
        chartVersion: etcd-v8
        deletionPolicy: Retain
        pvcDeletion: false

        values:
          replicaCount: 3

          nodeSelector:
            cloud.google.com/gke-nodepool: default-pool

          podAntiAffinityPreset: hard

          pdb:
            create: true
            minAvailable: 2

          persistence:
            enabled: true
            storageClass: premium-rwo
            size: 10Gi

          resources:
            requests:
              cpu: 250m
              memory: 512Mi

  config:
    minio:
      bucketName: "YOUR_BUCKET_NAME"
      rootPath: milvus-data
      cloudProvider: gcp
      useIAM: true
      useSSL: true

    woodpecker:
      storage:
        type: minio
```

That’s quite a bit of YAML! Let’s take a closer look at five parts of it.

### Why Does the Config Say MinIO If I’m Using GCS?

```yaml
config:
  minio:
    cloudProvider: gcp
    useIAM: true
    useSSL: true
```

The first time I saw this, I thought, “Wait, do I need MinIO after all?”

Milvus uses the `minio` section to configure its connection to object storage. A little further up in the file, I told the Operator to use external storage.

```yaml
storage:
  external: true
  type: S3
  endpoint: storage.googleapis.com:443
```

With `external: true`, the Operator doesn’t deploy MinIO in the cluster. The endpoint here is the S3-compatible interface for GCS.

### How Woodpecker Shares the Same Bucket

```yaml
dependencies:
  msgStreamType: woodpecker

  woodpecker:
    external: false
```

```yaml
config:
  woodpecker:
    storage:
      type: minio
```

There’s `minio` again! This tells embedded Woodpecker to use the same object storage as Milvus. In my case, the WAL goes into GCS, too.

### Why I Put the Three etcd Pods on Separate Nodes

etcd holds the cluster’s metadata, so I wanted to make sure all three members ran on different Kubernetes nodes. I used hard pod anti-affinity for that.

```yaml
replicaCount: 3
podAntiAffinityPreset: hard
```

I also gave each member its own persistent disk using the `premium-rwo` StorageClass.

```yaml
persistence:
  enabled: true
  storageClass: premium-rwo
  size: 10Gi
```

### Why QueryNode Gets Its Own Node Pool

```yaml
queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
```

With the QueryNodes in their own pool, I can give them more resources as search traffic grows without having to scale up the other components.

### Why I Also Ran Two StreamingNode Pods

```yaml
streamingNode:
  replicas: 2
```

This is the part I missed at first. I’d planned for two QueryNodes to handle searches. One StreamingNode ought to be enough, right?

It turns out that in my Milvus v3.0.6 setup, StreamingNodes take part in searches, too. I dug into the [QueryCoord code](https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170) and found that it also checks how many StreamingNodes are available when it assigns replicas.

**To load a collection with two replicas in this setup, I’d need at least two QueryNodes and two StreamingNodes.** The `replicas` fields in my YAML set the number of pods for each component. You set the replica count for the collection separately.

Each StreamingNode pod requests `500m` of CPU and `2Gi` of memory. That comes to one CPU core and `4Gi` of memory in total. Because of the anti-affinity rule, I needed two different nodes in `default-pool`, each with enough room for one pod.

For more on how searches work, see [Data Processing in Milvus](https://milvus.io/docs/data_processing.md).

## Step 5. Deploy the Cluster and Check Its Health

First, check the YAML with a server-side dry run.

```bash
sed "s/YOUR_BUCKET_NAME/${BUCKET_NAME}/g" milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
```

For a new Milvus resource, a successful dry run looks like this. It tells you the API server accepted the manifest. The pods haven’t been scheduled yet.

```plaintext
milvus.milvus.io/demo created (server dry run)
```

I used `kubectl create` for the first deployment. If a Milvus resource with the same name already exists, the command stops with an error and leaves it alone. I included `--save-config` so I could use `kubectl apply` for future changes.

```bash
sed "s/YOUR_BUCKET_NAME/${BUCKET_NAME}/g" milvus.yaml |
  kubectl create --save-config --validate=strict -f -
```

Now the Operator takes over. Let’s watch the pods come up.

```bash
kubectl -n "$NAMESPACE" get pods -w
```

After a little while, here’s what I saw.

```plaintext
NAME                                  READY   STATUS    RESTARTS
demo-etcd-0                           1/1     Running   0
demo-etcd-1                           1/1     Running   0
demo-etcd-2                           1/1     Running   0
demo-milvus-datanode-xxxxx            1/1     Running   0
demo-milvus-mixcoord-xxxxx            1/1     Running   0
demo-milvus-proxy-xxxxx               1/1     Running   0
demo-milvus-querynode-0-xxxxx         1/1     Running   0
demo-milvus-querynode-0-yyyyy         1/1     Running   0
demo-milvus-streamingnode-xxxxx       1/1     Running   0
demo-milvus-streamingnode-yyyyy       1/1     Running   0
```

Counting Milvus and etcd together, I had ten pods, all `Running`. Once all ten pods show `1/1` in the `READY` column, press `Ctrl+C` to stop watching.

|Component|Pods|
|---|---|
|Proxy|1|
|MixCoord|1|
|DataNode|1|
|StreamingNode|2|
|QueryNode|2|
|etcd|3|
|**Total**|**10**|

And look at that. No MinIO, Kafka, or Pulsar anywhere in the list!

Next, check the status of Milvus itself.

```bash
kubectl -n "$NAMESPACE" get milvuses.milvus.io
```

When `STATUS` reads `Healthy`, the cluster has passed the Operator’s health check.

Now check the persistent volume claims (PVCs).

```bash
kubectl -n "$NAMESPACE" get pvc
```

```plaintext
NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
```

In my cluster, the three etcd pods were the only ones using persistent volumes.

## Step 6. Check Pod Placement and Service Exposure

Did the pods land on the nodes I had in mind?

```bash
kubectl -n "$NAMESPACE" get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
```

I compared the `NODE` column in the pod list with the list of nodes and checked three things.

- The three etcd pods ran on three different nodes in `default-pool`.

- The two StreamingNode pods ran on two different nodes in `default-pool`.

- The two QueryNode pods ran on two different nodes in `milvus-query`.

I didn’t need to expose Milvus outside the cluster, so I’d set the Service type to `ClusterIP`.

```bash
kubectl -n "$NAMESPACE" get svc
```

```plaintext
NAME                 TYPE        EXTERNAL-IP   PORT(S)
demo-etcd            ClusterIP   <none>        2379/TCP,2380/TCP
demo-etcd-headless   ClusterIP   <none>        2379/TCP,2380/TCP
demo-milvus          ClusterIP   <none>        19530/TCP,9091/TCP
```

The Service to use here is `demo-milvus`. Its `TYPE` is `ClusterIP`, and `EXTERNAL-IP` shows `<none>`. Kubernetes hasn’t assigned it an external IP address.

At this point, Milvus was `Healthy`, and I’d checked the pod placement, the etcd PVCs, and how the Service was exposed.

## Step 7. Connect to Milvus from Your Computer

Time to see if I could actually connect from my computer.

### Set Up Port Forwarding

With `kubectl port-forward`, I could leave the Service as `ClusterIP` and still connect to Milvus locally.

```bash
kubectl -n "$NAMESPACE" port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
```

Leave that terminal open and run the next commands in a second terminal. I hadn’t enabled Milvus authentication in this test environment. I used the REST API and the Python SDK to ask Milvus for the list of collections.

### Test the Connection with the REST API

```bash
curl -sS --max-time 10 \
  -X POST \
  http://127.0.0.1:19530/v2/vectordb/collections/list \
  -H 'Content-Type: application/json' \
  -d '{"dbName":"default"}'
```

```json
{
  "code": 0,
  "data": []
}
```

A `code` of `0` means the request succeeded. I’d just deployed Milvus, so the database was empty. That’s why `data` came back as an empty array.

### Test the Connection with PyMilvus

Let’s get the same list with the Python SDK.

> As a precaution, I’d check for known vulnerabilities and pin a specific stable release with at least two weeks of trouble-free use.

**Editor’s note.** The [PyMilvus security advisory](https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md) concerns the Python SDK. The Milvus v3.0.6 server used here was unaffected. To avoid PyMilvus 3.0.6, the install command in this English edition pins PyMilvus 3.0.7 as recommended in the advisory.

```bash
python -m pip install --no-cache-dir --index-url https://pypi.org/simple "pymilvus==3.0.7"
```

<div style="line-break: anywhere;">

```python
from pymilvus import MilvusClient

client = MilvusClient(uri="http://127.0.0.1:19530", db_name="default")
try:
    print(client.list_collections(timeout=10))
finally:
    client.close()
```

</div>

I got `[]`, just as I had with the REST API. My computer could talk to Milvus on GKE!

When you’re done, go back to the first terminal and press `Ctrl+C` to stop port forwarding.

## Where I Got Stuck

### I Enabled Workload Identity but Still Couldn’t Access GCS

Enabling Workload Identity on the GKE cluster was only the first step. Here’s everything I had to check.

- The workload pool on the GKE cluster

- The GKE metadata server on each node pool

- The annotation on the Kubernetes service account

- The IAM binding on the Google service account

- The IAM policy on the GCS bucket

It’s especially easy to overlook a node pool you added later.

```bash
kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
```

Before deploying Milvus, I ran a Kubernetes Job with the same service account the Milvus pods would use. I had it try these five operations.

<div style="overflow-wrap: normal;">

|Operation|Permission to check|
|---|---|
|Get bucket metadata|`storage.buckets.get`|
|Create an object|`storage.objects.create`|
|List objects|`storage.objects.list`|
|Read an object|`storage.objects.get`|
|Delete an object|`storage.objects.delete`|

</div>

Testing these first made it much easier to tell whether I needed to look at my Milvus configuration or my IAM settings.

### My Test Container Couldn’t Find Python

I used a Google Cloud CLI container image to test access to GCS and ran straight into this error.

```plaintext
exec: "python3": executable file not found in $PATH
```

I figured that if the Google Cloud CLI worked, surely I could run `python3`. The image did come with Python. Its directory just wasn’t in `PATH`.

I finally got Python running, only to be greeted by this.

```plaintext
SSL: CERTIFICATE_VERIFY_FAILED
```

I fixed it by setting `SSL_CERT_FILE` to the path of the CA certificate bundle inside the container.

So much for a quick connection check. I hadn’t even started Milvus yet!

## Cleaning Up

When you’re done testing, remember to delete the resources you created.

```bash
kubectl -n "$NAMESPACE" delete milvus demo
```

I’d put these two settings in the YAML to guard against deleting data by accident.

```yaml
deletionPolicy: Retain
pvcDeletion: false
```

That means the etcd resources and PVCs stick around even after you delete the Milvus CR.

```bash
kubectl -n "$NAMESPACE" get statefulset,svc,pvc
```

To remove the whole test environment, check the etcd resources the Operator was managing, along with the persistent disks, GCS bucket, IAM settings, and GKE nodes. Keep an eye on those disks in particular. You’ll still be billed for them even when they’re sitting idle.

## What I Learned

Looking back at the questions I had when I started, here’s how I ended up running Milvus 3.0 on GKE.

|What I wanted to do|What I used|
|---|---|
|Make the cluster easier to manage on Kubernetes|Milvus Operator|
|Leave object storage management to Google Cloud|GCS|
|Avoid running Kafka or Pulsar|Embedded Woodpecker|
|Avoid managing long-lived keys|Workload Identity|
|Scale search independently|A dedicated node pool for QueryNodes|
|Prepare to load a collection with two replicas|Two QueryNodes and two StreamingNodes|
|Keep the Service off the public internet|ClusterIP|

I went into this thinking that running a distributed vector database on Kubernetes would be a handful.

Once I tried it, Milvus Operator took care of managing the components, and using GCS and Woodpecker left me with a lot less infrastructure to look after.

Before running this in production, I’d still want to work through backups, monitoring, authentication, network access controls, redundancy for each component, and load testing.

But for a first try at hosting Milvus myself, it was a lot easier than I’d expected.

If you’re looking to run a vector database on GKE or thinking about hosting Milvus yourself, I hope this helps!

## References

- [Milvus documentation](https://milvus.io/docs)

- [Milvus Operator on GitHub](https://github.com/zilliztech/milvus-operator)

- [Install a Milvus Cluster with Milvus Operator](https://milvus.io/docs/install_cluster-milvusoperator.md)

- [Configure Object Storage with Milvus Operator](https://milvus.io/docs/object_storage_operator.md)

- [Woodpecker](https://milvus.io/docs/woodpecker.md)

- [Workload Identity Federation for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en)
