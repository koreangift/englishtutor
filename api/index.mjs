import { createApp } from '../nest.mjs';
let instance;
export default async function handler(req, res) {
  instance ??= createApp().catch(error => {
    instance = undefined;
    throw error;
  });
  const app = await instance;
  return app.getHttpAdapter().getInstance()(req, res);
}
