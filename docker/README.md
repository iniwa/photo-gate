# photo-gate-sync

Raspberry Pi Docker service for photo-gate. Fetches PhotoPrism-generated previews,
re-encodes them with metadata stripped, and uploads share assets to R2.

## System Requirements

The `pyvips` Python package requires the system `libvips` shared library.

```sh
# Debian / Raspberry Pi OS
sudo apt-get install libvips libvips-tools

# macOS
brew install vips
```

CI environments also need `libvips` before installing the Python package.

## Development

```sh
pip install -e ".[dev]"
python -m pytest
python -m compileall src
```

## Configuration

Required environment variables:

| Variable | Description |
|---|---|
| `PHOTOPRISM_URL` | PhotoPrism base URL (`https://`, path prefix allowed) |
| `PHOTOPRISM_TOKEN` | PhotoPrism API token |
| `R2_ENDPOINT_URL` | Cloudflare R2 endpoint URL |
| `R2_ACCESS_KEY_ID` | R2 access key ID |
| `R2_SECRET_ACCESS_KEY` | R2 secret access key |
| `R2_BUCKET` | R2 bucket name |

Optional environment variables (must both be set or both absent):

| Variable | Description |
|---|---|
| `CF_ACCESS_CLIENT_ID` | Cloudflare Access service token client ID |
| `CF_ACCESS_CLIENT_SECRET` | Cloudflare Access service token client secret |

## CLI

### publish-catalog

Reads all PhotoPrism albums and publishes a sanitized display catalog to private R2.

```sh
photo-gate-sync publish-catalog
```

- Reads PhotoPrism albums via `GET /api/v1/albums`.
- Builds a sanitized catalog: raw PhotoPrism UIDs are replaced by opaque `catalogId` values
  (lowercase SHA-256 hex digest of the raw UID). The published JSON contains no UID, token, URL,
  NAS path, original filename, location metadata, R2 credential, or source photo data.
- Writes the catalog to the fixed private R2 key `ops/album-catalog.json`
  (`Content-Type: application/json`, `Cache-Control: private, no-cache`).
- On success, prints `Published album catalog: count=N`.
- On failure, prints a sanitized error line and exits non-zero.

The normal production path does not require this command: `sync-daemon` also
publishes the same catalog at daemon startup and after every successful sync.
From the admin UI, use **カタログを更新** to request this catalog-only operation;
it does not enter the image-sync path. The standalone command remains available
for local diagnosis only.

**Published schema (version 1):**

```json
{
  "schema": 1,
  "publishedAt": "2026-06-26T00:00:00Z",
  "albums": [
    {
      "catalogId": "64-char lowercase hex sha256 of the PhotoPrism album UID",
      "title": "Album display title",
      "photoCount": 42,
      "updatedAt": "2026-06-26T00:00:00Z"
    }
  ]
}
```

- `catalogId`: opaque, stable, derived from the raw PhotoPrism UID via SHA-256.
- `photoCount` and `updatedAt` may be `null` when PhotoPrism does not provide a safe value.
- Albums are sorted by `title` then `catalogId` for deterministic output.
- This command does **not** change daemon sync targets (still configured via Portainer variables).
- Reupload suppression (`schemaVersion: 2` manifests) avoids re-downloading and re-uploading
  unchanged photo pairs on repeated syncs. See `photo_gate.reupload`.

### sync-once

```sh
photo-gate-sync sync-once \
  --album-id ALBUM_ID \
  --album-title "Album Title" \
  --photoprism-album-uid PHOTOPRISM_UID \
  --confirm-upload \
  [--concurrency 2] \
  [--thumb-long-edge 640] \
  [--thumb-quality 80] \
  [--preview-long-edge 3840] \
  [--preview-quality 88]
```

Or via the shell wrapper:

```sh
./scripts/sync-once.sh \
  --album-id ALBUM_ID \
  --album-title "Album Title" \
  --photoprism-album-uid PHOTOPRISM_UID \
  --confirm-upload
```

`--confirm-upload` is required and must be explicit to prevent accidental uploads.

## Docker

### Build

```sh
docker build -t photo-gate-sync:local docker
```

### Smoke Test

```sh
# CLI help — default startup must show help and exit cleanly
docker run --rm photo-gate-sync:local --help
docker run --rm photo-gate-sync:local sync-once --help

# Confirm libvips loads and print its version
docker run --rm --entrypoint python photo-gate-sync:local \
  -c "import pyvips; print(pyvips.version(0))"

# Confirm the container runs as non-root
docker run --rm --entrypoint python photo-gate-sync:local \
  -c "import os; assert os.getuid() != 0, 'running as root'"
```

### One-shot Sync

Secrets must be injected at runtime. Never commit, bake into the image, or pass as
`--build-arg`. Use a local `.env` file (never copied into the image):

```sh
docker run --rm \
  --env-file .env \
  photo-gate-sync:local \
  sync-once \
  --album-id ALBUM_ID \
  --album-title "Album Title" \
  --photoprism-album-uid UID \
  --confirm-upload
```

No port is exposed. This image is a one-shot CLI, not an HTTP service.

### Multi-platform Build

Verify both `linux/amd64` and `linux/arm64` build without pushing:

```sh
docker buildx build --platform linux/amd64,linux/arm64 --output type=cacheonly docker
```

## Delivery

Release images are published to GitHub Container Registry as
`ghcr.io/iniwa/photo-gate-sync`.

- **Release flow:** push an immutable `sync-vX.Y.Z` tag (via Gitea, mirrored to
  GitHub). The `docker-ci` workflow builds `linux/amd64,linux/arm64` and pushes
  image tags `X.Y.Z` and `sha-<short-sha>`. No `latest` tag is published.
- **Deployment:** the image runs as a Portainer stack on Raspberry Pi 4. See
  [`deploy/portainer-stack.yml`](../deploy/portainer-stack.yml) for the compose
  definition (interim single-album sync loop; all values injected via Portainer
  env vars).
- **Design:** see
  [`docs/decisions/2026-06-11-delivery-pipeline.md`](../docs/decisions/2026-06-11-delivery-pipeline.md).
- **Supply chain hardening (2026-07-03):** All GitHub Actions `uses:` entries in
  `.github/workflows/workers-ci.yml` and `.github/workflows/docker-ci.yml` are
  pinned to full commit SHAs (not moving major-version tags). The Docker runtime
  base image `python:3.12-slim-trixie` is pinned to a manifest-list digest in
  `docker/Dockerfile`, preserving multi-arch (`linux/amd64`, `linux/arm64`)
  compatibility. When upgrading an action or the base image, intentionally refresh
  the SHA/digest pin and update both the workflow/Dockerfile line and this note.

## Architecture

- `photo_gate.config` — AppConfig and load_config (environment variable loader)
- `photo_gate.main` — CLI entrypoint (`photo-gate-sync`)
- `photo_gate.photoprism_client` — async httpx client for PhotoPrism API
- `photo_gate.image_processor` — pyvips re-encoding and metadata validation
- `photo_gate.manifest` — deterministic manifest.json builder
- `photo_gate.object_store` — ObjectStore Protocol and ObjectStoreError
- `photo_gate.r2_store` — R2Config and R2ObjectStore (boto3 S3-compatible, SigV4, asyncio.to_thread)
- `photo_gate.sync` — sync orchestration: list → download → re-encode → validate → upload → manifest
- `photo_gate.reupload` — reupload suppression: parses previous schema 2 manifest; returns skip map for unchanged photos
- `photo_gate.models` — typed dataclasses shared across modules
- `photo_gate.album_catalog` — catalog builder: converts PhotoPrism album rows to sanitized JSON (`ops/album-catalog.json`)
- `photo_gate.sync_status` — builds sanitized sync status payload for R2 (`ops/sync-status.json`)
- `photo_gate.sync_request` — validates manual sync request objects read from R2 (`ops/sync-request.json`)
- `photo_gate.catalog_refresh_request` — validates catalog-only request objects (`ops/catalog-refresh-request.json`)
- `photo_gate.sync_result` — builds sanitized aggregate operation results (`ops/sync-result.json`)
- `photo_gate.sync_targets` — validates sync target list objects read from R2 (`ops/sync-targets.json`)
- `photo_gate.daemon`, `photo_gate.sync_once`, `photo_gate.request_consumer`, and `photo_gate.status_publisher` — daemon lifecycle split by responsibility; `photo_gate.main` remains the compatible CLI facade

Tests run entirely without network access, real PhotoPrism, R2, or credentials.

## Remote Sync Status

The sync daemon writes a sanitized status object to private R2 at a fixed key:

```text
ops/sync-status.json
```

- Content-Type: `application/json`
- Cache-Control: `private, no-cache`
- Published: after initial startup, after each attempt start, and after each attempt completion
- Status publish is best-effort: failure does not affect sync success/failure semantics or Docker HEALTHCHECK
- If R2 credentials or configuration are unavailable at daemon startup, the object is not published; local health file behavior remains the source of Docker HEALTHCHECK truth
- The object contains only aggregate/operational fields; no PID, album title, PhotoPrism UID/URL/token, R2 credentials, or source photo data

The daemon also best-effort publishes the most recent operation aggregate at:

```text
ops/sync-result.json
```

It records only operation kind, trigger kind, success/partial/failure, start and
completion timestamps, aggregate target/photo counters, and whether the catalog
was refreshed. It never contains album IDs, titles, photo IDs, object keys,
source identities, errors, credentials, or image metadata. A failure to write
this optional result does not change image-sync or health-check semantics.

## Manual Sync Requests

The Worker writes a schema-1 request object to private R2 at the fixed key
`ops/sync-request.json` when an admin submits `POST /admin/sync/request`.
The daemon consumes this object to trigger an out-of-schedule sync:

- **Poll points**: once at the top of each main loop iteration (before the
  scheduled sync attempt) and once per `REQUEST_POLL_INTERVAL` seconds (60 s)
  during the inter-sync sleep.
- **Validation**: the daemon strictly validates the request before acting:
  schema=1, requestId matches `[0-9a-f]{32}`, requestedAt is a valid UTC
  timestamp (millisecond or second form, no offsets), kind=sync-now, exactly
  4 fields, object size ≤ 4096 bytes.
- **Staleness**: requests with `requestedAt` more than 3600 seconds in the
  past are deleted and skipped. Requests more than 60 seconds in the future
  are also deleted and skipped.
- **Delete-after-handling**: after a valid request triggers a sync, the daemon
  best-effort deletes `ops/sync-request.json`. Failure is logged as a warning
  and swallowed.
- **Duplicate guard**: the handled `requestId` is remembered in daemon memory
  for the process lifetime. If the same ID is seen again (e.g. delete failed),
  the request is deleted and skipped.
- **Failure isolation**: GET or DELETE failures for the request object log a
  sanitized warning and do not affect scheduled sync behavior, health state,
  or Docker HEALTHCHECK.
- **No extra sync**: an invalid, stale, or duplicate request is never executed.
  A running sync is never interrupted. A valid request submitted during a sync
  is picked up at the next poll point after the sync completes.

The request object contains only `schema`, `requestId`, `requestedAt`, and
`kind`. No secrets, admin identity, album title, PhotoPrism UID, or R2
credentials appear in the object or in any log line.

- **Trigger metadata**: after each sync attempt, the daemon publishes schema 2
  status to `ops/sync-status.json` with `lastTriggerKind` (`"manual"` or
  `"scheduled"`) and `lastHandledRequestId` (request ID after a manual sync,
  or `null`). The local health file remains schema 1 and does not include
  trigger fields.

## Catalog-Only Refresh Requests

`POST /admin/catalog-refresh/request` writes a separate schema-1 object to
private R2 at `ops/catalog-refresh-request.json`. The daemon validates it with
the same bounded size, timestamp, staleness, duplicate, and best-effort deletion
rules as a normal sync request, but accepts only `kind=publish-catalog`.

Handling this request runs `publish-catalog` only. It does not list photos,
download previews, encode images, upload derivatives, or modify a manifest.
After a catalog refresh, the daemon resumes the remaining scheduled-image-sync
wait. If the wait has already elapsed, the scheduled image sync runs next.
The separate key preserves compatibility: a daemon that predates this release
will ignore it rather than treating it as a normal image sync request.

## R2 Transport Reliability

The S3-compatible R2 client explicitly uses standard retries with at most four
total attempts, a 10-second connect timeout, and a 60-second read timeout.
These bounds apply to the existing private R2 reads and writes; they do not
change object keys, cache policy, visibility, or the all-or-nothing manifest
publication rule.

All private R2 reads are additionally bounded by key class: request objects are
limited to 4 KiB, status/result objects to 16 KiB, targets to 256 KiB, the
catalog to 4 MiB, and manifests to 8 MiB. A declared oversize is rejected before
reading; otherwise the adapter reads at most the ceiling plus one byte and closes
the response body. PhotoPrism album and photo pagination also fails closed on
duplicate IDs, empty continuation pages, 1,000 pages, 10,000 albums, or 20,000
photos per album.

## Album Catalog

The `publish-catalog` command writes a sanitized album catalog to private R2 at the fixed key:

```text
ops/album-catalog.json
```

- Content-Type: `application/json`
- Cache-Control: `private, no-cache`
- Written by `photo-gate-sync publish-catalog` and, in normal operation, by
  `sync-daemon` at startup and after successful syncs.
- Catalog publication is best-effort: a failure emits a sanitized daemon
  warning and does not change sync success/failure, health counters, or the
  Docker HEALTHCHECK result.

The object contains only safe display fields. The published JSON must never include:
raw PhotoPrism UIDs, PhotoPrism URLs, API tokens, preview tokens, NAS paths, original filenames,
location metadata, R2 endpoint/bucket/credentials, admin identity, or source photo rows.

`catalogId` values are opaque SHA-256 hex digests of raw UIDs. The Docker daemon uses this
mapping to resolve sync targets from `ops/sync-targets.json` back to real PhotoPrism UIDs.

## Sync Targets (Track A2)

The sync daemon reads a sync-target list from private R2 at the fixed key:

```text
ops/sync-targets.json
```

- Content-Type: `application/json`
- Cache-Control: `private, no-cache`
- Written by the Worker admin surface via `POST /admin/albums/sync-target-upsert` / `sync-target-remove`
- Consumed by the daemon at the start of each sync attempt (scheduled or manual)

### Target resolution

For each target, Docker computes `sha256(raw_uid.encode()).hexdigest()` for every PhotoPrism album
it lists, builds a catalogId→raw_uid map, and resolves each target's `catalogId`. The raw UID is
used only in memory to construct `AlbumIdentity` and is never logged.

### Fallback behavior

| Condition | Behavior |
|-----------|----------|
| Object missing | Use Portainer-configured single album |
| Object present but empty `targets` array | Use Portainer-configured single album |
| Object malformed or invalid schema | Log fixed warning; use Portainer-configured single album |
| Some `catalogId` values unresolvable | Skip those targets; sync the rest |
| No `catalogId` values resolve | Log fixed warning; use Portainer-configured single album |

### Daemon loop

Each sync attempt proceeds as follows:

1. Read `ops/sync-targets.json` from the store (best-effort; failure falls back).
2. If the target list is non-empty, open ONE PhotoPrism client, list all albums, compute catalogId
   for each, resolve targets, and sync resolved albums sequentially.
3. If the target list is empty or no targets resolve, call the existing single-album sync path
   (Portainer-configured `--album-id` / `--photoprism-album-uid`).
4. A failure in one target is recorded but the daemon continues with remaining targets.

The sync-target object must never include raw PhotoPrism UIDs, PhotoPrism URLs, API tokens,
preview tokens, NAS paths, R2 credentials, admin identity, or source photo rows.
