import { useW } from '../lib/ctx'
import type { Project } from '../lib/types'
import { toggleSidebarSmart } from '../lib/layout'
import { useUpdater } from '../lib/update'
import { Ic, Logo } from './ui'

function ProjectItem({ p }: { p: Project }) {
  const w = useW()
  const { scope, data, openCounts } = w
  const open = !!w.expanded[p.id]
  const ds = data.domains.filter((d) => d.project_id === p.id)
  const own = w.isOwner(p)
  return (
    <div>
      <div className={`nav-item proj${scope.p === p.id && !scope.d ? ' active' : ''}`}>
        <button type="button" className="chev" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${p.name}`} onClick={() => w.toggleExpanded(p.id)}>
          <Ic n={open ? 'down' : 'right'} />
        </button>
        <button type="button" className="nm" onClick={() => w.go(p.id)}>{p.name}</button>
        <span className="cnt">{openCounts.byProject[p.id] ?? 0}</span>
        <span className="acts">
          <button type="button" title="Add task" aria-label={`Add task to ${p.name}`} onClick={() => w.openModal({ kind: 'task', projectId: p.id })}>
            <Ic n="addtask" s={13} />
          </button>
          <button type="button" title="Add domain" aria-label={`Add domain to ${p.name}`} onClick={() => w.openModal({ kind: 'domain', projectId: p.id })}>
            <Ic n="plus" s={13} />
          </button>
          {own && (
            <>
              <button type="button" title="People" aria-label={`People on ${p.name}`} onClick={() => w.openModal({ kind: 'members', projectId: p.id })}>
                <Ic n="users" s={13} />
              </button>
              <button type="button" title="Rename" aria-label={`Rename ${p.name}`} onClick={() => w.openModal({ kind: 'rename', what: 'p', id: p.id })}>
                <Ic n="edit" s={13} />
              </button>
              <button type="button" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => w.confirmDelete('p', p.id)}>
                <Ic n="trash" s={13} />
              </button>
            </>
          )}
        </span>
      </div>
      {open &&
        ds.map((d) => (
          <div key={d.id} className={`nav-item dom${scope.d === d.id ? ' active' : ''}`}>
            <button type="button" className="nm" onClick={() => w.go(null, d.id)}>{d.name}</button>
            <span className="cnt">{openCounts.byDomain[d.id] ?? 0}</span>
            <span className="acts">
              <button type="button" title="Add task" aria-label={`Add task to ${d.name}`} onClick={() => w.openModal({ kind: 'task', domainId: d.id })}>
                <Ic n="addtask" s={13} />
              </button>
              {(own || p.is_personal) && (
                <>
                <button type="button" title="Rename" aria-label={`Rename ${d.name}`} onClick={() => w.openModal({ kind: 'rename', what: 'd', id: d.id })}>
                  <Ic n="edit" s={13} />
                </button>
                <button type="button" title="Delete" aria-label={`Delete ${d.name}`} onClick={() => w.confirmDelete('d', d.id)}>
                  <Ic n="trash" s={13} />
                </button>
                </>
              )}
            </span>
          </div>
        ))}
      {open && !ds.length && <div className="nav-empty">No domains yet</div>}
    </div>
  )
}

export function Sidebar() {
  const w = useW()
  const { scope } = w
  const up = useUpdater(w.toast)
  return (
    <aside className="sidebar" id="sidebar">
      <button type="button" className="brand" onClick={() => w.go()} aria-label="Task Nook, go to all tasks">
        <Logo />
        <span>Task Nook</span>
      </button>
      <button type="button" className="iconbtn sbclose" aria-label="Hide the sidebar" title="Hide the sidebar" onClick={() => toggleSidebarSmart(w.toggleSidebar)}>
        <Ic n="panelclose" s={16} />
      </button>
      {w.personal && (
        <>
          <div className="sidehead">Personal</div>
          <nav className="nav pers" aria-label="Personal">
            <ProjectItem p={w.personal} />
          </nav>
        </>
      )}
      <div className="sidehead sec">Projects</div>
      <nav className="nav" aria-label="Projects">
        {w.shared.map((p) => (
          <ProjectItem key={p.id} p={p} />
        ))}
        {!w.shared.length && (
          <div className="nav-empty" style={{ marginLeft: 10 }}>
            No shared projects yet
          </div>
        )}
      </nav>
      <div className="side-add">
        <button type="button" className="soft" onClick={() => w.openModal({ kind: 'project' })}>
          <Ic n="plus" />
          Project
        </button>
        <button type="button" className="soft" onClick={() => w.openModal({ kind: 'domain', projectId: scope.p ?? undefined })}>
          <Ic n="plus" />
          Domain
        </button>
      </div>
      <div className="side-foot">
        <div className="themerow">
          <span>Theme</span>
          <button type="button" className="iconbtn" aria-label="Switch theme" onClick={w.toggleTheme}>
            <Ic n={w.theme === 'dark' ? 'sun' : 'moon'} s={16} />
          </button>
        </div>
        <button type="button" className={`updbtn${up.available ? ' new' : ''}`} onClick={() => void up.onClick()} disabled={up.busy}>
          <Ic n="refresh" s={13} />
          {up.busy ? 'Checking…' : up.available ? 'Update available' : 'Update'}
        </button>
        <div className="who">
          <span title={w.session.user.email ?? ''}>{w.session.user.email}</span>
          <button type="button" className="iconbtn" style={{ width: 22, height: 22 }} aria-label="Sign out" title="Sign out" onClick={w.signOut}>
            <Ic n="logout" s={13} />
          </button>
        </div>
      </div>
    </aside>
  )
}
