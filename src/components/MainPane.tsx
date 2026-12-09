import { useW } from '../lib/ctx'
import { toggleSidebarSmart } from '../lib/layout'
import { STATUSES } from '../lib/types'
import { TaskRow } from './Rows'
import { NoteBtn } from './Notes'
import { Avatar, Ic } from './ui'

function Crumbs() {
  const w = useW()
  const { scope } = w
  const crumbs: { label: string; p: string | null; d: string | null }[] = [{ label: 'All Tasks', p: null, d: null }]
  const p = scope.p ? w.proj(scope.p) : undefined
  const d = scope.d ? w.dom(scope.d) : undefined
  if (p) crumbs.push({ label: p.name, p: p.id, d: null })
  if (d) crumbs.push({ label: d.name, p: scope.p, d: d.id })
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1
        return (
          <span key={`${c.p}-${c.d}`} style={{ display: 'contents' }}>
            {i > 0 && <span className="sep">/</span>}
            <button type="button" className={last ? 'cur' : undefined} aria-current={last ? 'page' : undefined} onClick={() => w.go(c.p, c.d)}>
              {c.label}
            </button>
          </span>
        )
      })}
    </nav>
  )
}

function Toolbar() {
  const w = useW()
  const { scope } = w
  const p = scope.p ? w.proj(scope.p) : undefined
  const d = scope.d ? w.dom(scope.d) : undefined
  const place = d ? d.name : p ? p.name : 'everything'
  const pids = p ? [p.id] : w.data.projects.map((x) => x.id)
  const ids = new Set(pids.flatMap((id) => w.memberIds(id)))
  const assignees = w.data.profiles.filter((u) => ids.has(u.id))
  return (
    <div className="toolbar">
      <div className="search">
        <Ic n="search" />
        <input type="search" placeholder={`Search ${place}`} aria-label="Search" value={w.q} onChange={(e) => w.setQ(e.target.value)} />
      </div>
      {!scope.p && (
        <select aria-label="Filter by project" value={w.fProject} onChange={(e) => w.setFProject(e.target.value)}>
          <option value="all">All projects</option>
          {w.data.projects.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      )}
      {scope.p && !scope.d && (
        <select aria-label="Filter by domain" value={w.fDomain} onChange={(e) => w.setFDomain(e.target.value)}>
          <option value="all">All domains</option>
          <option value="none">No domain</option>
          {w.data.domains.filter((x) => x.project_id === scope.p).map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      )}
      <select aria-label="Filter by assignee" value={w.fAssignee} onChange={(e) => w.setFAssignee(e.target.value)}>
        <option value="all">All assignees</option>
        <option value="me">Me</option>
        {assignees.filter((u) => u.id !== w.me).map((u) => (
          <option key={u.id} value={u.id}>{u.name}</option>
        ))}
        <option value="none">Unassigned</option>
      </select>
      <select aria-label="Filter by status" value={w.fStatus} onChange={(e) => w.setFStatus(e.target.value)}>
        <option value="all">All statuses</option>
        {STATUSES.map(([k, l]) => (
          <option key={k} value={k}>{l}</option>
        ))}
      </select>
      <div className="toggle">
        <button type="button" className="switch" role="switch" aria-checked={w.showDone} aria-label="Show done" onClick={w.toggleShowDone}>
          <i />
        </button>
        <span>Show done</span>
      </div>
    </div>
  )
}

function List() {
  const w = useW()
  const { scope } = w
  if (!w.loaded) {
    return (
      <div className="list">
        {w.loadError ? (
          <div className="empty">
            <p>Couldn’t load your tasks</p>
            <p className="sm">{w.loadError}</p>
            <button type="button" className="btn ghost" onClick={() => void w.reload()}>Try again</button>
          </div>
        ) : (
          <div className="empty loading">Loading…</div>
        )}
      </div>
    )
  }
  if (!w.groups.length) {
    const filtered = w.q.trim() || w.fStatus !== 'all' || w.fProject !== 'all' || w.fDomain !== 'all' || w.fAssignee !== 'all'
    const noProjects = w.data.projects.length === 0
    return (
      <div className="list">
        <div className="empty">
          <Ic n="inbox" s={26} />
          <p>{noProjects ? 'Welcome to Task Nook' : filtered ? 'No tasks match' : 'No tasks here yet'}</p>
          <p className="sm">
            {noProjects
              ? 'Start with a project, then add domains and tasks inside it.'
              : filtered
                ? 'Try clearing the search or filters.'
                : !w.showDone && w.data.tasks.some((t) => t.status === 'done')
                  ? 'Completed tasks are hidden. Turn on “Show done” to see them.'
                  : 'Use “+ Task” to add one.'}
          </p>
          {noProjects && (
            <button type="button" className="btn primary" onClick={() => w.openModal({ kind: 'project' })}>
              <Ic n="plus" />
              New project
            </button>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="list">
      {w.groups.map((g) => (
        <section className="group" key={g.domain?.id ?? `p-${g.project.id}`}>
          {!scope.d && (
            <div className="ghead">
              {!scope.p && (
                <>
                  <button type="button" className="gl pj" onClick={() => w.go(g.project.id)}>{g.project.name}</button>
                  {g.domain && <span>·</span>}
                </>
              )}
              {g.domain ? (
                <button type="button" className="gl" onClick={() => w.go(null, g.domain!.id)}>{g.domain.name}</button>
              ) : scope.p ? (
                <span className="gl" style={{ cursor: 'default' }}>No domain</span>
              ) : null}
              <button
                type="button"
                className="notebtn"
                title="Add a task here"
                aria-label="Add a task here"
                onClick={() => w.openModal({ kind: 'task', domainId: g.domain?.id, projectId: g.project.id })}
              >
                <Ic n="addtask" s={14} />
              </button>
              <NoteBtn scopeId={g.domain?.id ?? g.project.id} projectId={g.project.id} name={g.domain?.name ?? g.project.name} />
            </div>
          )}
          {g.tasks.map((t) => (
            <TaskRow key={t.id} t={t} />
          ))}
        </section>
      ))}
    </div>
  )
}

function TopTools() {
  const w = useW()
  const p = w.scope.p ? w.proj(w.scope.p) : undefined
  if (!p) return null
  const ids = w.memberIds(p.id)
  const owner = w.isOwner(p)
  return (
    <>
      {!p.is_personal && (
        <button
          type="button"
          className="avstack"
          title={owner ? 'Manage who is on this project' : 'Who is on this project'}
          aria-label={`${owner ? 'Manage who is on this project' : 'Who is on this project'} (${ids.length} people)`}
          onClick={() => w.openModal({ kind: 'members', projectId: p.id })}
        >
          {ids.map((id) => (
            <Avatar key={id} name={w.person(id)?.name} color={w.colorOf(id)} />
          ))}
          {owner && <span className="av plus">+</span>}
        </button>
      )}
      {w.scope.d && <NoteBtn scopeId={w.scope.d} projectId={p.id} name={w.dom(w.scope.d)?.name ?? p.name} />}
    </>
  )
}

export function MainPane() {
  const w = useW()
  return (
    <main className="main">
      <header className="top">
        <button type="button" className="iconbtn menu" aria-label="Show or hide the sidebar" title="Show or hide the sidebar" onClick={() => toggleSidebarSmart(w.toggleSidebar)}>
          <Ic n="menu" s={16} />
        </button>
        <Crumbs />
        <span className="count">{w.total ? `${w.total} task${w.total > 1 ? 's' : ''}` : ''}</span>
        <TopTools />
        <button type="button" className="btn primary" onClick={() => w.openModal({ kind: 'task', domainId: w.scope.d ?? undefined })}>
          <Ic n="plus" />
          Task
        </button>
      </header>
      {!w.online && (
        <div className="offline" role="status">
          <Ic n="wifioff" />
          You’re offline. You can look around, but changes can’t be saved until you reconnect.
        </div>
      )}
      <Toolbar />
      <List />
    </main>
  )
}
