---
id: milvus-docker-images-security-advisory.md
title: Security advisory for six Milvus Docker images tagged latest
author: Milvus
date: 2026-12-31
tag: Announcements
recommend: false
publishToMedium: false
tags: Milvus, Docker, security advisory
meta_keywords: Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory
meta_title: Milvus Docker images under investigation | Security advisory
desc: >
  We are investigating a report about six Docker Hub images tagged latest. Check your pull records and cached images against the reported digests before running them.
origin: https://milvus.io/blog/milvus-docker-images-security-advisory.md
---

*December 31, 2026 · Investigation in progress*

We are investigating a report of potentially unauthorized pushes to six `milvusdb` repositories on Docker Hub on December 22–23, 2026. The report concerns Linux AMD64 (`linux/amd64`) images tagged `latest`. We have not independently confirmed what the reported images contained or whether they exposed any data.

**If you pulled, mirrored, built from, or ran any of the images below from December 22 onward, check your records before using those images again.** Include deployments that specified neither a tag nor a digest and defaulted to `latest`. Check CI runners, registry mirrors and retagged copies too.

## Which images should I check?

The dates above refer to reported pushes. We have not established an exact exposure window. The digests below are identifiers from the report. A match warrants investigation.

| Docker Hub image | Digest type | Reported digest |
| --- | --- | --- |
| `milvusdb/milvus:latest` | Index | `sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239` |
| `milvusdb/etcd:latest` | Index | `sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c` |
| `milvusdb/milvus-operator:latest` | Index | `sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c` |
| `milvusdb/milvus-backup:latest` | Index | `sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867` |
| `milvusdb/milvus-config-tool:latest` | Index | `sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3` |
| `milvusdb/milvus-dev:latest` | Manifest | `sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567` |

On December 31, we verified that all six `latest` tags on Docker Hub pointed to different digests from those reported above. A fresh pull cannot tell you which image you used earlier. Cached copies and images built from them can persist after a tag changes.

## How to check without starting a container

1. **Preserve your records first.** Keep pull logs, image references, CI build records, registry audit logs and deployment history. Avoid pulling or running a suspect image to check it.
2. **Check local copies.** If you use Docker, list the images already on the host. This command does not pull or start images. An empty result cannot rule out earlier use.

   ```bash
   docker image ls --all --digests --no-trunc
   ```

3. **Compare the same type of digest.** A multi-platform index points to separate platform manifests. A Kubernetes image ID or a local Docker image ID may differ from the index digest. If you only have a platform digest, use your registry or build records to identify the parent index. A missing or different kind of digest leaves the result unresolved. See [how Docker image digests work](https://docs.docker.com/dhi/explore/security-concepts/digests/).

## What to do if you find a match or cannot rule out exposure

Pause use of any copy you cannot verify. For new deployments, use a digest verified against a trusted release record.

- **Pulled or cached only.** Quarantine the matching copy and keep its metadata for investigation. A pull alone does not establish that a container ran.
- **Used in a build.** Identify derived images and where they were deployed. Rebuild them in a clean environment. If a build step executed code from the image, apply the next step to the build environment too.
- **Ran the image, or cannot rule out execution.** Involve your security team, isolate affected workloads and preserve evidence. Review access logs, revoke or rotate credentials available to those workloads, and redeploy from a verified image.

This investigation is separate from the [PyMilvus Python SDK advisory](https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md). We have not established a connection between the two reports.

## Contact

Email [security@zilliz.com](mailto:security@zilliz.com) with the image name, digest, platform and approximate pull or run time, including the time zone. Please omit credentials, raw logs and other sensitive information. We will update this page as we verify more details.
