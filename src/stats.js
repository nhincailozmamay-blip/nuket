'use strict';

const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');

const LOG_FILE = path.join(__dirname, '..', 'stats_log.jsonl');
const MAX_RECORDS = 2000;

class Run {
  constructor(action, guild, user) {
    this.action = action || 'task';
    this.guildName = guild ? guild.name : '—';
    this.guildId = guild ? guild.id : '—';
    this.userName = user ? user.username || user.tag || '—' : '—';
    this.userId = user ? user.id : '—';
    this.startedAt = Date.now();
    this.ok = 0;
    this.fail = 0;
    this.ratelimit = 0;
    this.details = {};
  }

  hit(label, field, n) {
    const amount = n || 1;
    this[field] = (this[field] || 0) + amount;
    if (label) this.details[label] = (this.details[label] || 0) + amount;
    return this;
  }

  add(label, n) {
    return this.hit(label, 'ok', n);
  }

  miss(label, n) {
    return this.hit(label, 'fail', n);
  }

  limited(n) {
    this.ratelimit += n || 1;
    return this;
  }

  seconds() {
    return ((Date.now() - this.startedAt) / 1000).toFixed(1);
  }

  record() {
    return {
      action: this.action,
      guild: { id: this.guildId, name: this.guildName },
      user: { id: this.userId, name: this.userName },
      seconds: Number(this.seconds()),
      ok: this.ok,
      fail: this.fail,
      ratelimit: this.ratelimit,
      details: this.details,
      at: new Date().toISOString(),
    };
  }

  embed() {
    const color = this.fail === 0 ? 0x2ecc71 : this.fail < 5 ? 0xe67e22 : 0xe74c3c;
    const detailLines =
      Object.entries(this.details)
        .map(([label, n]) => `${n}  ${label}`)
        .join('\n') || 'khong co hanh dong nao';

    return new EmbedBuilder()
      .setColor(color)
      .setTitle(`📊 ${String(this.action).toUpperCase()} · xong`)
      .addFields(
        { name: 'Server', value: `${this.guildName} (${this.guildId})`, inline: true },
        { name: 'Nguoi chay', value: `${this.userName} (${this.userId})`, inline: true },
        { name: 'Thoi gian', value: `${this.seconds()}s`, inline: true },
        {
          name: 'Request',
          value: `✅ ${this.ok} · ❌ ${this.fail} · ⏳ ${this.ratelimit} rate-limit`,
          inline: false,
        },
        { name: 'Chi tiet', value: detailLines.slice(0, 1000) }
      )
      .setTimestamp();
  }

  appendLog() {
    try {
      fs.appendFileSync(LOG_FILE, JSON.stringify(this.record()) + '\n');
      trimLog();
    } catch (err) {
      // bo qua, khong lam chet bot
    }
  }

  async send(client, channelId) {
    this.appendLog();
    const target = (channelId || '').trim();
    if (!target) return false;
    try {
      const channel = await client.channels.fetch(target);
      if (!channel || typeof channel.send !== 'function') return false;
      await channel.send({ embeds: [this.embed()] });
      return true;
    } catch (err) {
      return false;
    }
  }
}

function trimLog() {
  try {
    const raw = fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean);
    if (raw.length > MAX_RECORDS) {
      fs.writeFileSync(LOG_FILE, raw.slice(-MAX_RECORDS).join('\n') + '\n');
    }
  } catch (err) {
    // bo qua
  }
}

function readLog(limit) {
  const count = Math.max(1, Math.min(25, limit || 10));
  try {
    const raw = fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean);
    return raw
      .slice(-count)
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch (err) {
          return null;
        }
      })
      .filter(Boolean)
      .reverse();
  } catch (err) {
    return [];
  }
}

module.exports = { Run, readLog, LOG_FILE };
