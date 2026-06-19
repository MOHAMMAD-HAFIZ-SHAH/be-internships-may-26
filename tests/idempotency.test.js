import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import http from 'node:http';

test('idempotency returns same resource for same key', async () => {
  const proc = spawn('node', ['src/server.js'], {
    env: {
      ...process.env,
      API_KEY: 'k',
      PORT: '9091'
    }
  });

  await wait(500);

  const base = 'http://localhost:9091';
  const idem = 'same-key';

  const a = await postJson(`${base}/v1/signals`, {
    headers: {
      'x-api-key': 'k',
      'Idempotency-Key': idem
    },
    body: {
      userId: 'u1',
      type: 'note',
      payload: 'x'
    }
  });

  const b = await postJson(`${base}/v1/signals`, {
    headers: {
      'x-api-key': 'k',
      'Idempotency-Key': idem
    },
    body: {
      userId: 'u1',
      type: 'note',
      payload: 'x'
    }
  });

  assert.equal(a.id, b.id);
  assert.equal(a.idempotencyKey, b.idempotencyKey);

  proc.kill();
});

test('concurrent idempotent requests return same resource', async () => {
  const proc = spawn('node', ['src/server.js'], {
    env: {
      ...process.env,
      API_KEY: 'k',
      PORT: '9092'
    }
  });

  await wait(500);

  const base = 'http://localhost:9092';
  const idem = 'concurrent-key';

  const requests = Array.from({ length: 5 }, () =>
    postJson(`${base}/v1/signals`, {
      headers: {
        'x-api-key': 'k',
        'Idempotency-Key': idem
      },
      body: {
        userId: 'u2',
        type: 'event',
        payload: 'payload'
      }
    })
  );

  const results = await Promise.all(requests);

  const firstId = results[0].id;

  for (const result of results) {
    assert.equal(result.id, firstId);
    assert.equal(result.idempotencyKey, idem);
  }

  proc.kill();
});

async function postJson(url, { headers, body }) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);

    const req = http.request(
      url,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...headers
        }
      },
      (res) => {
        let chunks = '';

        res.on('data', (d) => {
          chunks += d;
        });

        res.on('end', () => {
          try {
            resolve(JSON.parse(chunks || '{}'));
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}