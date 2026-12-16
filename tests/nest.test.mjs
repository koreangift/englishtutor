import test from 'node:test';
import request from 'supertest';
import handler from '../api/index.mjs';

test('Vercel handler boots Nest and serves existing routes', async () => {
  const api = request(handler);
  await api.get('/api/health').expect(200,{status:'ok',app:'englishtutor'});
  await api.get('/api/config').expect(200,/uploadsEnabled/);
  await api.get('/api/materials').expect(200);
  await api.get('/api/admin/materials').expect(401);
  await api.post('/api/materials').send({}).expect(401);
  await api.delete('/api/materials/abc').expect(401);
  await api.get('/privacy').expect(200);
  await api.get('/').expect(200,/account.js/);
  await api.get('/library.html').expect(200,/app.js/);
  await api.get('/api/unknown').expect(404);
});
