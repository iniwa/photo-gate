import type { AdminAlbumPage } from '../types/admin-album.js'
import type { AdminAlbumCatalogEntry } from '../types/admin-album-catalog.js'
import type { AdminAlbumReadiness, AdminAlbumReadinessFact } from '../types/admin-album-readiness.js'
import type { AdminOpsSummary } from '../types/admin-ops.js'
import type { AssignmentOptions } from '../types/admin-permission.js'
import type { AdminR2CleanupReport } from '../types/admin-r2-cleanup.js'
import type { AdminSyncResult } from '../types/admin-sync-result.js'
import type { AdminSyncStatus } from '../types/admin-sync-status.js'
import type { AdminUserPage } from '../types/admin-user.js'
import { Layout } from '../templates/layout.js'

/**
 * Minimal admin home page with links to the inventories.
 */
export function AdminHome() {
  return (
    <Layout title="管理コンソール" area="admin">
      <section class="admin-home">
        <h1 class="admin-page-title">管理コンソール</h1>
        <nav class="admin-nav" aria-label="共有の管理">
          <ul class="admin-nav-list">
            <li><a class="admin-nav-link" href="/admin/albums">アルバムの共有設定</a></li>
            <li><a class="admin-nav-link" href="/admin/sync">同期状態</a></li>
            <li><a class="admin-nav-link" href="/admin/permissions">権限一覧</a></li>
          </ul>
        </nav>
        <details class="admin-panel">
          <summary>ユーザーと運用管理</summary>
          <ul class="admin-nav-list">
            <li><a class="admin-nav-link" href="/admin/users">ユーザー一覧</a></li>
            <li><a class="admin-nav-link" href="/admin/ops">運用サマリ</a></li>
            <li><a class="admin-nav-link" href="/admin/r2-cleanup">R2 クリーンアップレポート（ドライラン）</a></li>
          </ul>
        </details>
      </section>
    </Layout>
  )
}

/**
 * User inventory page with create-user form and per-row password-reset form.
 * password_hash is never selected, returned, rendered, or logged.
 */
export function AdminUsersPage({ page }: { page: AdminUserPage }) {
  const { users, hasMore } = page
  const lastId = users.length > 0 ? users[users.length - 1]!.id : undefined

  return (
    <Layout title="ユーザー一覧" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">ユーザー一覧</h1>
      <form class="admin-form admin-panel" method="post" action="/admin/users/create">
        <h2 class="admin-section-heading">ユーザーを作成</h2>
        <label class="admin-field">
          ユーザーID
          <input type="text" name="userId" required />
        </label>
        <label class="admin-field">
          表示名
          <input type="text" name="displayName" required />
        </label>
        <label class="admin-field">
          パスワード
          <input type="password" name="password" required />
        </label>
        <button type="submit" class="admin-button admin-button-primary">作成</button>
      </form>
      {users.length === 0 ? (
        <p class="admin-notice admin-notice-empty">ユーザーがいません</p>
      ) : (
        <div class="admin-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>表示名</th>
                <th>状態</th>
                <th>ログイン失敗回数</th>
                <th>ロック</th>
                <th>作成日時</th>
                <th>更新日時</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.display_name}</td>
                  <td>{u.enabled === 1 ? '有効' : '無効'}</td>
                  <td>{u.fail_count}</td>
                  <td>
                    {u.locked_until === null
                      ? 'なし'
                      : `ロック中 (${u.locked_until})`}
                  </td>
                  <td>{u.created_at}</td>
                  <td>{u.updated_at}</td>
                  <td>
                    <div class="admin-action-group">
                      {u.enabled === 1 ? (
                        <form class="admin-row-form" method="post" action="/admin/users/disable">
                          <input type="hidden" name="userId" value={u.id} />
                          <button type="submit" class="admin-button admin-button-secondary">無効化</button>
                        </form>
                      ) : (
                        <form class="admin-row-form" method="post" action="/admin/users/enable">
                          <input type="hidden" name="userId" value={u.id} />
                          <button type="submit" class="admin-button admin-button-secondary">有効化</button>
                        </form>
                      )}
                      <form class="admin-row-form" method="post" action="/admin/users/update-display-name">
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="text" name="displayName" value={u.display_name} required />
                        <button type="submit" class="admin-button admin-button-secondary">表示名変更</button>
                      </form>
                      <form class="admin-row-form" method="post" action="/admin/users/reset-password">
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="password" name="password" required />
                        <button type="submit" class="admin-button admin-button-secondary">パスワードリセット</button>
                      </form>
                      <form class="admin-row-form" method="post" action="/admin/users/confirm-delete">
                        <input type="hidden" name="userId" value={u.id} />
                        <button type="submit" class="admin-button admin-button-danger">削除確認プレビュー</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hasMore && lastId !== undefined ? (
        <nav class="admin-pagination" aria-label="ユーザー一覧のページ送り">
          <a class="admin-pagination-link" href={`/admin/users?after=${lastId}`}>
            次へ
          </a>
        </nav>
      ) : null}
    </Layout>
  )
}

/**
 * Read-only album inventory page.
 * photoprism_album_uid, transform settings, and strip_exif are never selected,
 * returned, rendered, or logged.
 */
export function AdminAlbumsPage({
  page,
  catalog,
  readinessByAlbumId,
  factsByAlbumId,
  syncSourceByAlbumId,
  now,
}: {
  page: AdminAlbumPage
  catalog: { status: 'missing' } | { status: 'available'; publishedAt: string; albums: AdminAlbumCatalogEntry[] }
  readinessByAlbumId: ReadonlyMap<string, AdminAlbumReadiness>
  factsByAlbumId: ReadonlyMap<string, AdminAlbumReadinessFact>
  syncSourceByAlbumId: ReadonlyMap<string, string | undefined> | null
  now: Date
}) {
  const { albums, hasMore } = page
  const lastId = albums.length > 0 ? albums[albums.length - 1]!.id : undefined
  const catalogEntries = catalog.status === 'available' ? catalog.albums : []

  return (
    <Layout title="アルバムの共有設定" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">アルバムの共有設定</h1>
      <details id="create-album" class="admin-panel">
        <summary>新しいアルバムを作成</summary>
        <ol class="admin-share-steps" aria-label="共有手順">
          <li>下のフォームでアルバムを作成します。</li>
          <li><a href="/admin/sync#catalog-refresh">カタログを更新</a>し、<a href="#album-list">アルバム一覧</a>で同期対象を設定します。</li>
          <li><a href="/admin/sync#image-sync">画像を同期</a>し、アルバムの共有準備を確認します。</li>
          <li>アルバムを有効化し、そのアルバムの「共有相手を確認・変更」から権限を付与します。</li>
        </ol>
        <form class="admin-form" method="post" action="/admin/albums/create">
          <label class="admin-field">
            共有用アルバムID（半角英数字・ハイフン・アンダースコア）
            <input type="text" name="albumId" required />
          </label>
          <label class="admin-field">
            閲覧者に表示するタイトル
            <input type="text" name="title" required />
          </label>
          <label class="admin-field">
            元のPhotoPrismアルバムのUID
            <input type="text" name="photoprismAlbumUid" required />
          </label>
          <label class="admin-field">
            有効期限
            <input type="text" name="expiresAt" placeholder="YYYY-MM-DDTHH:mm:ss.sssZ または空" />
          </label>
          <label class="admin-field">
            閲覧者による写真の保存
            <select name="downloadEnabled">
              <option value="0" selected>不可</option>
              <option value="1">許可</option>
            </select>
          </label>
          <button type="submit" class="admin-button admin-button-primary">作成</button>
        </form>
      </details>
      <h2 id="album-list" class="admin-section-heading">アルバム一覧</h2>
      {albums.length === 0 ? (
        <p class="admin-notice admin-notice-empty">アルバムがありません</p>
      ) : (
        <div class="admin-album-list">
          {albums.map((album) => (
            <AdminAlbumCard
              key={album.id}
              album={album}
              readiness={readinessByAlbumId.get(album.id)}
              catalogEntries={catalogEntries}
              catalogAvailable={catalog.status === 'available'}
              fact={factsByAlbumId.get(album.id)}
              syncTargetConfigured={syncSourceByAlbumId?.has(album.id)}
              syncSource={syncSourceByAlbumId?.get(album.id)}
              expired={album.expires_at !== null && !(new Date(album.expires_at) > now)}
            />
          ))}
        </div>
      )}
      {hasMore && lastId !== undefined ? (
        <nav class="admin-pagination" aria-label="アルバム一覧のページ送り">
          <a class="admin-pagination-link" href={`/admin/albums?after=${lastId}`}>
            次へ
          </a>
        </nav>
      ) : null}
    </Layout>
  )
}

function AdminAlbumCard({
  album,
  readiness,
  catalogEntries,
  catalogAvailable,
  fact,
  syncTargetConfigured,
  syncSource,
  expired,
}: {
  album: AdminAlbumPage['albums'][number]
  readiness: AdminAlbumReadiness | undefined
  catalogEntries: AdminAlbumCatalogEntry[]
  catalogAvailable: boolean
  fact: AdminAlbumReadinessFact | undefined
  syncTargetConfigured: boolean | undefined
  syncSource: string | undefined
  expired: boolean
}) {
  const status = readiness?.status
  const needsTarget = status === 'target-not-configured' || status === 'target-needs-refresh'
  const sharing = album.enabled === 0 ? '無効' : expired ? '期限切れ' : '有効'
  const images = fact?.manifest === 'present' ? '配信データあり' : fact?.manifest === 'missing' ? '配信データなし' : '確認できません'
  const target = syncSource ?? (syncTargetConfigured === undefined
    ? '確認できません'
    : syncTargetConfigured ? '設定済み（カタログで確認できません）' : '未設定')
  return (
    <article class="admin-panel admin-album-card">
      <div class="admin-album-heading">
        <h3>{album.title}</h3>
        <p class="admin-share-status">共有準備 <strong>{readiness?.label ?? '状態確認不可'}</strong></p>
        <ul class="admin-share-steps">
          <li>共有設定は<strong>{sharing}</strong>{expired && album.enabled === 0 ? '（期限切れ）' : ''}</li>
          <li>同期対象は<strong>{target}</strong> ・ {images}</li>
          <li>共有権限のある有効な閲覧者は<strong>{fact === undefined ? '確認できません' : `${fact.permissionCount}人`}</strong></li>
        </ul>
      </div>
      <div class="admin-share-actions">
        {status === 'catalog-unavailable' && (
          <a class="admin-button admin-button-primary" href="/admin/sync#catalog-refresh">カタログ更新へ</a>
        )}
        <a class={status === 'sync-pending' ? 'admin-button admin-button-primary' : 'admin-button admin-button-secondary'} href="/admin/sync#image-sync">
          画像同期と結果の確認
        </a>
        {status === 'activation-required' && (
          <form method="post" action="/admin/albums/enable">
            <input type="hidden" name="albumId" value={album.id} />
            <button type="submit" class="admin-button admin-button-primary">有効化</button>
          </form>
        )}
        <a class={status === 'permission-required' ? 'admin-button admin-button-primary' : 'admin-button admin-button-secondary'} href={`/admin/permissions?album=${album.id}`}>
          共有相手を確認・変更
        </a>
      </div>
      <details open={needsTarget}>
        <summary>同期対象を設定</summary>
        <a href="/admin/sync#catalog-refresh">カタログの更新へ</a>
        {catalogEntries.length > 0 ? (
          <form class="admin-form" method="post" action="/admin/albums/sync-target-upsert">
            <input type="hidden" name="albumId" value={album.id} />
            <label class="admin-field">
              同期するPhotoPrismアルバム
              <select name="catalogId" required>
                <option value="" selected disabled>アルバムを選択</option>
                {catalogEntries.map(entry => (
                  <option key={entry.catalogId} value={entry.catalogId}>
                    {entry.title} ({entry.photoCount !== null ? `${entry.photoCount}枚` : '不明'}, {entry.updatedAt ?? '不明'})
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" class="admin-button admin-button-primary">同期対象を保存</button>
          </form>
        ) : (
          <p class="admin-meta">{catalogAvailable ? 'カタログに選べるアルバムがありません' : 'カタログ未取得'}</p>
        )}
      </details>
      <details>
        <summary>{expired ? '共有期限を見直す・詳細設定' : '詳細設定と管理'}</summary>
        <p class="admin-meta">ID {album.id} ・ 作成 {album.created_at} ・ 更新 {album.updated_at}</p>
        <p class="admin-meta">有効期限 {album.expires_at ?? 'なし'} ・ 写真の保存 {album.download_enabled === 1 ? '許可' : '不可'}</p>
        <form class="admin-form" method="post" action="/admin/albums/update-public-metadata">
          <input type="hidden" name="albumId" value={album.id} />
          <label class="admin-field">
            閲覧者に表示するタイトル
            <input type="text" name="title" value={album.title} required />
          </label>
          <label class="admin-field">
            有効期限
            <input type="text" name="expiresAt" value={album.expires_at ?? ''} placeholder="YYYY-MM-DDTHH:mm:ss.sssZ または空" />
          </label>
          <label class="admin-field">
            閲覧者による写真の保存
            <select name="downloadEnabled">
              <option value="0" selected={album.download_enabled === 0}>不可</option>
              <option value="1" selected={album.download_enabled === 1}>許可</option>
            </select>
          </label>
          <button type="submit" class="admin-button admin-button-secondary">アルバム情報を保存</button>
        </form>
        <div class="admin-share-actions">
          {album.enabled === 1 ? (
            <form method="post" action="/admin/albums/disable">
              <input type="hidden" name="albumId" value={album.id} />
              <button type="submit" class="admin-button admin-button-secondary">無効化</button>
            </form>
          ) : status !== 'activation-required' ? (
            <form method="post" action="/admin/albums/enable">
              <input type="hidden" name="albumId" value={album.id} />
              <button type="submit" class="admin-button admin-button-secondary">有効化</button>
            </form>
          ) : null}
          <form method="post" action="/admin/albums/sync-target-remove">
            <input type="hidden" name="albumId" value={album.id} />
            <button type="submit" class="admin-button admin-button-secondary">同期対象を外す</button>
          </form>
          <form method="post" action="/admin/albums/confirm-delete">
            <input type="hidden" name="albumId" value={album.id} />
            <button type="submit" class="admin-button admin-button-danger">削除確認プレビュー</button>
          </form>
        </div>
      </details>
    </article>
  )
}

/**
 * Read-only operational summary page. Displays only aggregate counts.
 * No row-level identity, title, hash, token, PhotoPrism UID, or R2 data.
 */
export function AdminOpsPage({ summary }: { summary: AdminOpsSummary }) {
  return (
    <Layout title="運用サマリ" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">運用サマリ</h1>
      <p class="admin-meta">生成日時: {summary.generatedAt}</p>
      <h2 class="admin-section-heading">ユーザー</h2>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <tbody>
            <tr><th>合計</th><td>{summary.users.total}</td></tr>
            <tr><th>有効</th><td>{summary.users.enabled}</td></tr>
            <tr><th>無効</th><td>{summary.users.disabled}</td></tr>
            <tr><th>ロック中</th><td>{summary.users.locked}</td></tr>
          </tbody>
        </table>
      </div>
      <h2 class="admin-section-heading">アルバム</h2>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <tbody>
            <tr><th>合計</th><td>{summary.albums.total}</td></tr>
            <tr><th>有効</th><td>{summary.albums.enabled}</td></tr>
            <tr><th>無効</th><td>{summary.albums.disabled}</td></tr>
            <tr><th>期限切れ</th><td>{summary.albums.expired}</td></tr>
            <tr><th>まもなく期限切れ (7日以内)</th><td>{summary.albums.expiringSoon}</td></tr>
            <tr><th>ダウンロード許可</th><td>{summary.albums.downloadable}</td></tr>
          </tbody>
        </table>
      </div>
      <h2 class="admin-section-heading">権限</h2>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <tbody>
            <tr><th>合計</th><td>{summary.permissions.total}</td></tr>
          </tbody>
        </table>
      </div>
      <h2 class="admin-section-heading">セッション</h2>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <tbody>
            <tr><th>合計</th><td>{summary.sessions.total}</td></tr>
            <tr><th>期限切れ</th><td>{summary.sessions.expired}</td></tr>
          </tbody>
        </table>
      </div>
    </Layout>
  )
}

/**
 * Permission assignment page. Renders safe select menus (album title, user
 * display_name, enabled status) for the grant form and existing revoke forms.
 *
 * Selected/rendered fields only:
 *   users  — id (hidden value), display_name (option label), enabled (status badge)
 *   albums — id (hidden value), title (option label), enabled (status badge)
 *   album_permissions — album_id, user_id, created_at
 *
 * Never renders: password_hash, session tokens, photoprism_album_uid, R2 keys,
 * transform settings, fail_count, locked_until, or PhotoPrism/NAS source data.
 */
export function AdminPermissionsPage({ options, selectedAlbumId, selectedViewerId }: {
  options: AssignmentOptions
  selectedAlbumId: string | undefined
  selectedViewerId: string | undefined
}) {
  const { users, albums, permissions, hasMore } = options
  const last = permissions.length > 0 ? permissions[permissions.length - 1] : undefined
  const albumById = new Map(albums.map((album) => [album.id, album]))
  const userById = new Map(users.map((user) => [user.id, user]))
  const selectedAlbum = selectedAlbumId === undefined ? undefined : albumById.get(selectedAlbumId)
  const selectedViewer = selectedViewerId === undefined ? undefined : userById.get(selectedViewerId)
  const albumFilter = selectedAlbum === undefined ? '' : `album=${selectedAlbum.id}&`

  return (
    <Layout title="権限一覧" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">権限一覧</h1>
      <a class="admin-back-link" href="/admin/albums#album-list">アルバムの共有設定へ</a>
      {selectedAlbum !== undefined && (
        <p class="admin-meta">対象アルバム <strong>{selectedAlbum.title}</strong> ・ <a href="/admin/permissions">すべての権限を見る</a></p>
      )}
      {selectedAlbum !== undefined && selectedViewer !== undefined ? (
        <form id="grant-permission" class="admin-form admin-panel" method="post" action="/admin/permissions/grant">
          <h2 class="admin-section-heading">付与する組み合わせを確認</h2>
          <ul class="admin-share-steps">
            <li>アルバム <strong>{selectedAlbum.title}</strong>（{selectedAlbum.id}）{selectedAlbum.enabled === 0 ? ' ・ 無効' : ''}</li>
            <li>閲覧者 <strong>{selectedViewer.display_name}</strong>（{selectedViewer.id}）{selectedViewer.enabled === 0 ? ' ・ 無効' : ''}</li>
          </ul>
          <input type="hidden" name="albumId" value={selectedAlbum.id} />
          <input type="hidden" name="userId" value={selectedViewer.id} />
          <div class="admin-share-actions">
            <button type="submit" class="admin-button admin-button-primary">この組み合わせに権限を付与</button>
            <a class="admin-button admin-button-secondary" href={`/admin/permissions?album=${selectedAlbum.id}#grant-permission`}>選び直す</a>
          </div>
        </form>
      ) : (
        <form id="grant-permission" class="admin-form admin-panel" method="get" action="/admin/permissions">
          <h2 class="admin-section-heading">権限を付与</h2>
          <label class="admin-field">
            アルバム
            <select name="album" required>
              <option value="" disabled selected={selectedAlbum === undefined}>アルバムを選択</option>
              {albums.map((a) => (
                <option key={a.id} value={a.id} selected={a.id === selectedAlbumId}>
                  {a.title} ・ {a.id}{a.enabled === 0 ? ' (無効)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label class="admin-field">
            閲覧者
            <select name="viewer" required>
              <option value="" disabled selected>閲覧者を選択</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.display_name} ・ {u.id}{u.enabled === 0 ? ' (無効)' : ''}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" class="admin-button admin-button-secondary">付与する組み合わせを確認</button>
        </form>
      )}
      <h2 class="admin-section-heading">{selectedAlbum === undefined ? '付与済みの権限' : 'このアルバムの共有相手'}</h2>
      {permissions.length === 0 ? (
        <p class="admin-notice admin-notice-empty">権限がありません</p>
      ) : (
        <div class="admin-table-scroll">
          <table class="admin-table admin-permissions-table">
            <thead>
              <tr>
                <th scope="col">アルバム</th>
                <th scope="col">閲覧者</th>
                <th scope="col">付与日時</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {permissions.map((p) => (
                <tr key={`${p.album_id}/${p.user_id}`}>
                  <td>
                    <strong>{albumById.get(p.album_id)?.title ?? '名称を確認できません'}</strong>
                    <div class="admin-meta">ID {p.album_id}</div>
                  </td>
                  <td>
                    <strong>{userById.get(p.user_id)?.display_name ?? '表示名を確認できません'}</strong>
                    {userById.get(p.user_id)?.enabled === 0 && '（無効）'}
                    <div class="admin-meta">ID {p.user_id}</div>
                  </td>
                  <td>{p.created_at}</td>
                  <td>
                    <details>
                      <summary>取り消す組み合わせを確認</summary>
                      <form class="admin-row-form" method="post" action="/admin/permissions/revoke">
                        <p class="admin-meta">
                          アルバム <strong>{albumById.get(p.album_id)?.title ?? p.album_id}</strong><br />
                          閲覧者 <strong>{userById.get(p.user_id)?.display_name ?? p.user_id}</strong>
                        </p>
                        <input type="hidden" name="albumId" value={p.album_id} />
                        <input type="hidden" name="userId" value={p.user_id} />
                        <button type="submit" class="admin-button admin-button-danger">この組み合わせの権限を取り消す</button>
                      </form>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hasMore && last !== undefined ? (
        <nav class="admin-pagination" aria-label="権限一覧のページ送り">
          <a class="admin-pagination-link" href={`/admin/permissions?${albumFilter}after_album=${last.album_id}&after_user=${last.user_id}`}>
            次へ
          </a>
        </nav>
      ) : null}
    </Layout>
  )
}

function triggerKindLabel(kind: 'scheduled' | 'manual' | null): string {
  if (kind === 'scheduled') return '定期実行'
  if (kind === 'manual') return '手動実行'
  return '未報告'
}

function syncOperationLabel(operation: AdminSyncResult['operation']): string {
  return operation === 'sync' ? '画像同期' : 'カタログ更新'
}

function syncResultLabel(result: AdminSyncResult['result']): string {
  if (result === 'ok') return '成功'
  if (result === 'partial') return '一部失敗'
  return '失敗'
}

/**
 * Sync status page. Renders sanitized operational fields, a pending indicator,
 * and a no-JS form to trigger a manual sync.
 * No album title, PhotoPrism UID/URL/token, R2 credentials, raw JSON,
 * pending request ID, or pending timestamp is rendered.
 */
export function AdminSyncPage({
  syncStatus,
  isSyncPending,
  isCatalogRefreshPending,
  syncResult,
}: {
  syncStatus: AdminSyncStatus | null
  isSyncPending: boolean
  isCatalogRefreshPending: boolean
  syncResult: AdminSyncResult | null
}) {
  return (
    <Layout title="同期状態" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">同期状態</h1>
      <div class="admin-sync-actions">
        <section id="catalog-refresh" class="admin-panel">
          <h2 class="admin-section-heading">カタログ更新</h2>
          <p class="admin-meta">アルバム候補だけを更新します。完了したら「アルバムの共有設定」で同期対象を選べます。</p>
          {isCatalogRefreshPending && (<p class="admin-notice admin-notice-warning">カタログ更新リクエスト処理待ち</p>)}
          <form method="post" action="/admin/catalog-refresh/request">
            <input type="hidden" name="kind" value="publish-catalog" />
            <button type="submit" class="admin-button admin-button-primary">カタログを更新</button>
          </form>
          <a href="#sync-result">直近の処理結果へ</a>
        </section>
        <section id="image-sync" class="admin-panel">
          <h2 class="admin-section-heading">画像同期</h2>
          <p class="admin-meta">設定済みの全同期対象について、閲覧用の写真を更新します。</p>
          {isSyncPending && (<p class="admin-notice admin-notice-warning">画像同期リクエスト処理待ち</p>)}
          <form method="post" action="/admin/sync/request">
            <input type="hidden" name="kind" value="sync-now" />
            <button type="submit" class="admin-button admin-button-primary">全同期対象を今すぐ同期</button>
          </form>
          <a href="#sync-result">直近の処理結果へ</a>
        </section>
      </div>
      <h2 id="sync-result" class="admin-section-heading">直近の処理結果</h2>
      <p class="admin-meta">
        リクエスト後はページを再読み込みし、ここで処理の種類と完了日時を確認してください。最新の1件が表示されます。
        アルバムごとの状態は<a href="/admin/albums#album-list">アルバム一覧</a>で確認できます。
      </p>
      {syncResult === null ? (
        <p class="admin-notice admin-notice-empty">集計はまだ報告されていません</p>
      ) : (
        <div class="admin-table-scroll">
          <table class="admin-table">
            <tbody>
              <tr><th>処理</th><td>{syncOperationLabel(syncResult.operation)}</td></tr>
              <tr><th>実行契機</th><td>{syncResult.triggerKind === 'manual' ? '手動実行' : '定期実行'}</td></tr>
              <tr><th>結果</th><td>{syncResultLabel(syncResult.result)}</td></tr>
              <tr><th>開始日時</th><td>{syncResult.startedAt}</td></tr>
              <tr><th>完了日時</th><td>{syncResult.completedAt}</td></tr>
              <tr><th>対象</th><td>試行 {syncResult.targets.attempted} / 成功 {syncResult.targets.succeeded} / 失敗 {syncResult.targets.failed}</td></tr>
              <tr><th>写真</th><td>合計 {syncResult.photos.total} / 更新 {syncResult.photos.uploaded} / スキップ {syncResult.photos.skipped}</td></tr>
              <tr><th>カタログ</th><td>{syncResult.catalogRefreshed ? '更新済み' : '未更新'}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      <details class="admin-panel">
        <summary>デーモン状態の詳細</summary>
        {syncStatus === null ? (
          <p class="admin-notice admin-notice-empty">未報告 (status not reported yet)</p>
        ) : (
          <>
            <p class="admin-meta">公開日時: {syncStatus.publishedAt}</p>
            <div class="admin-table-scroll">
              <table class="admin-table">
                <tbody>
                  <tr><th>アルバムID</th><td>{syncStatus.albumId}</td></tr>
                  <tr><th>同期間隔 (秒)</th><td>{syncStatus.intervalSeconds}</td></tr>
                  <tr><th>開始日時</th><td>{syncStatus.startedAt}</td></tr>
                  <tr><th>最終ハートビート</th><td>{syncStatus.heartbeatAt}</td></tr>
                  <tr><th>最終試行開始</th><td>{syncStatus.lastAttemptStartedAt ?? '未実行'}</td></tr>
                  <tr><th>最終試行完了</th><td>{syncStatus.lastAttemptCompletedAt ?? '未完了'}</td></tr>
                  <tr><th>最終結果</th><td>{syncStatus.lastResult ?? '未実行'}</td></tr>
                  <tr><th>最終エラー</th><td>{syncStatus.lastError ?? 'なし'}</td></tr>
                  <tr><th>連続失敗回数</th><td>{syncStatus.consecutiveFailures}</td></tr>
                  <tr><th>完了回数</th><td>{syncStatus.runsCompleted}</td></tr>
                  <tr><th>トリガー種別</th><td>{triggerKindLabel(syncStatus.lastTriggerKind)}</td></tr>
                  {syncStatus.lastHandledRequestId !== null && (
                    <tr><th>最終処理リクエストID</th><td>{syncStatus.lastHandledRequestId}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </details>
    </Layout>
  )
}

function categoryLabel(category: 'owned-active' | 'owned-disabled' | 'orphan'): string {
  if (category === 'owned-active') return '所有（有効）'
  if (category === 'owned-disabled') return '所有（無効）'
  return '孤立'
}

export function AdminR2CleanupPage({ report }: { report: AdminR2CleanupReport }) {
  const orphanCount = report.albums.filter((e) => e.category === 'orphan').length
  return (
    <Layout title="R2 クリーンアップレポート" area="admin">
      <a class="admin-back-link" href="/admin">
        ← 管理コンソールへ
      </a>
      <h1 class="admin-page-title">R2 クリーンアップレポート（ドライラン）</h1>
      <p class="admin-notice admin-notice-info">このレポートは読み取り専用です。R2 オブジェクトの削除は行いません。</p>
      {report.truncated ? (
        <p class="admin-notice admin-notice-warning">
          警告: オブジェクト数または取得ページ数が上限に達しました。結果が切り詰められています。
        </p>
      ) : null}
      <h2 class="admin-section-heading">アルバムプレフィックス</h2>
      {report.albums.length === 0 ? (
        <p class="admin-notice admin-notice-empty">アルバムプレフィックスがありません</p>
      ) : (
        <div class="admin-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>カテゴリ</th>
                <th>アルバムID</th>
                <th>オブジェクト数</th>
                <th>合計バイト数（概算）</th>
              </tr>
            </thead>
            <tbody>
              {report.albums.map((entry) => (
                <tr key={entry.albumId}>
                  <td>{categoryLabel(entry.category)}</td>
                  <td>{entry.albumId}</td>
                  <td>{entry.objectCount}</td>
                  <td>{entry.totalBytes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 class="admin-section-heading">集計</h2>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <tbody>
            <tr>
              <th>不正形式オブジェクト数</th>
              <td>{report.malformedCount}</td>
            </tr>
            <tr>
              <th>不正形式合計バイト数</th>
              <td>{report.malformedBytes}</td>
            </tr>
            <tr>
              <th>除外 ops/ オブジェクト数</th>
              <td>{report.excludedOpsCount}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {!report.truncated && orphanCount > 0 ? (
        <section class="admin-panel admin-danger-panel">
          <h2 class="admin-section-heading">孤立プレフィックス確認プレビュー（Phase 2）</h2>
          <p>
            孤立プレフィックスの確認プレビューを開始できます。実際の R2
            オブジェクト削除は行われません。サーバー側で再スキャンと候補セット検証のみ行います。
          </p>
          <form class="admin-action-form" method="post" action="/admin/r2-cleanup/confirm">
            <button type="submit" class="admin-button admin-button-danger">孤立プレフィックス確認プレビューを開始</button>
          </form>
        </section>
      ) : null}
    </Layout>
  )
}
