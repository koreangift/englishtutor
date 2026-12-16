import { createApp } from './nest.mjs';
const app = await createApp();
await app.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1');
console.log('English Tutor', await app.getUrl());
