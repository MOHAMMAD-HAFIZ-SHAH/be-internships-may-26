# Scaling to 10k RPS

## Rate Limiting
- Replace in-memory rate limiter with Redis.
- Use Redis atomic INCR + EXPIRE or Lua scripts.
- Shared across all application instances.

## Idempotency
- Store idempotency keys in PostgreSQL.
- Unique index on idempotency_key.
- Use atomic insert/upsert pattern.
- Return existing record for duplicate keys.

## Database
- Connection pooling.
- Read replicas for GET traffic.
- Proper indexing on user_id and created_at.

## Caching
- Redis cache for frequently accessed data.
- Reduce database load.

## Horizontal Scaling
- Multiple stateless app instances behind a load balancer.
- Autoscaling based on CPU and request rate.

## Reliability
- Retry with exponential backoff and jitter.
- Health checks and monitoring.
- Structured logging and metrics.

## Async Processing
- Kafka/SQS/RabbitMQ for heavy workloads.
- Background workers for non-critical processing.