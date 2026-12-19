// Loopback-only integration harness, never a public identity provider or a production endpoint.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { once } from 'node:events';

export async function serve(file, verify) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS member(project TEXT,account TEXT,name TEXT,division TEXT,status TEXT,PRIMARY KEY(project,account));
 CREATE TABLE IF NOT EXISTS item(project TEXT,division TEXT,field TEXT,value TEXT,revision INTEGER,PRIMARY KEY(project,division,field));
 CREATE TABLE IF NOT EXISTS receipt(project TEXT,account TEXT,operation TEXT,payload TEXT,revision INTEGER,PRIMARY KEY(project,account,operation));`);
  const find = db.prepare('select * from member where project=? and account=?');
  function dispatch(account, b) {
    const { project, action, division, field, operation } = b;
    const me = find.get(project, account);
    if (me?.status !== 'approved') return [403, {}];
    const owner = me.division === 'Astrada';
    if (action === 'invite') {
      if (
        !owner ||
        !b.account ||
        !b.name ||
        !['Makeup', 'Wardrobe', 'Kamera', 'Pembaca'].includes(division)
      )
        return [403, {}];
      db.prepare("INSERT OR IGNORE INTO member values(?,?,?,?,'pending')").run(
        project,
        b.account,
        b.name,
        division,
      );
      return [200, {}];
    }
    if (['approve', 'revoke', 'reject'].includes(action)) {
      if (!owner || b.account === account) return [403, {}];
      const old = find.get(project, b.account);
      if (!old || (action === 'approve' && old.status !== 'pending')) return [409, {}];
      db.prepare('update member set status=? where project=? and account=?').run(
        action === 'approve' ? 'approved' : 'revoked',
        project,
        b.account,
      );
      return [200, {}];
    }
    if (action === 'read') {
      return [
        200,
        {
          at: Date.now(),
          role: me.division,
          items: db
            .prepare(
              "select division,field,value,revision from item where project=? and (division='Umum' or division=? or ?=1)",
            )
            .all(project, me.division, Number(owner)),
        },
      ];
    }
    if (action !== 'write' || !(owner || (me.division === division && me.division !== 'Pembaca')))
      return [403, {}];
    if (
      !operation ||
      !field ||
      typeof b.value !== 'string' ||
      !Number.isInteger(b.base) ||
      b.account !== account
    )
      return [400, {}];
    const payload = JSON.stringify([division, field, b.value, b.base]);
    const receipt = db
      .prepare('select * from receipt where project=? and account=? and operation=?')
      .get(project, account, operation);
    if (receipt) return receipt.payload === payload ? [200, { revision: receipt.revision }] : [409, {}];
    const old = db
      .prepare('select value,revision from item where project=? and division=? and field=?')
      .get(project, division, field);
    if ((old?.revision ?? 0) !== b.base) return [409, { current: old ?? null }];
    db.exec('begin immediate');
    try {
      const revision = b.base + 1;
      db.prepare('insert or replace into item values(?,?,?,?,?)').run(
        project,
        division,
        field,
        b.value,
        revision,
      );
      db.prepare('insert into receipt values(?,?,?,?,?)').run(
        project,
        account,
        operation,
        payload,
        revision,
      );
      db.exec('commit');
      return [200, { revision }];
    } catch (e) {
      db.exec('rollback');
      throw e;
    }
  }
  const server = createServer(async (req, res) => {
    function send(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    }
    if (req.method !== 'POST' || req.url !== '/pilot') return send(404, {});
    try {
      const { userId } = await verify((req.headers.authorization || '').replace(/^Bearer /, ''));
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 3000000) return send(413, {});
      }
      send(...dispatch(userId, JSON.parse(body)));
    } catch {
      send(401, {});
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/pilot',
    seed: (project, account) =>
      db.prepare("insert into member values(?,?,'Astrada','Astrada','approved')").run(project, account),
    close: () => {
      server.close();
      db.close();
    },
  };
}

export class Device {
  constructor(post) {
    this.post = post;
    this.queue = [];
  }
  login(account, project) {
    this.logout();
    this.account = account;
    this.project = project;
  }
  logout() {
    this.conflict = undefined;
    this.account = null;
    this.project = null;
    this.queue = [];
    this.cache = undefined;
  }
  stage(division, field, value) {
    if (!this.cache) throw Error('Masuk dan sinkronkan dahulu.');
    const base =
      this.cache.items.find((x) => x.field === field && x.division === division)?.revision ?? 0;
    const local = this.queue.find((x) => x.division === division && x.field === field && !x.sent);
    if (local) {
      local.value = value;
      return;
    }
    this.queue.push({
      account: this.account,
      project: this.project,
      division,
      field,
      base,
      value,
      operation: crypto.randomUUID(),
      action: 'write',
    });
  }
  async sync() {
    const { account, project } = this;
    const read = () => this.post(account, { project, action: 'read' });
    const incoming = await read();
    if (this.account !== account || this.project !== project) return 403;
    if (incoming.status !== 200) {
      this.logout();
      return incoming.status;
    }
    this.cache = incoming.body;
    while (this.queue.length) {
      const op = this.queue[0];
      if (op.account !== account || op.project !== project) return 403;
      op.sent = true;
      const r = await this.post(account, op);
      if (this.account !== account || this.project !== project) return 403;
      if (r.status !== 200) {
        if (r.status === 409) this.conflict = r.body.current;
        if ([401, 403].includes(r.status)) this.logout();
        return r.status;
      }
      this.queue.shift();
    }
    const latest = await read();
    if (this.account !== account || this.project !== project) return 403;
    if (latest.status === 200) this.cache = latest.body;
    else this.logout();
    return latest.status;
  }
  resolve(keepLocal) {
    if (!this.conflict || !this.queue.length) throw Error('Tidak ada konflik.');
    if (keepLocal)
      Object.assign(this.queue[0], {
        base: this.conflict.revision,
        operation: crypto.randomUUID(),
        sent: false,
      });
    else this.queue.shift();
    this.conflict = undefined;
  }
}
