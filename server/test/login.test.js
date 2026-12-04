'use strict';
const { stack, signin, newKey, check } = require('./helpers');
const keys = require('../lib/keys');
module.exports = async function () {
  const st = await stack();
  try {
    const key = newKey(), name = 'T' + keys.randHex(4);
    let a = await signin(st, { key, signup: true, name });
    check(a.welcome.type === 'welcome' && a.welcome.displayName === name, 'sign up gets a welcome with the name');
    check(keys.verify(a.welcome.serverPub, 'gv-welcome|' + a.cnonce + '|' + a.c.pid + '|' + a.uid, a.welcome.sig), 'welcome is signed by the server');
    a.close();
    a = await signin(st, { key });
    check(a.welcome.type === 'welcome', 'sign in again');
    const p = await a.rpc({ type: 'ping' }, 'pong'); check(p.type === 'pong', 'ping/pong');
    a.close();
    const b = await signin(st, { key: newKey() });
    check(b.welcome.type === 'error' && b.welcome.code === 'no-account', 'unknown key: no-account');
    b.close();
    const c = await signin(st, { key: newKey(), signup: true, name });
    check(c.welcome.code === 'name-taken', 'taken name refused');
    c.close();
  } finally { await st.close(); }
};
