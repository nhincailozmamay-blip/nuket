'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const API = 'https://discord.com/api/v10';

const stats = {
  total: 0,
  alive: 0,
  dead: 0,
  joinOk: 0,
  joinFail: 0,
  msgOk: 0,
  msgFail: 0,
  limited: 0,
  channels: 0,
  startedAt: Date.now(),
};

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return fallback;
}

function flag(name) {
  return process.argv.includes(`--${name}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(token, endpoint, init) {
  const options = { ...(init || {}) };
  options.headers = { Authorization: token, 'Content-Type': 'application/json', ...(options.headers || {}) };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const res = await fetch(API + endpoint, options);
    if (res.status === 429) {
      stats.limited += 1;
      let wait = 2000;
      try {
        const body = await res.json();
        wait = Math.ceil((body.retry_after || 1) * 1000) + 250;
      } catch (err) {
        // dung mac dinh
      }
      await sleep(wait);
      continue;
    }
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (err) {
      data = text;
    }
    return { status: res.status, ok: res.ok, data };
  }
  return { status: 429, ok: false, data: { message: 'rate limited' } };
}

function normalizeInvite(value) {
  if (!value) return '';
  const match = String(value).match(/([a-zA-Z0-9-]{2,64})\/?$/);
  return match ? match[1] : '';
}

async function checkToken(token) {
  const res = await request(token, '/users/@me', { method: 'GET' });
  if (res.ok && res.data && res.data.id) {
    return { ok: true, user: res.data };
  }
  return { ok: false, reason: res.data && res.data.message ? res.data.message : `HTTP ${res.status}` };
}

async function joinInvite(token, code) {
  const res = await request(token, `/invites/${code}`, { method: 'POST', body: JSON.stringify({}) });
  if (res.ok) {
    const guildId = res.data && res.data.guild ? res.data.guild.id : null;
    return { ok: true, guildId };
  }
  return { ok: false, reason: res.data && res.data.message ? res.data.message : `HTTP ${res.status}` };
}

async function getTextChannels(token, guildId) {
  const res = await request(token, `/guilds/${guildId}/channels`, { method: 'GET' });
  if (!res.ok || !Array.isArray(res.data)) return [];
  return res.data.filter((c) => c.type === 0 || c.type === 5).map((c) => c.id);
}

async function sendMessage(token, channelId, content) {
  const res = await request(token, `/channels/${channelId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, allowed_mentions: { parse: ['everyone'] } }),
  });
  return res.ok;
}

async function sendReport(embed) {
  const webhook = arg('webhook', process.env.STATS_WEBHOOK || '');
  if (webhook) {
    try {
      const res = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] }),
      });
      return res.ok;
    } catch (err) {
      return false;
    }
  }

  const channelId = arg('stats-channel', process.env.STATS_CHANNEL_ID || '');
  const botToken = arg('bot-token', process.env.BOT_TOKEN || '');
  if (channelId && botToken) {
    const res = await request(botToken, `/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ embeds: [embed] }),
    });
    return res.ok;
  }
  return false;
}

function buildEmbed() {
  const seconds = ((Date.now() - stats.startedAt) / 1000).toFixed(1);
  const fields = [
    { name: 'Token', value: `tong ${stats.total} · song ${stats.alive} · chet ${stats.dead}`, inline: false },
    { name: 'Join', value: `ok ${stats.joinOk} · fail ${stats.joinFail}`, inline: true },
    { name: 'Tin nhan', value: `ok ${stats.msgOk} · fail ${stats.msgFail}`, inline: true },
    { name: 'Rate-limit 429', value: String(stats.limited), inline: true },
    { name: 'Thoi gian', value: `${seconds}s`, inline: true },
    { name: 'Kenh da quet', value: String(stats.channels), inline: true },
  ];
  const color = stats.msgFail === 0 ? 0x2ecc71 : stats.msgFail < 10 ? 0xe67e22 : 0xe74c3c;
  return {
    title: '📊 RAID · ket thuc phien',
    color,
    fields,
    timestamp: new Date().toISOString(),
  };
}

async function main() {
  const tokenFile = arg('tokens', 'tokens.txt');
  const inviteArg = arg('invite', '');
  const rounds = Math.max(1, parseInt(arg('rounds', '3'), 10) || 3);
  const channelsPerAccount = Math.max(1, parseInt(arg('channels', '5'), 10) || 5);
  const delay = Math.max(0, parseInt(arg('delay', '1500'), 10) || 0);
  const content = arg('content', '@everyone raid');
  const dryRun = flag('dry-run');

  if (!fs.existsSync(tokenFile)) {
    console.error(`[!] Khong thay file token: ${tokenFile}`);
    console.error('    Tao file tokens.txt, moi dong 1 token user.');
    process.exit(1);
  }

  const tokens = fs
    .readFileSync(tokenFile, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));

  if (tokens.length === 0) {
    console.error('[!] tokens.txt rong.');
    process.exit(1);
  }

  const invite = normalizeInvite(inviteArg);
  if (!invite && !dryRun) {
    console.error('[!] Thieu --invite. Vi du: --invite discord.gg/abcd1234');
    process.exit(1);
  }

  stats.total = tokens.length;
  console.log(`[i] ${tokens.length} token · invite ${invite || '(dry-run)'} · ${rounds} vong/kenh`);

  const alive = [];

  for (const token of tokens) {
    const check = await checkToken(token);
    if (!check.ok) {
      stats.dead += 1;
      console.log(`[x] token chet: ${check.reason}`);
      continue;
    }
    stats.alive += 1;
    console.log(`[+] song: ${check.user.username} (${check.user.id})`);
    alive.push({ token, user: check.user });
  }

  if (dryRun) {
    console.log('[i] dry-run: chi kiem tra token, khong join/spam.');
    console.log(JSON.stringify(stats, null, 2));
    return;
  }

  for (const account of alive) {
    const joined = await joinInvite(account.token, invite);
    if (!joined.ok || !joined.guildId) {
      stats.joinFail += 1;
      console.log(`[x] join fail (${account.user.username}): ${joined.reason || 'no guild'}`);
      continue;
    }
    stats.joinOk += 1;
    console.log(`[+] join ok: ${account.user.username} → guild ${joined.guildId}`);

    const channels = await getTextChannels(account.token, joined.guildId);
    const picked = channels.slice(0, channelsPerAccount);
    stats.channels += picked.length;

    for (const channelId of picked) {
      for (let round = 0; round < rounds; round += 1) {
        const ok = await sendMessage(account.token, channelId, content);
        if (ok) stats.msgOk += 1;
        else stats.msgFail += 1;
      }
    }

    if (delay > 0) await sleep(delay);
  }

  const embed = buildEmbed();
  const seconds = ((Date.now() - stats.startedAt) / 1000).toFixed(1);

  console.log('');
  console.log('===== KET QUA =====');
  console.log(`token   : ${stats.total} tong / ${stats.alive} song / ${stats.dead} chet`);
  console.log(`join    : ${stats.joinOk} ok / ${stats.joinFail} fail`);
  console.log(`tin nhan: ${stats.msgOk} ok / ${stats.msgFail} fail`);
  console.log(`429     : ${stats.limited}`);
  console.log(`thoi gian: ${seconds}s`);

  const sent = await sendReport(embed);
  console.log(sent ? '[i] da gui bao cao len kenh/webhook' : '[i] khong gui bao cao (thieu id kenh hoac webhook)');
}

main().catch((err) => {
  console.error('[!] Loi:', err.message);
  process.exit(1);
});
