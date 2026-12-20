import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight, Box, CircleCheck, Clock3, History, LayoutGrid, List, LogOut,
  Package, PackageOpen, Plus, RefreshCw, RotateCcw, Search, SlidersHorizontal,
} from 'lucide-react';
import { CATEGORIES, filterGear, stateOf, today } from '../shared/desk.js';
import { Alert, Brand } from './controls.jsx';
import { Equipment, EquipmentDialog, labels, Record } from './Equipment.jsx';

const tabs = { Inventory: Box, Loans: ArrowLeftRight, History };
const metrics = { all: Package, available: CircleCheck, out: ArrowLeftRight, overdue: Clock3 };
const defaults = { search: '', category: '', sort: 'tag', status: 'all' };
const notices = { add: 'Equipment added', edit: 'Changes saved', remove: 'Equipment deleted', out: 'Checked out', back: 'Return recorded' };

function Navigation({ manager, tab, navigate, signOut, reset }) {
  const initials = manager.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return <header><div className="wrap header">
    <Brand/>
    <nav aria-label="Desk">
      {Object.entries(tabs).map(([name, Icon]) => <button key={name} onClick={() => navigate(name)}
        aria-current={tab === name ? 'page' : undefined}><Icon/>{name}</button>)}
    </nav>
    <div className="profile">
      <span className="avatar">{initials}</span><strong>{manager.name}</strong>
      {reset ? <button className="secondary" onClick={reset}><RotateCcw/>Reset demo</button> :
        <button className="icon" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut/></button>}
    </div>
  </div></header>;
}

function Totals({ items, day, status, change }) {
  const counts = { all: items.length, available: 0, out: 0, overdue: 0 };
  for (const item of items) counts[stateOf(item, day)]++;
  return <div className="totals" role="group" aria-label="Filter by availability">
    {Object.entries(metrics).map(([key, Icon]) => <button key={key} className={key}
      onClick={() => change({ status: status === key ? 'all' : key })} aria-pressed={status === key}>
      <span className="metricIcon"><Icon/></span>
      <span>{labels[key]}<b>{counts[key]}</b></span>
    </button>)}
  </div>;
}

function Toolbar({ filters, change, grid, setGrid, tab, refresh }) {
  return <div className="toolbar">
    <label className="search"><Search/>
      <input aria-label="Search" type="search" placeholder="Search gear, tag or borrower" value={filters.search}
        onChange={e => change({ search: e.target.value })}/>
    </label>
    <label className="select"><SlidersHorizontal/><select aria-label="Category" value={filters.category}
      onChange={e => change({ category: e.target.value })}>
      <option value="">All categories</option>
      {CATEGORIES.map(kind => <option key={kind}>{kind}</option>)}
    </select></label>
    {tab === 'Inventory' && <>
      <select aria-label="Sort by" value={filters.sort} onChange={e => change({ sort: e.target.value })}>
        <option value="tag">Asset tag</option><option value="name">Name A–Z</option><option value="due">Due date</option>
      </select>
      <div className="toggle">
        <button className="icon" aria-label="Grid view" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid/></button>
        <button className="icon" aria-label="List view" aria-pressed={!grid} onClick={() => setGrid(false)}><List/></button>
      </div>
    </>}
    <button className="icon secondary" title="Refresh inventory" aria-label="Refresh inventory" onClick={refresh}><RefreshCw/></button>
  </div>;
}

function historyRows(items, filters) {
  const search = filters.search.toLowerCase().trim();
  return items.filter(item => !filters.category || item.category === filters.category)
    .flatMap(item => item.history.map(entry => ({ item, entry })))
    .filter(({ item, entry }) => [item.name, item.tag, item.location, entry.borrower].some(value => value.toLowerCase().includes(search)))
    .sort((a, b) => b.entry.returnedAt.localeCompare(a.entry.returnedAt));
}

function updateRequest({ mode, item }, body) {
  const path = '/assets/' + item?.id;
  switch (mode) {
    case 'add': return ['/assets', { method: 'POST', body }];
    case 'edit': return [path, { method: 'PUT', body }];
    case 'remove': return [path, { method: 'DELETE', body }];
    case 'out': return [path + '/loans', { method: 'POST', body }];
    case 'back': return [path + '/loans/' + item.loan.loanId + '/return', { method: 'POST', body: {} }];
    default: throw new Error('Unknown action');
  }
}

export function Desk({ api, manager, leave, reset }) {
  const [items, setItems] = useState(null);
  const [day, setDay] = useState(today);
  const [tab, setTab] = useState('Inventory');
  const [grid, setGrid] = useState(true);
  const [filters, setFilters] = useState(defaults);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const read = useRef(null);

  const refresh = useCallback(async () => {
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    setError('');
    setDay(today());
    try {
      const rows = await api('/assets', { signal: controller.signal });
      if (!controller.signal.aborted) setItems(rows);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err.status === 401) leave(true);
      else setError(err.message);
    }
  }, [api, leave]);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => setDay(today()), 30000);
    return () => { clearInterval(timer); read.current?.abort(); };
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3300);
    return () => clearTimeout(timer);
  }, [notice]);

  function navigate(name) {
    setTab(name);
    setFilters(defaults);
  }
  const open = (mode, item) => setModal({ mode, item });
  const close = () => setModal(null);
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
      leave(false);
    } catch (err) { setError(err.message); }
  }

  async function save(body) {
    const { mode, item } = modal;
    try {
      const saved = await api(...updateRequest(modal, body));
      read.current?.abort();
      setItems(rows => mode === 'add' ? [...rows, saved] : mode === 'remove' ?
        rows.filter(row => row.id !== item.id) : rows.map(row => row.id === item.id ? saved : row));
      if (mode === 'add') navigate('Inventory');
      setDay(today());
      setNotice(notices[mode] + ' · ' + (saved ?? item).tag);
      close();
    } catch (err) {
      if (err.status === 401) leave(true);
      else if ([404, 409].includes(err.status) || !err.status) await refresh();
      throw err;
    }
  }

  const inventory = tab === 'Inventory';
  const compact = !inventory || !grid;
  const history = tab === 'History';
  const rows = history ? historyRows(items || [], filters) : filterGear(
    inventory ? items || [] : (items || []).filter(item => item.loan),
    inventory ? filters : { ...filters, sort: 'due' }, day,
  );
  const filtered = filters.category || filters.search || filters.status !== 'all';
  const descriptions = {
    Inventory: 'Manage equipment, checkouts and returns.',
    Loans: 'Active loans, ordered by due date. All dates use India time.',
    History: 'Returned loans, most recent first. Up to 25 per item.',
  };
  return <>
    {reset && <div className="demoNote">Interactive demo · Sample data resets on reload</div>}
    <Navigation {...{ manager, tab, navigate, signOut, reset }}/>
    <main className="wrap desk">
      <div className="heading">
        <div><h1>{tab}</h1><p>{descriptions[tab]}</p></div>
        {inventory && <button className="primary" disabled={!items} onClick={() => open('add')}><Plus/>Add equipment</button>}
      </div>
      {error && <div className="retry"><Alert>{error}</Alert><button className="secondary" onClick={refresh}>Retry</button></div>}
      {!items ? !error && <p role="status">Loading equipment…</p> : <>
        {inventory && <Totals {...{ items, day, status: filters.status }} change={values => setFilters({ ...filters, ...values })}/>}
        <Toolbar {...{ filters, grid, setGrid, tab, refresh }} change={values => setFilters({ ...filters, ...values })}/>
        {rows.length ? <div className={compact ? 'rows' : 'grid'}>
          {history ? rows.map(row => <Record key={row.entry.loanId} {...row} open={open}/>) :
            rows.map(item => <Equipment key={item.id} {...{ item, day, open, compact }}/>)}
        </div> : <div className="empty">
          <PackageOpen size={36}/>
          <h2>{filtered ? 'No matches' : inventory ? 'Your shelves are empty' : history ? 'No returns yet' : 'No active loans'}</h2>
          {filtered ? <button className="link" onClick={() => setFilters(defaults)}>Clear filters</button> :
            inventory ? <p>Use Add equipment to register your first item.</p> :
              <button className="link" onClick={() => navigate('Inventory')}>Go to inventory</button>}
        </div>}
      </>}
    </main>
    {notice && <div className="notice" role="status"><CircleCheck/>{notice}</div>}
    {modal && <EquipmentDialog key={modal.mode} {...modal} {...{ day, open, save, close }}
      current={items.find(row => row.id === modal.item?.id)}/>}
  </>;
}
