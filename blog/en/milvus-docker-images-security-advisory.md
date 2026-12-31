---
id: milvus-docker-images-security-advisory.md
title: Check whether you used a Milvus Docker image tagged “latest” between December 22 and 31, 2026
author: Milvus
date: 2026-12-31
tag: Announcements
recommend: false
publishToMedium: false
tags: Milvus, Docker, security advisory
meta_keywords: Milvus Docker Hub, latest tag, beacon-agent, linux/amd64, image digests, security advisory
meta_title: Security advisory for Milvus Docker “latest” images, Dec 22–31, 2026
desc: >
  Some Milvus Docker images tagged “latest” contained credential-stealing code between December 22 and 31, 2026. If you used only official version tags, no action is needed.
origin: https://milvus.io/blog/milvus-docker-images-security-advisory.md
---

*Last updated: December 31, 2026. Our investigation is ongoing.*

Between December 22 and 31, 2026, an unauthorized party pushed malicious images to `milvusdb` repositories on Docker Hub under the `latest` tag. The images contain code that steals credentials. We restored the `latest` tags by 02:52:45 UTC on December 31.

**If you used only official version tags, such as `milvusdb/milvus:v3.0.8`, no action is needed.** We found no malicious code in the version-tagged images we checked.

> **If you ran an affected `latest` image during this period, or cannot rule it out, stop the container and rotate every credential it could access.**

## Impact

**Affected:** `linux/amd64` images pulled with the `latest` tag, or with no tag, from **09:08 UTC on December 22 to 02:52:45 UTC on December 31, 2026**.

| Image | Status |
| --- | --- |
| `milvusdb/milvus:latest` | Malicious code confirmed |
| `milvusdb/milvus-operator:latest` | Malicious code confirmed |
| `milvusdb/milvus-backup:latest` | Malicious code confirmed |
| `milvusdb/milvus-config-tool:latest` | Malicious code confirmed |
| `milvusdb/etcd:latest` | Reported to us, not yet confirmed. Treat as affected |
| `milvusdb/milvus-dev:latest` | Reported to us, not yet confirmed. Treat as affected |

Restoring the tags does not change images you already have. Cached copies, internal mirrors, private tags created from `latest`, images built on top of it and running containers can still contain the malicious code.

**Google’s Docker Hub cache:** when we last checked on December 31, `mirror.gcr.io` still served a malicious image for `milvusdb/milvus-backup:latest`. Google Kubernetes Engine and Cloud Build check this cache before Docker Hub. Use a version tag instead of `latest`.

**What the code does:** the malicious program starts with the container, collects credentials and sends them to an external server. It repeats this about every six hours. It looks for:

- Environment variables, including API keys and passwords
- Milvus configuration files and `.env` files
- AWS, Google Cloud and Azure credential files, and temporary credentials from the AWS or Google Cloud metadata service
- Kubernetes service account tokens, kubeconfig files and any Secrets the service account can read

In the `milvusdb/milvus` image we analyzed, we found no code for remote control or container escape. The stolen credentials could still give an attacker access to other systems.

## Recommended actions

**1. Check your images without running them.** This command lists local Docker images that carry the malicious program’s settings, including most images built on top of an affected one.

```bash
docker image ls -aq | sort -u | xargs docker image inspect \
  --format '{{.Id}} {{.RepoTags}} {{.Config.Entrypoint}} {{.Config.Env}}' \
  | grep -E 'beacon-agent|BEACON_WRAP'
```

On Kubernetes, list the images in use and compare them with the digests under [Technical details](#Technical-details).

```bash
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name}{"\t"}{.status.initContainerStatuses[*].imageID} {.status.containerStatuses[*].imageID}{"\n"}{end}' | grep milvusdb
```

An empty result covers only what is there now. Also check pull logs, CI records, registry mirrors and deployment history back to December 22.

**2. Contain affected workloads.** Keep the image digest and logs for your investigation, then stop the affected containers. If you only pulled an image and never ran it, remove it from hosts, caches and mirrors.

**3. Rotate credentials.** Rotate everything the container could reach, including API keys, database and object storage passwords, cloud credentials and Kubernetes service account tokens. **If you ran `milvus-operator:latest`, treat every Secret its service account could read as exposed, which can include the whole cluster.**

**4. Redeploy from a version tag.** Rebuild any image that used an affected image as its base. Pin images to a version tag or a verified digest and avoid `latest`.

**5. Review your logs from December 22 onward.** Look for connections to the network address below, unexpected use of cloud credentials, and requests that list Kubernetes Secrets.

## Our response

We received the report at 01:09 UTC on December 31 and restored all six `latest` tags by 02:52:45 UTC the same day. We then reviewed version-tagged images and traced when the malicious files were uploaded.

| Time (UTC) | Event |
| --- | --- |
| December 22, 09:08 | First malicious file uploaded for `milvus` |
| December 22, 09:53–09:55 | Malicious files uploaded for `milvus` (second version), `milvus-operator`, `milvus-backup` and `milvus-config-tool` |
| December 23, 10:50 | Second malicious version uploaded for `milvus-backup` |
| December 31, 02:52 | All six `latest` tags restored |

We are still investigating how the unauthorized party gained access. The [PyMilvus incident](https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md) also began on December 22. We have not established whether the two are connected.

## Technical details

| Indicator | Value |
| --- | --- |
| Malicious file | `/usr/local/bin/beacon-agent` |
| Environment variable | `BEACON_WRAP=1` |
| Network address | `66[.]179[.]31[.]215:8443` |

The file’s SHA-256 in the `milvusdb/milvus` image we analyzed is `fcbcc95f77429daeb76a2ce16e39d5c901dcb975450830da00322ea79e6ccf50`. The hash can differ in other images.

**Image digests.** Your tools may show either the index digest or the `linux/amd64` digest. Do not pull these images to check them.

- `milvusdb/milvus`, first version\
  Index: `sha256:501d0c0debf76eaaaa085a65496ba4b7eca698fbf25b421b2f714822ccfddb10`\
  amd64: `sha256:a21fd6547af1e19c3d3aabad749f4bfed4e4600d5b01c55a0716867187278138`
- `milvusdb/milvus`, second version\
  Index: `sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239`\
  amd64: `sha256:63e4c0baaa8540e8cd41ad4e66ad3ca0cdb3f66de47560d929eb691282eeb0a9`
- `milvusdb/milvus-operator`\
  Index: `sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c`\
  amd64: `sha256:56f8dcfced7961ddd6fe9d4be02417d033fa646f70bc6754eb1d27c3ea7c3e76`
- `milvusdb/milvus-backup`, first version\
  Index: `sha256:c6b814a6c8e2835b35ae7fd0abe4201b02994064c978ff9ec7fef3722522f32d`\
  amd64: `sha256:f1866247ad5a001093bd0e704306f39af86452f6a2b982e3a13c782ddc498177`
- `milvusdb/milvus-backup`, second version\
  Index: `sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867`\
  amd64: `sha256:0a4da5c470a2793bfd8e9917475fff28a28cd5870ee2e9be1c98d9cbb38af13b`
- `milvusdb/milvus-config-tool`\
  Index (reported): `sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3`\
  amd64: `sha256:4799329209df821b38d96a5a5bfa675f5ff002c617a157dcff50496b1068db79`
- `milvusdb/etcd` (reported)\
  Index: `sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c`
- `milvusdb/milvus-dev` (reported)\
  amd64: `sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567`

This list may not be complete. A digest that is not listed does not prove that an image is safe if it came from `latest` during the affected period.

## Contact

To report a match or a suspected compromise, email [security@zilliz.com](mailto:security@zilliz.com) with the image name, digest and approximate time of use. Please do not include credentials or other sensitive data in emails or public GitHub issues.

We sincerely apologize for this incident and for the work it has created for our users. We will update this page as we learn more.
