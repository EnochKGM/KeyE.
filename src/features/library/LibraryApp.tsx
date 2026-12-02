import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDownWideNarrow, Check, ChevronDown, ChevronUp, CircleHelp, Disc3, Heart, Library, ListMusic, LoaderCircle, LogOut, Moon, Music2, Pencil, Plus, Search, SlidersHorizontal, Sun, Trash2, X } from 'lucide-react'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Database, KeyboardStyleRow, SongRow, SongVersionRow } from '../../lib/database.types'
import { deleteAssignment, deleteSong, deleteStyle, deleteVersion, friendlyDatabaseError, loadLibrary, saveAssignment, saveSong, saveStyle, saveVersion, type AssignmentInput, type LibrarySnapshot, type SongInput, type StyleInput, type VersionInput } from '../../lib/library'
import { filterAndSortSongs, styleSearchText } from '../../lib/search'

type Theme = 'dark' | 'light'
type View = 'songs' | 'styles'
type Props = { client: SupabaseClient<Database>; user: User; theme: Theme; onThemeChange: (theme: Theme) => void; onSignOut: () => void; onPasswordRecovery: () => void }
type SongModalState = { kind: 'create' } | { kind: 'edit'; song: SongRow } | null
type VersionModalState = { song: SongRow; version?: SongVersionRow } | null
type StyleModalState = { kind: 'create' } | { kind: 'edit'; style: KeyboardStyleRow } | null
type LinkModalState = { version: SongVersionRow; existing: string[] } | null

const emptyLibrary: LibrarySnapshot = { songs: [], versions: [], styles: [], assignments: [] }
const languages = [{ value: '', label: 'All languages' }, { value: 'ta', label: 'Tamil' }, { value: 'kn', label: 'Kannada' }, { value: 'te', label: 'Telugu' }, { value: 'en', label: 'English' }, { value: 'other', label: 'Other' }]
const keys = ['', 'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']
const cx = (...items: (string | false | undefined)[]) => items.filter(Boolean).join(' ')
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const optionalText = (form: FormData, name: string) => text(form, name) || null
const numberOrNull = (form: FormData, name: string) => text(form, name) ? Number(form.get(name)) : null

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const dialogRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')?.focus()
    return () => previous?.focus()
  }, [])

  function handleKeys(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
    if (event.key !== 'Tab' || !dialogRef.current) return
    const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')]
    const first = focusable[0]
    const last = focusable.at(-1)
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={dialogRef} className={cx('modal', wide && 'modal-wide')} role="dialog" aria-modal="true" aria-labelledby="modal-title" onKeyDown={handleKeys}>
      <div className="modal-heading"><div><span className="eyebrow">KEYE / YOUR LIBRARY</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>
      {children}
    </section>
  </div>
}

function Field({ label, name, defaultValue = '', type = 'text', required = false, placeholder, min, max, step, hint, pattern, title, maxLength }: { label: string; name: string; defaultValue?: string | number; type?: string; required?: boolean; placeholder?: string; min?: number; max?: number; step?: number; hint?: string; pattern?: string; title?: string; maxLength?: number }) {
  return <label className="field"><span>{label}</span><input className="text-input" name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} min={min} max={max} step={step} pattern={pattern} title={title} maxLength={maxLength} />{hint && <small>{hint}</small>}</label>
}

function SelectField({ label, name, defaultValue = '', children, required = false }: { label: string; name: string; defaultValue?: string; children: ReactNode; required?: boolean }) {
  return <label className="field"><span>{label}</span><select className="text-input select-input" name={name} defaultValue={defaultValue} required={required}>{children}</select></label>
}

function NotesField({ label = 'Notes', name = 'notes', defaultValue = '' }: { label?: string; name?: string; defaultValue?: string | null }) {
  return <label className="field field-full"><span>{label}</span><textarea className="text-input textarea" name={name} defaultValue={defaultValue ?? ''} rows={3} /></label>
}

function FormActions({ busy, submitLabel, onCancel, disabled = false }: { busy: boolean; submitLabel: string; onCancel: () => void; disabled?: boolean }) {
  return <div className="form-actions"><button type="button" className="button quiet" onClick={onCancel} disabled={busy}>Cancel</button><button type="submit" className="button primary" disabled={busy || disabled}>{busy ? 'Saving…' : submitLabel}</button></div>
}

function SongForm({ song, busy, onSave, onCancel }: { song?: SongRow; busy: boolean; onSave: (input: SongInput) => void; onCancel: () => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({
      original_title: text(form, 'original_title'),
      language: text(form, 'language') as SongRow['language'],
      transliterated_title: optionalText(form, 'transliterated_title'),
      alternate_titles: text(form, 'alternate_titles').split('\n').map((title) => title.trim()).filter(Boolean),
      artist_composer: optionalText(form, 'artist_composer'),
      notes: optionalText(form, 'notes'),
      is_favorite: form.get('is_favorite') === 'on',
    })
  }
  return <form className="form-grid" onSubmit={submit}>
    <Field label="Original title" name="original_title" defaultValue={song?.original_title} required maxLength={300} placeholder="Keep the title in its original script" />
    <SelectField label="Language" name="language" defaultValue={song?.language ?? 'other'} required>{languages.slice(1).map(({ value, label }) => <option value={value} key={value}>{label}</option>)}</SelectField>
    <Field label="Transliterated title" name="transliterated_title" defaultValue={song?.transliterated_title ?? ''} maxLength={300} />
    <Field label="Artist / composer" name="artist_composer" defaultValue={song?.artist_composer ?? ''} maxLength={300} />
    <label className="field field-full"><span>Alternate titles <small>One per line</small></span><textarea className="text-input textarea" name="alternate_titles" defaultValue={(song?.alternate_titles ?? []).join('\n')} rows={2} /></label>
    <NotesField defaultValue={song?.notes} />
    <label className="check-field field-full"><input type="checkbox" name="is_favorite" defaultChecked={song?.is_favorite ?? false} /><span>Keep this song among favourites</span></label>
    <div className="field-full"><FormActions busy={busy} submitLabel={song ? 'Save song' : 'Add song'} onCancel={onCancel} /></div>
  </form>
}

function VersionForm({ song, version, busy, onSave, onCancel }: { song: SongRow; version?: SongVersionRow; busy: boolean; onSave: (input: VersionInput) => void; onCancel: () => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({
      song_id: song.id,
      version_name: text(form, 'version_name'),
      musical_key: optionalText(form, 'musical_key'),
      mode: optionalText(form, 'mode'),
      tempo_bpm: numberOrNull(form, 'tempo_bpm'),
      time_signature: optionalText(form, 'time_signature'),
      notes: optionalText(form, 'notes'),
      sort_order: version?.sort_order ?? 0,
    })
  }
  return <form className="form-grid" onSubmit={submit}>
    <Field label="Arrangement name" name="version_name" defaultValue={version?.version_name ?? ''} required maxLength={160} placeholder="Acoustic, live, solo piano…" />
    <SelectField label="Key" name="musical_key" defaultValue={version?.musical_key ?? ''}><option value="">Not set</option>{keys.slice(1).map((key) => <option key={key}>{key}</option>)}</SelectField>
    <Field label="Mode" name="mode" defaultValue={version?.mode ?? ''} maxLength={60} placeholder="Major, minor, Mixolydian…" />
    <Field label="Tempo (BPM)" name="tempo_bpm" type="number" defaultValue={version?.tempo_bpm ?? ''} min={20} max={300} />
    <Field label="Time signature" name="time_signature" defaultValue={version?.time_signature ?? ''} placeholder="e.g. 4/4" pattern="([1-9]|[12][0-9]|3[0-2])/([1-9]|[12][0-9]|3[0-2])" title="Enter a numerator and denominator from 1 to 32, such as 4/4." maxLength={5} />
    <NotesField defaultValue={version?.notes} />
    <div className="field-full"><FormActions busy={busy} submitLabel={version ? 'Save arrangement' : 'Add arrangement'} onCancel={onCancel} /></div>
  </form>
}

function StyleForm({ style, busy, onSave, onCancel }: { style?: KeyboardStyleRow; busy: boolean; onSave: (input: StyleInput) => void; onCancel: () => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({
      style_name: text(form, 'style_name'),
      category: optionalText(form, 'category'),
      storage_type: optionalText(form, 'storage_type'),
      location_category: optionalText(form, 'location_category'),
      folder_name: optionalText(form, 'folder_name'),
      bank_number: numberOrNull(form, 'bank_number'),
      slot_number: numberOrNull(form, 'slot_number'),
      location_details: optionalText(form, 'location_details'),
      notes: optionalText(form, 'notes'),
    })
  }
  return <form className="form-grid" onSubmit={submit}>
    <Field label="Style name" name="style_name" defaultValue={style?.style_name ?? ''} required maxLength={200} />
    <Field label="Category" name="category" defaultValue={style?.category ?? ''} maxLength={120} placeholder="Pop, worship, jazz…" />
    <Field label="Storage type" name="storage_type" defaultValue={style?.storage_type ?? ''} maxLength={120} placeholder="Keyboard, USB, expansion…" />
    <Field label="Location category" name="location_category" defaultValue={style?.location_category ?? ''} maxLength={120} placeholder="User, preset, expansion…" />
    <Field label="Folder" name="folder_name" defaultValue={style?.folder_name ?? ''} maxLength={255} />
    <Field label="Bank number" name="bank_number" type="number" defaultValue={style?.bank_number ?? ''} min={1} max={9999} />
    <Field label="Slot number" name="slot_number" type="number" defaultValue={style?.slot_number ?? ''} min={1} max={9999} />
    <Field label="Location details" name="location_details" defaultValue={style?.location_details ?? ''} placeholder="A free-text cue for finding it" />
    <NotesField defaultValue={style?.notes} />
    <div className="field-full"><FormActions busy={busy} submitLabel={style ? 'Save style' : 'Add style'} onCancel={onCancel} /></div>
  </form>
}

function LinkForm({ version, styles, existing, busy, onSave, onCancel, onCreateStyle }: { version: SongVersionRow; styles: KeyboardStyleRow[]; existing: string[]; busy: boolean; onSave: (input: AssignmentInput) => void; onCancel: () => void; onCreateStyle: () => void }) {
  const available = styles.filter((style) => !existing.includes(style.id))
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSave({
      song_version_id: version.id,
      keyboard_style_id: text(form, 'keyboard_style_id'),
      tempo_override_bpm: numberOrNull(form, 'tempo_override_bpm'),
      notes: optionalText(form, 'notes'),
      sort_order: 0,
    })
  }
  return <form className="form-grid" onSubmit={submit}>
    {available.length ? <SelectField label="Reusable keyboard style" name="keyboard_style_id" required><option value="">Choose a style</option>{available.map((style) => <option key={style.id} value={style.id}>{style.style_name}{style.folder_name ? ` · ${style.folder_name}` : ''}</option>)}</SelectField> : <p className="empty-inline field-full">Every style in your library is already attached here.</p>}
    <Field label="Tempo override (BPM)" name="tempo_override_bpm" type="number" min={20} max={300} placeholder="Use arrangement tempo" />
    <NotesField label="Notes for this use" />
    <div className="field-full link-form-actions"><button type="button" className="text-button emphasized" disabled={busy} onClick={onCreateStyle}><Plus size={15} /> Add a new style</button><FormActions busy={busy} submitLabel="Attach style" onCancel={onCancel} disabled={!available.length} /></div>
    {!available.length && <p className="field-full field-help">Create another style or close this window.</p>}
  </form>
}

export default function LibraryApp({ client, user, theme, onThemeChange, onSignOut, onPasswordRecovery }: Props) {
  const [library, setLibrary] = useState<LibrarySnapshot>(emptyLibrary)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [working, setWorking] = useState(false)
  const mutationInFlight = useRef(false)
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<View>('songs')
  const [search, setSearch] = useState('')
  const [language, setLanguage] = useState('')
  const [keyFilter, setKeyFilter] = useState('')
  const [timeFilter, setTimeFilter] = useState('')
  const [bpmMin, setBpmMin] = useState('')
  const [bpmMax, setBpmMax] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sort, setSort] = useState<'title' | 'tempo' | 'recent'>('recent')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [expandedSong, setExpandedSong] = useState<string | null>(null)
  const [songModal, setSongModal] = useState<SongModalState>(null)
  const [versionModal, setVersionModal] = useState<VersionModalState>(null)
  const [styleModal, setStyleModal] = useState<StyleModalState>(null)
  const [linkModal, setLinkModal] = useState<LinkModalState>(null)

  const refresh = useCallback(async () => {
    const snapshot = await loadLibrary(client, user.id)
    setLibrary(snapshot)
  }, [client, user.id])

  useEffect(() => {
    let active = true
    loadLibrary(client, user.id).then((snapshot) => {
      if (active) { setLibrary(snapshot); setLoadFailed(false) }
    }).catch((cause: { code?: string; message?: string }) => {
      if (active) { setError(friendlyDatabaseError(cause)); setLoadFailed(true) }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [client, user.id])

  useEffect(() => {
    if (!notice || refreshFailed) return
    const timer = window.setTimeout(() => setNotice(''), 3200)
    return () => window.clearTimeout(timer)
  }, [notice, refreshFailed])

  async function run(task: () => Promise<unknown>, success: string) {
    if (mutationInFlight.current) return false
    mutationInFlight.current = true
    setWorking(true)
    setError('')
    setRefreshFailed(false)
    try {
      await task()
      setNotice(success)
      try {
        await refresh()
      } catch {
        setNotice('Your change was saved, but the library could not be refreshed.')
        setRefreshFailed(true)
      }
      return true
    } catch (cause) {
      setError(friendlyDatabaseError(cause as { code?: string; message?: string }))
      return false
    } finally {
      mutationInFlight.current = false
      setWorking(false)
    }
  }

  async function retryRefresh() {
    if (mutationInFlight.current) return
    mutationInFlight.current = true
    setWorking(true)
    setError('')
    try {
      await refresh()
      setRefreshFailed(false)
      setNotice('Library refreshed.')
    } catch (cause) {
      setError(friendlyDatabaseError(cause as { code?: string; message?: string }))
    } finally {
      mutationInFlight.current = false
      setWorking(false)
    }
  }

  async function retryLoad() {
    setLoading(true)
    setError('')
    try {
      await refresh()
      setLoadFailed(false)
    } catch (cause) {
      setError(friendlyDatabaseError(cause as { code?: string; message?: string }))
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }

  const versionsFor = (songId: string) => library.versions.filter((version) => version.song_id === songId)
  const styleFor = (styleId: string) => library.styles.find((style) => style.id === styleId)
  const assignmentsFor = (versionId: string) => library.assignments.filter((assignment) => assignment.song_version_id === versionId)
  const assignedVersionIdsFor = (styleId: string) => new Set(library.assignments.filter((assignment) => assignment.keyboard_style_id === styleId).map((assignment) => assignment.song_version_id))
  const songForVersion = (versionId: string) => {
    const version = library.versions.find((item) => item.id === versionId)
    return library.songs.find((item) => item.id === version?.song_id)
  }
  const visibleSongs = filterAndSortSongs(library.songs, library.versions, library.assignments, library.styles, search, {
    language: language || undefined,
    musicalKey: keyFilter || undefined,
    timeSignature: timeFilter || undefined,
    bpmMin: bpmMin ? Number(bpmMin) : undefined,
    bpmMax: bpmMax ? Number(bpmMax) : undefined,
    favoritesOnly,
    sort,
  })
  const visibleStyles = library.styles.filter((style) => !search.trim() || styleSearchText(style, library.versions, library.assignments, library.songs).includes(search.trim().normalize('NFC').toLocaleLowerCase()))
    .sort((a, b) => a.style_name.localeCompare(b.style_name, undefined, { sensitivity: 'base', numeric: true }))
  const availableSignatures = Array.from(new Set(library.versions.map((version) => version.time_signature).filter((signature): signature is string => Boolean(signature)))).sort()

  const songTitle = (song: SongRow) => song.transliterated_title ? `${song.original_title} · ${song.transliterated_title}` : song.original_title

  return <main className="library-shell">
    <header className="app-header">
      <a className="wordmark" href="/" aria-label="KeyE home">KeyE<span>.</span></a>
      <nav className="primary-nav" aria-label="Library views">
        <button className={cx('nav-link', view === 'songs' && 'active')} type="button" onClick={() => setView('songs')}><Library size={16} /> Songs <span className="nav-count">{library.songs.length}</span></button>
        <button className={cx('nav-link', view === 'styles' && 'active')} type="button" onClick={() => setView('styles')}><Disc3 size={16} /> Styles <span className="nav-count">{library.styles.length}</span></button>
      </nav>
      <div className="user-tools">
        <span className="user-email" title={user.email}>{user.email}</span>
        <button className="icon-button" type="button" onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
        <button className="icon-button" type="button" onClick={onPasswordRecovery} aria-label="Change password"><CircleHelp size={17} /></button>
        <button className="signout-button" type="button" onClick={onSignOut}><LogOut size={15} /><span>Sign out</span></button>
      </div>
    </header>

    <section className="library-content">
      <div className="library-heading">
        <div><span className="eyebrow">YOUR PERSONAL SOUND LIBRARY</span><h1>{view === 'songs' ? 'The songbook' : 'Your keyboard styles'}</h1><p>{view === 'songs' ? 'Every arrangement, ready when the music starts.' : 'A well-kept home for the sounds you reach for.'}</p></div>
        <button className="button primary add-button" type="button" disabled={working} onClick={() => view === 'songs' ? setSongModal({ kind: 'create' }) : setStyleModal({ kind: 'create' })}><Plus size={17} />{view === 'songs' ? 'Add a song' : 'Add a style'}</button>
      </div>

      <div className="toolbar">
        <label className="search-box"><Search size={17} aria-hidden="true" /><span className="sr-only">Search {view}</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={view === 'songs' ? 'Search songs, versions, keys, styles…' : 'Search styles and where they are used…'} /></label>
        {view === 'songs' && <>
          <button className={cx('button filter-toggle', filtersOpen && 'selected')} type="button" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={15} />Filters</button>
          <label className="sort-select"><ArrowDownWideNarrow size={15} /><span className="sr-only">Sort songs</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="recent">Recently added</option><option value="title">Title</option><option value="tempo">Tempo</option></select></label>
        </>}
      </div>

      {view === 'songs' && filtersOpen && <div className="filter-panel">
        <label className="field"><span>Language</span><select className="text-input" value={language} onChange={(event) => setLanguage(event.target.value)}>{languages.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="field"><span>Key</span><select className="text-input" value={keyFilter} onChange={(event) => setKeyFilter(event.target.value)}><option value="">Any key</option>{keys.slice(1).map((key) => <option key={key}>{key}</option>)}</select></label>
        <label className="field"><span>Time signature</span><select className="text-input" value={timeFilter} onChange={(event) => setTimeFilter(event.target.value)}><option value="">Any meter</option>{availableSignatures.map((signature) => <option key={signature}>{signature}</option>)}</select></label>
        <label className="field"><span>Tempo range</span><span className="range-fields"><input className="text-input" type="number" aria-label="Minimum BPM" placeholder="Min" min={20} max={300} value={bpmMin} onChange={(event) => setBpmMin(event.target.value)} /><span>to</span><input className="text-input" type="number" aria-label="Maximum BPM" placeholder="Max" min={20} max={300} value={bpmMax} onChange={(event) => setBpmMax(event.target.value)} /></span></label>
        <label className="check-field filter-favorite"><input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} /><span>Favourites only</span></label>
        <button className="text-button clear-filter" type="button" onClick={() => { setLanguage(''); setKeyFilter(''); setTimeFilter(''); setBpmMin(''); setBpmMax(''); setFavoritesOnly(false) }}>Clear filters</button>
      </div>}

      {error && <div className="banner error" role="alert"><span>{error}</span><button className="text-button" type="button" onClick={() => setError('')}>Dismiss</button></div>}
      {notice && <div className="banner success" role="status"><Check size={15} /><span>{notice}</span>{refreshFailed && <button className="text-button" type="button" disabled={working} onClick={() => void retryRefresh()}>Retry refresh</button>}</div>}
      {loading ? <div className="loading-state"><LoaderCircle className="spin" size={24} /><span>Opening your library…</span></div> : loadFailed ? <div className="empty-state"><span className="eyebrow">CONNECTION INTERRUPTED</span><h2>Your library didn’t open.</h2><p>Check your connection or Supabase configuration, then try again.</p><button className="button secondary" type="button" onClick={() => void retryLoad()}>Try again</button></div> : view === 'songs' ? (
        visibleSongs.length ? <div className="song-list">{visibleSongs.map((song, index) => {
          const versions = versionsFor(song.id)
          const expanded = expandedSong === song.id
          return <article className={cx('song-card', expanded && 'expanded')} key={song.id} style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}>
            <div className="song-card-main">
              <button className="song-open" type="button" onClick={() => setExpandedSong(expanded ? null : song.id)} aria-expanded={expanded}>
                <span className="song-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="song-title-block"><strong>{song.original_title}</strong><span className="song-subtitle">{[song.transliterated_title, song.artist_composer, languages.find((item) => item.value === song.language)?.label].filter(Boolean).join(' · ')}</span></span>
                <span className="song-meta">{versions.length} {versions.length === 1 ? 'arrangement' : 'arrangements'}</span>
                {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
              </button>
              <button className={cx('favorite-button', song.is_favorite && 'is-favorite')} type="button" disabled={working} aria-label={song.is_favorite ? 'Remove from favourites' : 'Add to favourites'} onClick={() => void run(async () => { const { error: updateError } = await client.from('songs').update({ is_favorite: !song.is_favorite }).eq('id', song.id).eq('owner_id', user.id); if (updateError) throw updateError }, song.is_favorite ? 'Removed from favourites' : 'Added to favourites')}><Heart size={17} fill={song.is_favorite ? 'currentColor' : 'none'} /></button>
              <button className="icon-button" type="button" disabled={working} aria-label={`Edit ${song.original_title}`} onClick={() => setSongModal({ kind: 'edit', song })}><Pencil size={15} /></button>
              <button className="icon-button danger-hover" type="button" disabled={working} aria-label={`Delete ${song.original_title}`} onClick={() => { if (window.confirm(`Delete “${song.original_title}” and its arrangements?`)) void run(() => deleteSong(client, user.id, song.id), 'Song deleted') }}><Trash2 size={15} /></button>
            </div>
            {expanded && <div className="song-details">
              <div className="song-detail-toolbar"><div className="alternate-titles">{song.alternate_titles.map((title) => <span className="tag" key={title}>{title}</span>)}</div><button className="text-button emphasized" type="button" disabled={working} onClick={() => setVersionModal({ song })}><Plus size={15} /> Add arrangement</button></div>
              {song.notes && <p className="song-notes">{song.notes}</p>}
              {!versions.length ? <p className="empty-inline">No arrangements yet. Add one to capture its key, tempo and styles.</p> : versions.map((version) => {
                const assignments = assignmentsFor(version.id)
                return <div className="version-row" key={version.id}>
                  <div className="version-main"><div className="version-name"><ListMusic size={15} /><strong>{version.version_name}</strong></div><div className="chip-row">{version.musical_key && <span className="value-chip">{version.musical_key} {version.mode ?? ''}</span>}{version.tempo_bpm && <span className="value-chip">{version.tempo_bpm} BPM</span>}{version.time_signature && <span className="value-chip">{version.time_signature}</span>}</div>
                    {!!assignments.length && <div className="assigned-styles">{assignments.map((assignment) => {
                      const style = styleFor(assignment.keyboard_style_id)
                      if (!style) return null
                      return <span className="style-chip" key={assignment.id}><Disc3 size={13} /><span>{style.style_name}</span>{assignment.tempo_override_bpm && <small>{assignment.tempo_override_bpm} BPM</small>}<button type="button" disabled={working} aria-label={`Remove ${style.style_name} from ${version.version_name}`} onClick={() => void run(() => deleteAssignment(client, user.id, assignment.id), 'Style detached')}><X size={13} /></button></span>
                    })}</div>}
                    {version.notes && <p className="version-notes">{version.notes}</p>}
                  </div><div className="version-actions"><button className="text-button" type="button" disabled={working} onClick={() => setLinkModal({ version, existing: assignments.map((assignment) => assignment.keyboard_style_id) })}><Plus size={14} /> Style</button><button className="icon-button" type="button" disabled={working} aria-label={`Edit ${version.version_name}`} onClick={() => setVersionModal({ song, version })}><Pencil size={14} /></button><button className="icon-button danger-hover" type="button" disabled={working} aria-label={`Delete ${version.version_name}`} onClick={() => { if (window.confirm(`Delete the “${version.version_name}” arrangement?`)) void run(() => deleteVersion(client, user.id, version.id), 'Arrangement deleted') }}><Trash2 size={14} /></button></div>
                </div>
              })}
            </div>}
          </article>
        })}</div> : <EmptyState kind="songs" searching={Boolean(search || language || keyFilter || timeFilter || bpmMin || bpmMax || favoritesOnly)} disabled={working} onCreate={() => setSongModal({ kind: 'create' })} />
      ) : visibleStyles.length ? <div className="style-grid">{visibleStyles.map((style, index) => {
        const useIds = assignedVersionIdsFor(style.id)
        const usages = library.versions.filter((version) => useIds.has(version.id)).map((version) => ({ version, song: songForVersion(version.id) })).filter((item): item is { version: SongVersionRow; song: SongRow } => Boolean(item.song))
        return <article className="style-card" key={style.id} style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}>
          <div className="style-card-top"><span className="style-icon"><Disc3 size={19} /></span><div className="style-card-actions"><button className="icon-button" type="button" disabled={working} aria-label={`Edit ${style.style_name}`} onClick={() => setStyleModal({ kind: 'edit', style })}><Pencil size={15} /></button><button className="icon-button danger-hover" type="button" disabled={working} aria-label={`Delete ${style.style_name}`} onClick={() => { if (window.confirm(`Delete “${style.style_name}”? It will be detached from all arrangements.`)) void run(() => deleteStyle(client, user.id, style.id), 'Style deleted') }}><Trash2 size={15} /></button></div></div>
          <h2>{style.style_name}</h2><p className="style-category">{[style.category, style.storage_type].filter(Boolean).join(' · ') || 'Uncategorized style'}</p>
          <div className="location-block"><span className="eyebrow">LOCATION</span><strong>{[style.location_category, style.folder_name, style.bank_number && `Bank ${style.bank_number}`, style.slot_number && `Slot ${style.slot_number}`].filter(Boolean).join(' / ') || 'No folder or bank details'}</strong>{style.location_details && <span>{style.location_details}</span>}</div>
          {style.notes && <p className="style-notes">{style.notes}</p>}
          <div className="usage-block"><span className="eyebrow">USED IN {usages.length} {usages.length === 1 ? 'ARRANGEMENT' : 'ARRANGEMENTS'}</span>{usages.length ? <ul>{usages.map(({ song, version }) => <li key={version.id}><Music2 size={13} /><span>{songTitle(song)}</span><small>{version.version_name}</small></li>)}</ul> : <p>Not attached to an arrangement yet.</p>}</div>
        </article>
      })}</div> : <EmptyState kind="styles" searching={Boolean(search)} disabled={working} onCreate={() => setStyleModal({ kind: 'create' })} />}
    </section>
    <footer className="app-footer"><span>YOUR SONGS. YOUR SOUND. YOUR LIBRARY.</span><span>{user.email}</span></footer>

    {songModal && <Modal title={songModal.kind === 'edit' ? 'Edit song details' : 'Add a song'} onClose={() => setSongModal(null)}><SongForm song={songModal.kind === 'edit' ? songModal.song : undefined} busy={working} onCancel={() => setSongModal(null)} onSave={(input) => void run(() => saveSong(client, user.id, input, songModal.kind === 'edit' ? songModal.song.id : undefined), songModal.kind === 'edit' ? 'Song updated' : 'Song added').then((done) => { if (done) setSongModal(null) })} /></Modal>}
    {versionModal && <Modal title={versionModal.version ? 'Edit arrangement' : 'Add an arrangement'} onClose={() => setVersionModal(null)}><p className="modal-context">For <strong>{versionModal.song.original_title}</strong></p><VersionForm song={versionModal.song} version={versionModal.version} busy={working} onCancel={() => setVersionModal(null)} onSave={(input) => void run(() => saveVersion(client, user.id, input, versionModal.version?.id), versionModal.version ? 'Arrangement updated' : 'Arrangement added').then((done) => { if (done) setVersionModal(null) })} /></Modal>}
    {styleModal && <Modal title={styleModal.kind === 'edit' ? 'Edit keyboard style' : 'Add a keyboard style'} onClose={() => setStyleModal(null)}><StyleForm style={styleModal.kind === 'edit' ? styleModal.style : undefined} busy={working} onCancel={() => setStyleModal(null)} onSave={(input) => void run(() => saveStyle(client, user.id, input, styleModal.kind === 'edit' ? styleModal.style.id : undefined), styleModal.kind === 'edit' ? 'Style updated' : 'Style added').then((done) => { if (done) setStyleModal(null) })} /></Modal>}
    {linkModal && <Modal title="Attach a style" onClose={() => setLinkModal(null)}><p className="modal-context">For <strong>{linkModal.version.version_name}</strong></p><LinkForm version={linkModal.version} styles={library.styles} existing={linkModal.existing} busy={working} onCancel={() => setLinkModal(null)} onCreateStyle={() => { setLinkModal(null); setStyleModal({ kind: 'create' }) }} onSave={(input) => void run(() => saveAssignment(client, input), 'Style attached').then((done) => { if (done) setLinkModal(null) })} /></Modal>}
  </main>
}

function EmptyState({ kind, searching, disabled, onCreate }: { kind: View; searching: boolean; disabled: boolean; onCreate: () => void }) {
  return <div className="empty-state"><span className="empty-illustration">{kind === 'songs' ? <Library size={25} /> : <Disc3 size={25} />}</span><span className="eyebrow">{searching ? 'NO MATCHES' : 'A FRESH PAGE'}</span><h2>{searching ? 'Nothing in this key.' : kind === 'songs' ? 'Start with a song.' : 'Save a sound you love.'}</h2><p>{searching ? 'Try a different title, note, location or filter.' : kind === 'songs' ? 'Add a song, then collect the arrangements and styles you play it with.' : 'Your styles will be ready to link to any arrangement.'}</p>{!searching && <button className="button secondary" type="button" disabled={disabled} onClick={onCreate}><Plus size={15} />{kind === 'songs' ? 'Add a song' : 'Add a style'}</button>}</div>
}
