import type { Redis } from "ioredis";
import type { MessageKey, MessageLimiter } from "./clubs.messages.types.js";

// Use Redis time across API instances. Identical concurrent retries consume one slot.
const slidingWindow = `
local clock = redis.call('TIME')
local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
local key = KEYS[1]
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
if redis.call('ZSCORE', key, ARGV[3]) then return 0 end
if redis.call('ZCARD', key) >= tonumber(ARGV[2]) then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  return math.ceil((tonumber(oldest[2]) + window - now) / 1000)
end
redis.call('ZADD', key, now, ARGV[3])
redis.call('PEXPIRE', key, window)
return 0
`;

export class RedisMessageLimiter implements MessageLimiter {
  constructor(private readonly redis: Redis | undefined) {}

  async retryAfterSeconds({ clubId, authorId, clientMessageId }: MessageKey) {
    if (!this.redis) throw new Error("Redis unavailable");
    const result = await this.redis.eval(
      slidingWindow,
      1,
      `clubs:messages:${clubId}:${authorId}`,
      15000,
      10,
      clientMessageId
    );
    if (typeof result !== "number")
      throw new Error("Unexpected Redis response");
    return result;
  }
}
