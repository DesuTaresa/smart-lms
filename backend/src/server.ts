import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(`SmartLMS Backend API running on http://localhost:${env.port}`);
  console.log(`Allowed Student Portal URL: ${env.studentFrontendUrl}`);
  console.log(`Allowed Management Portal URL: ${env.managementFrontendUrl}`);
});
