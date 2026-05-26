const buckets = new Map();

function now() {
  return Date.now();
}

function getBucketKey(req, customKey) {
  if (typeof customKey === 'function') {
    return customKey(req);
  }
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return `${ip}:${req.baseUrl || ''}:${req.path}`;
}

export function createBasicRateLimit({
  windowMs = 60000,
  maxRequests = 120,
  key = null,
} = {}) {
  return (req, res, next) => {
    const bucketKey = getBucketKey(req, key);
    const currentTime = now();
    const bucket = buckets.get(bucketKey);

    if (!bucket || bucket.expiresAt <= currentTime) {
      buckets.set(bucketKey, {
        count: 1,
        expiresAt: currentTime + windowMs,
      });
      return next();
    }

    bucket.count += 1;
    if (bucket.count <= maxRequests) {
      return next();
    }

    const retryAfterSeconds = Math.ceil((bucket.expiresAt - currentTime) / 1000);
    res.setHeader('Retry-After', String(Math.max(retryAfterSeconds, 1)));
    return res.status(429).json({
      error: 'Rate limit exceeded. Try again later.',
    });
  };
}

setInterval(() => {
  const currentTime = now();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.expiresAt <= currentTime) {
      buckets.delete(key);
    }
  }
}, 60000).unref();

