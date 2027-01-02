-- KEYS[1] bucket key   ARGV: capacity, tokens per second, cost
-- Returns { allowed (1 or 0), tokens left, seconds to wait }
local capacity = tonumber(ARGV[1])
local rate     = tonumber(ARGV[2])
local cost     = tonumber(ARGV[3])

local time = redis.call('TIME')
local now  = tonumber(time[1]) + tonumber(time[2]) / 1000000

local state  = redis.call('HMGET', KEYS[1], 'tokens', 'at')
local tokens = tonumber(state[1]) or capacity
local at     = tonumber(state[2]) or now

tokens = math.min(capacity, tokens + math.max(0, now - at) * rate)
local allowed, wait = 0, 0
if tokens >= cost then
  allowed = 1
  tokens = tokens - cost
else
  wait = math.ceil((cost - tokens) / rate)
end

redis.call('HSET', KEYS[1], 'tokens', tostring(tokens), 'at', tostring(now))
redis.call('EXPIRE', KEYS[1], math.ceil(capacity / rate) + 1)
return { allowed, math.floor(tokens), wait }
