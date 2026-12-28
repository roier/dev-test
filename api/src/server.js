import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;

const app = await createApp();

app.listen(PORT, () => {
  console.log(`SMART Pump API listening on http://localhost:${PORT}`);
});
