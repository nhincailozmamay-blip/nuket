'use strict';

const fs = require('fs');
const path = require('path');
const config = require('./config');

const STATE_FILE = path.join(__dirname, '..', 'state.json');

let state = { statsChannelId: config.statsChannelId || '' };

try {
  if (fs.existsSync(STATE_FILE)) {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    state = { ...state, ...raw };
    if (!state.statsChannelId && config.statsChannelId) state.statsChannelId = config.statsChannelId;
  }
} catch (err) {
  console.warn('[state] khong doc duoc state.json, dung mac dinh');
}

function save() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (err) {
    console.warn('[state] khong ghi duoc state.json');
  }
}

function getStatsChannel() {
  return state.statsChannelId || '';
}

function setStatsChannel(id) {
  state.statsChannelId = (id || '').trim();
  save();
  return state.statsChannelId;
}

module.exports = { getStatsChannel, setStatsChannel, state };
