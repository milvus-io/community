---
id: milvus-backup-06-faster-restores-no-index-rebuild.md
title: >
 Milvus Backup 0.6: Faster Restores, No Index Rebuild
author: Cal Huang
date: 2026-12-23
cover: assets.zilliz.com/Milvus_Backup_0_6_Cover_Light_9e6d0ed936.png
tag: Engineering
recommend: false
publishToMedium: true
tags: Milvus, vector database
meta_keywords: Milvus Backup, Milvus backup and restore, Milvus index restore, vector database backup, Milvus 3.0
meta_title: >
 Milvus Backup 0.6: Faster Restores, No Index Rebuild
desc: >
 Milvus Backup 0.6 restores your indexes along with your data, so collections are ready to load right away See what's new, how to use it, and how to upgrade
origin: https://milvus.io/blog/milvus-backup-06-faster-restores-no-index-rebuild.md
---







When you restore a Milvus collection, getting the data back is only part of the wait\. Indexes must be rebuilt before anyone can search, and on a large collection that can take a long time\.

**Milvus Backup 0.6 saves your indexes together with your data\.** On Milvus 3.0.1 and later, a restore brings back both, and the collection is ready to load\. In our test, restores also ran 1.6× as fast\.

Milvus Backup 0.6 is easier to set up, too, with a clearer configuration file and presets for common backup jobs\.

## What's new in Milvus Backup 0.6

### Your indexes come back with your data

Until now, Milvus Backup saved your data and each index definition\. To restore a collection, Milvus had to import the data row by row and rebuild the indexes\. Milvus Backup 0.6 adds a snapshot format that includes the index files, so restoring only requires copying files back\.

![fig1\-restore\-steps\.png](./milvus-backup-06-faster-restores-no-index-rebuild-2.png)

We restored the same three collections in both formats\. Each one had 10 million vectors with 768 dimensions\.

||Binlog format|New snapshot format|
|---|---|---|
|Restore time|505 seconds|324 seconds|
|Data restored|92 GB|92 GB|
|Indexes restored|None\. They still had to be rebuilt\.|32 GB|

*Tested with Milvus Backup 0.6.0 and Milvus 3.0.1.*

On Milvus 3.0, Milvus Backup uses the snapshot format by default\. These backups take up more space because they include the indexes and must be restored to the same storage service\. If you are moving to a different cloud provider, add `--format binlog` when you create the backup\.

On Milvus 2.5 and 2.6, backups stay in the binlog format, but restores can still be faster\. Milvus Backup 0.6.1 and later combines many small import jobs into fewer, larger ones\.

### Setup is simpler

**A clearer configuration file\.** Settings are now grouped by what they control: the connection to Milvus, the storage Milvus uses, and the place where backups go\. Numeric codes have become words, so `tlsMode: 1` is now `tlsMode: server`\. If a setting doesn't behave as you expect, `config show` tells you its value and where it came from\.

**Presets for common jobs\.** Tell the `create` command what the backup is for, and it chooses the right options:

- `--for clone` copies data to another cluster\.

- `--for archive` keeps a backup for the long term, in the binlog format for the broadest compatibility\.

- `--for secondary` sets up a secondary cluster for replication\.

**Progress bars\.** From Milvus Backup 0.6.1, `create`, `restore`, `delete`, and `migrate` show their progress in the terminal\.

![test\.jpg](./milvus-backup-06-faster-restores-no-index-rebuild-1.jpg)

## How to use Milvus Backup 0.6

These steps back up a collection named `demo_vectors` and restore it as a copy, so the original isn't changed\. To restore with indexes, we recommend Milvus 3.0.8 or later\.

### Step 1: Install Milvus Backup

Download the latest version from the [releases page](https://github.com/zilliztech/milvus-backup/releases), or use Homebrew on macOS:

```bash
brew install zilliztech/tap/milvus-backup
```

### Step 2: Set up the configuration file

Save the [sample configuration](https://github.com/zilliztech/milvus-backup/blob/v0.6.3/configs/backup.yaml) as `backup-v2.yaml`\. Then fill in your Milvus address, the storage that Milvus uses, and where to save backups\.

If you already use Milvus Backup, convert your existing file instead, as described in the upgrade section below\.

Then check that Milvus Backup can connect to Milvus and the storage:

```bash
milvus-backup check --config backup-v2.yaml
```

### Step 3: Back up the collection

```bash
milvus-backup create \
  --config backup-v2.yaml \
  -n tutorial_backup \
  --filter demo_vectors
```

### Step 4: Restore a copy and check it

```bash
milvus-backup restore \
  --config backup-v2.yaml \
  -n tutorial_backup \
  -s _recover
```

This creates a collection named `demo_vectors_recover`\. On Milvus 2.x, add `--rebuild_index` to rebuild the indexes as part of the restore\.

Load the new collection, compare its row count with the original, and run a few searches on both\. Note the time from starting the restore to your first search result, because that is how long a real recovery would take\.

## How to upgrade to Milvus Backup 0.6

Upgrading Milvus Backup doesn't change your Milvus database, and you can still restore your earlier backups\. Install Milvus Backup 0.6 in a separate directory, and keep the old version until you have tested the new one\.

These steps are written for Milvus Backup 0.5. If you use an earlier version, follow the same steps, and make sure you can restore one of your existing backups before you switch\.

### Step 1: Convert your configuration file

Milvus Backup 0.6 can still read your existing configuration file, but support for the old format will be removed in a later release\. You do not need to rewrite each setting manually\. Run the migration command instead:

```bash
milvus-backup config migrate --config backup.yaml -o backup-v2.yaml
```

This command generates a new configuration file and a migration report\. The report lists any changes that require manual adjustments, such as changes to environment variables\. The new format accepts only credentials from environment variables, such as `MILVUS_USER` and `MILVUS_PASSWORD`, so move other settings into the file\.

After migration, run the following command to see the effective configuration and where each value comes from:

```bash
milvus-backup config show --config backup-v2.yaml
```

If a value differs from what you expect, first check whether a higher\-priority setting overrides it\. Settings take precedence in the following order, from highest to lowest:

```plaintext
HTTP request > --set > environment variables > configuration file > default values
```

### Step 2: Update your scripts

Milvus Backup 0.6 no longer accepts these older flags:

|Command|Removed flags|Use instead|
|---|---|---|
|`create`|`--colls`, `--databases`, `--database_collections`|`--filter`|
|`create`|`--force`|`--strategy=skip_flush`|
|`create`|`--meta_only`|`--strategy=meta_only`|
|`restore`|`--collections`, `--databases`, `--database_collections`|`--filter`|
|`restore`|`--restore_index`|`--rebuild_index`|

Three changes don't cause an error, so check for them yourself:

- On `restore`, `--filter` takes the new collection name, such as `demo_vectors_recover`, not the original one\.

- On Milvus 3.0, new backups use the snapshot format\. To keep the binlog format, add `--format binlog`\.

- External collections are skipped during backup\.

### Step 3: Test one collection before you switch

Back up and restore a single collection with the new version, following the steps in the previous section\. Once the restored copy looks right, move your scheduled jobs to Milvus Backup 0.6. Your earlier backups aren't converted to the snapshot format, so create a new backup for faster restores\.

The [upgrade guide](https://milvus.io/docs/milvus_backup_upgrade.md) covers more details, and the [release notes](https://github.com/zilliztech/milvus-backup/releases/tag/v0.6.0) list every change\. We're already working on making snapshot restores even faster\. If there's something you'd like to see next, [tell us on GitHub](https://github.com/zilliztech/milvus-backup/issues)\.


