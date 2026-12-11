'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const config = {
  token: (process.env.BOT_TOKEN || '').trim(),
  prefix: (process.env.PREFIX || '!').trim() || '!',
  statsChannelId: (process.env.STATS_CHANNEL_ID || '').trim(),
  concurrency: Math.max(1, parseInt(process.env.CONCURRENCY || '3', 10) || 3),
};

module.exports = config;
