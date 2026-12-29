const JoinJob = require('./models/JoinJob');

const subscribers = new Map(); // orderId -> Set<res>

function notifySubscribers(orderId, payload) {
  const set = subscribers.get(orderId);
  if (!set || !set.size) return;
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of set) {
    try {
      res.write(data);
    } catch (_) {
      set.delete(res);
    }
  }
}

function subscribeJob(orderId, res) {
  if (!subscribers.has(orderId)) subscribers.set(orderId, new Set());
  subscribers.get(orderId).add(res);
  return () => {
    const set = subscribers.get(orderId);
    if (set) {
      set.delete(res);
      if (!set.size) subscribers.delete(orderId);
    }
  };
}

async function createJobRecord(doc) {
  const job = await JoinJob.create(doc);
  notifySubscribers(job.orderId, { type: 'snapshot', job });
  return job;
}

async function appendJobLog(orderId, text, type = 'info', patch = {}) {
  const job = await JoinJob.findOneAndUpdate(
    { orderId },
    {
      $set: patch,
      $push: {
        logs: {
          $each: [{ text, type, at: new Date() }],
          $slice: -80,
        },
      },
    },
    { new: true }
  );
  if (job) notifySubscribers(orderId, { type: 'update', job });
  return job;
}

async function updateJobRecord(orderId, patch) {
  const job = await JoinJob.findOneAndUpdate({ orderId }, { $set: patch }, { new: true });
  if (job) notifySubscribers(orderId, { type: 'update', job });
  return job;
}

async function getJobRecord(orderId) {
  return JoinJob.findOne({ orderId }).lean();
}

async function getRecentJobs(limit = 20) {
  return JoinJob.find({}).sort({ createdAt: -1 }).limit(limit).lean();
}

module.exports = {
  subscribeJob,
  createJobRecord,
  appendJobLog,
  updateJobRecord,
  getJobRecord,
  getRecentJobs,
};
