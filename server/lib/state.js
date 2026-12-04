'use strict';
// What the server keeps in memory (school-sized: thousands of rows), loaded once at start and written through to
// Postgres. Nothing here reads the database per message: that is what keeps the egress bill near zero.
class State {
  constructor(db, log) {
    this.db = db; this.log = log || console.log;
    this.accts = new Map();      // userId -> account row
    this.byName = new Map();     // lower(name) -> userId
    this.docs = new Map();       // kind -> Map(id -> value)
    this.wq = Promise.resolve(); // writes go out one after another, in order
    this.egress = { total: 0, calls: 0, q: new Map(), since: Date.now() };
  }
  async load() {
    for (const a of await this.db.all('SELECT * FROM grapevine.accounts')) this._putAcct(a);
    for (const r of await this.db.all('SELECT kind, id, v FROM grapevine.docs')) this.kind(r.kind).set(r.id, r.v);
  }
  _putAcct(a) { this.accts.set(a.user_id, a); this.byName.set(String(a.name).toLowerCase(), a.user_id); }
  acct(uid) { return this.accts.get(uid) || null; }
  byname(name) { const u = this.byName.get(String(name || '').trim().toLowerCase()); return u ? this.accts.get(u) : null; }
  // players who have not moved yet keep the name the old server showed on its boards ('ghost', from the shared import)
  nameOf(uid) { const a = this.accts.get(uid); if (a) return a.name; const g = this.get('ghost', uid); return g && g.n ? String(g.n) : ''; }

  // account changes: memory now, database in the background (in order)
  setAcct(uid, fields) {
    const a = this.accts.get(uid); if (!a) return null;
    if (fields.name && fields.name !== a.name) { this.byName.delete(String(a.name).toLowerCase()); this.byName.set(String(fields.name).toLowerCase(), uid); }
    Object.assign(a, fields);
    const cols = Object.keys(fields), vals = cols.map((c) => fields[c]);
    const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
    this.write(`UPDATE grapevine.accounts SET ${sets} WHERE user_id = $1`, [uid, ...vals]);
    return a;
  }
  async addAcct(row) {
    const cols = Object.keys(row);
    const a = await this.db.one(`INSERT INTO grapevine.accounts (${cols.join(',')}) VALUES (${cols.map((c, i) => '$' + (i + 1)).join(',')}) RETURNING *`, cols.map((c) => row[c]));
    this._putAcct(a); return a;
  }

  // documents
  kind(k) { let m = this.docs.get(k); if (!m) { m = new Map(); this.docs.set(k, m); } return m; }
  get(k, id) { return this.kind(k).get(id); }
  put(k, id, v) {
    this.kind(k).set(id, v);
    this.write('INSERT INTO grapevine.docs (kind, id, v, at) VALUES ($1, $2, $3, now()) ON CONFLICT (kind, id) DO UPDATE SET v = EXCLUDED.v, at = now()', [k, id, JSON.stringify(v)]);
    return v;
  }
  del(k, id) { this.kind(k).delete(id); this.write('DELETE FROM grapevine.docs WHERE kind = $1 AND id = $2', [k, id]); }

  write(text, params) {
    this.wq = this.wq.then(() => this.db.q(text, params)).catch((e) => this.log('[db write]', e.message, text.slice(0, 80)));
    return this.wq;
  }
  flush() { return this.wq; }
  // reads the database on purpose (saves, history): counted for the admin's egress view (dbOut)
  async read(tag, text, params) {
    const r = await this.db.q(text, params);
    let b = 0; for (const row of r.rows) for (const v of Object.values(row)) b += v == null ? 0 : (typeof v === 'string' ? v.length : JSON.stringify(v).length);
    this.egress.total += b; this.egress.calls++;
    const e = this.egress.q.get(tag) || { b: 0, calls: 0 }; e.b += b; e.calls++; this.egress.q.set(tag, e);
    return r.rows;
  }
}
module.exports = { State };
