const fs = require('fs');
const net = require('net');
const os = require('os');
const { env } = require('../config/env');
const { getDatabaseStats } = require('../config/db');

function getMemoryStats() {
  const proc = process.memoryUsage();
  const totalSys = os.totalmem();
  const freeSys = os.freemem();
  return {
    rssMb: Number((proc.rss / 1048576).toFixed(2)),
    heapUsedMb: Number((proc.heapUsed / 1048576).toFixed(2)),
    heapTotalMb: Number((proc.heapTotal / 1048576).toFixed(2)),
    systemTotalMb: Number((totalSys / 1048576).toFixed(2)),
    systemFreeMb: Number((freeSys / 1048576).toFixed(2)),
    systemUsagePercent: Number((((totalSys - freeSys) / totalSys) * 100).toFixed(1)),
  };
}

function getCpuStats() {
  const usage = process.cpuUsage();
  return {
    cores: os.cpus().length,
    loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
    processUserMs: Number((usage.user / 1000).toFixed(2)),
    processSystemMs: Number((usage.system / 1000).toFixed(2)),
  };
}

function getDiskStats() {
  try {
    const stat = fs.statfsSync(process.cwd());
    const totalBytes = Number(stat.blocks) * Number(stat.bsize);
    const freeBytes = Number(stat.bavail) * Number(stat.bsize);
    const usedPercent =
      totalBytes > 0 ? Number((((totalBytes - freeBytes) / totalBytes) * 100).toFixed(1)) : 0;
    return {
      status: 'ok',
      totalGb: Number((totalBytes / 1073741824).toFixed(2)),
      freeGb: Number((freeBytes / 1073741824).toFixed(2)),
      usedPercent,
    };
  } catch {
    return { status: 'unavailable' };
  }
}

async function checkRedisStatus() {
  const redisUrl = process.env.REDIS_URL || '';
  if (!redisUrl) {
    return { configured: false, status: 'not_configured' };
  }
  try {
    const parsed = new URL(redisUrl);
    const port = Number(parsed.port) || 6379;
    const host = parsed.hostname || '127.0.0.1';
    const connected = await new Promise((resolve) => {
      const sock = net.createConnection({ host, port, timeout: 1000 }, () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('error', () => {
        sock.destroy();
        resolve(false);
      });
      sock.on('timeout', () => {
        sock.destroy();
        resolve(false);
      });
    });
    return { configured: true, status: connected ? 'connected' : 'disconnected' };
  } catch {
    return { configured: true, status: 'invalid_url' };
  }
}

exports.getHealth = async (_req, res) => {
  const [dbStats, redis] = await Promise.all([
    Promise.resolve(getDatabaseStats()),
    checkRedisStatus(),
  ]);
  const isHealthy = dbStats.state === 'connected';

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy ? 'Service is healthy' : 'Service degraded',
    data: {
      status: isHealthy ? 'healthy' : 'degraded',
      service: 'expense-tracker-api',
      environment: env.nodeEnv,
      database: dbStats.state,
      databaseDetails: dbStats,
      redis,
      memory: getMemoryStats(),
      cpu: getCpuStats(),
      disk: getDiskStats(),
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
};

exports.getReadiness = async (_req, res) => {
  const dbStats = getDatabaseStats();
  const ready = dbStats.state === 'connected';
  res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? 'ready' : 'not_ready',
    database: dbStats.state,
    timestamp: new Date().toISOString(),
  });
};

exports.getLiveness = (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'alive',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};
