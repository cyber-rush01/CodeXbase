import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApiHeaders, readCookieValue, resolveApiUrl } from './apiConfig';

test('resolveApiUrl preserves relative path when baseUrl is empty and trims trailing slashes', () => {
  assert.equal(resolveApiUrl('/api/auth/session', ''), '/api/auth/session');
  assert.equal(resolveApiUrl('/api/auth/session', 'https://api.example.com/'), 'https://api.example.com/api/auth/session');
  assert.equal(resolveApiUrl('api/missions', 'http://localhost:8000///'), 'http://localhost:8000/api/missions');
});

test('readCookieValue parses csrftoken cleanly from cookie string', () => {
  assert.equal(readCookieValue('foo=bar; csrftoken=abc123; sessionid=xyz', 'csrftoken'), 'abc123');
  assert.equal(readCookieValue('foo=bar', 'csrftoken'), null);
});

test('buildApiHeaders attaches X-CSRFToken only on mutating methods when csrftoken exists', () => {
  const getHeaders = buildApiHeaders('GET', 'csrftoken=tok-999');
  assert.equal(getHeaders['X-CSRFToken'], undefined);

  const postHeaders = buildApiHeaders('POST', 'csrftoken=tok-999');
  assert.equal(postHeaders['X-CSRFToken'], 'tok-999');
  assert.equal(postHeaders['Content-Type'], 'application/json');
});
