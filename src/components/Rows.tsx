import { useW } from '../lib/ctx'
import type { Subtask, Task } from '../lib/types'
import { Avatar, Badge, Checkbox, Ic, rowKey } from './ui'

function Meta({ item }: { item: { waiting_on: string; notes: string } }) {
  const w = item.waiting_on.trim()
  const n = item.notes.trim().split('\n')[0]
  if (!w && !n) return null
  return (
    <span className="meta">
      {w && (
        <span className="mw" title={`Waiting on: ${w}`}>
          <Ic n="clock" />
          {w}
        </span>
      )}
      {n && (
        <span className="mn" title="Notes">
          {n}
        </span>
      )}
    </span>
  )
}

export function SubRow({ s }: { s: Subtask }) {
  const w = useW()
  const open = () => w.openItem({ type: 'sub', id: s.id })
  const isSel = w.sel?.id === s.id
  return (
    <div
      className={`row sub${isSel ? ' sel' : ''}${s.status === 'done' ? ' done' : ''}`}
      tabIndex={0}
      role="button"
      onClick={open}
      onKeyDown={rowKey(open, { done: () => w.toggleDone({ type: 'sub', id: s.id }) })}
    >
      <Checkbox
        checked={s.status === 'done'}
        label={`Mark “${s.title}” done`}
        onToggle={() => w.toggleDone({ type: 'sub', id: s.id })}
      />
      <span className="tcol">
        <span className="ttl">{s.title}</span>
        <Meta item={s} />
      </span>
      <Badge status={s.status} sel={{ type: 'sub', id: s.id }} />
    </div>
  )
}

export function TaskRow({ t }: { t: Task }) {
  const w = useW()
  const subs = w.subsOf(t.id)
  const vis = w.visibleSubs(t)
  const done = subs.filter((s) => s.status === 'done').length
  const col = !!w.collapsed[t.id]
  const isSel = w.sel?.id === t.id
  const open = () => w.openItem({ type: 'task', id: t.id })
  return (
    <>
      <div
        className={`row${isSel ? ' sel' : ''}${t.status === 'done' ? ' done' : ''}`}
        tabIndex={0}
        role="button"
        onClick={open}
        onKeyDown={rowKey(open, { done: () => w.toggleDone({ type: 'task', id: t.id }), collapse: (c) => { if (vis.length && c !== col) w.toggleCollapsed(t.id) } })}
      >
        <button
          type="button"
          className={`chv${vis.length ? '' : ' none'}`}
          tabIndex={vis.length ? 0 : -1}
          aria-label={`${col ? 'Expand' : 'Collapse'} subtasks`}
          aria-expanded={!col}
          onClick={(e) => {
            e.stopPropagation()
            w.toggleCollapsed(t.id)
          }}
        >
          <Ic n={col ? 'right' : 'down'} s={13} />
        </button>
        <Checkbox
          checked={t.status === 'done'}
          label={`Mark “${t.title}” done`}
          onToggle={() => w.toggleDone({ type: 'task', id: t.id })}
        />
        <span className="tcol">
          <span className="ttl">{t.title}</span>
          <Meta item={t} />
        </span>
        {subs.length > 0 && (
          <span className="prog" title="Subtasks done">
            {done}/{subs.length}
          </span>
        )}
        <button
          type="button"
          className="addsub"
          title="Add subtask"
          aria-label="Add subtask"
          onClick={(e) => {
            e.stopPropagation()
            w.openModal({ kind: 'sub', taskId: t.id })
          }}
        >
          <Ic n="plus" s={13} />
        </button>
        <Avatar name={w.person(t.assignee_id)?.name} color={w.colorOf(t.assignee_id)} />
        <Badge status={t.status} sel={{ type: 'task', id: t.id }} />
      </div>
      {vis.length > 0 && !col && (
        <div className="subs">
          {vis.map((s) => (
            <SubRow key={s.id} s={s} />
          ))}
        </div>
      )}
    </>
  )
}
