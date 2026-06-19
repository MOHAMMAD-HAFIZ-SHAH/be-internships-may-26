import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import http from 'node:http';

test('rate limit: allow 5 per minute, 6th is 429', async () => {
  const proc = spawn('node', ['src/server.js'], {
    env: {
      ...process.env,
      API_KEY: 'k',
      PORT: '9092',
      RATE_LIMIT_PER_MIN: '5'
    }
  });

  await wait(500);

  const base = 'http://localhost:9092';
  const statuses = [];

  for (let i = 0; i < 6; i++) {
    const code = await postStatus(`${base}/v1/signals`, {
      headers: {
        'x-api-key': 'k'
      },
      body: {
        userId: 'u1',
        type: 'note',
        payload: String(i)
      }
    });

    statuses.push(code);
  }

  const counts = statuses.reduce((acc, code) => {
    acc[code] = (acc[code] || 0) + 1;
    return acc;
  }, {});

  assert.equal(counts[200], 5);
  assert.equal(counts[429], 1);

  proc.kill();
});

test('different users have independent limits', async () => {
  const proc = spawn('node', ['src/server.js'], {
    env: {
      ...process.env,
      API_KEY: 'k',
      PORT: '9093',
      RATE_LIMIT_PER_MIN: '5'
    }
  });

  await wait(500);

  const base = 'http://localhost:9093';

  for (let i = 0; i < 5; i++) {
    const code = await postStatus(`${base}/v1/signals`, {
      headers: {
        'x-api-key': 'k'
      },
      body: {
        userId: 'userA',
        type: 'note',
        payload: String(i)
      }
    });

    assert.equal(code, 200);
  }

  const otherUserCode = await postStatus(`${base}/v1/signals`, {
    headers: {
      'x-api-key': 'k'
    },
    body: {
      userId: 'userB',
      type: 'note',
      payload: 'test'
    }
  });

  assert.equal(otherUserCode, 200);

  proc.kill();
});

async function postStatus(url, { headers, body }) {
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
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      }
    );

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}