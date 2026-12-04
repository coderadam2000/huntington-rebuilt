'use strict';
// Runs the launcher's own relay code (gv/vendor/hgnet.js and gvlink.js) inside Node, unchanged, so this server speaks
// exactly the wire format the browsers speak. hgnet.js only touches browser things behind checks; we give it mqtt.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const VENDOR = process.env.GV_VENDOR || path.join(__dirname, '..', '..', 'gv', 'vendor');
let loaded = false;

function load() {
  if (loaded) return { HGNet: globalThis.HGNet, GVLink: globalThis.GVLink };
  if (!globalThis.window) globalThis.window = globalThis;
  if (!globalThis.mqtt) globalThis.mqtt = require('mqtt');
  vm.runInThisContext(fs.readFileSync(path.join(VENDOR, 'hgnet.js'), 'utf8'), { filename: 'hgnet.js' });
  vm.runInThisContext(fs.readFileSync(path.join(VENDOR, 'gvlink.js'), 'utf8') + '\n;globalThis.GVLink = GVLink;', { filename: 'gvlink.js' });
  loaded = true;
  return { HGNet: globalThis.HGNet, GVLink: globalThis.GVLink };
}

module.exports = { load };
