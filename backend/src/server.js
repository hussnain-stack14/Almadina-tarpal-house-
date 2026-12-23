import { checkProduction, checkTopology } from "./production.js";
import mongoose from "mongoose";
import { config } from "./config.js";
import app from "./app.js";
const production = process.env.NODE_ENV === "production";
if (production) checkProduction(process.env);
try {
  await mongoose.connect(config.MONGODB_URI);
  if (production)
    checkTopology(await mongoose.connection.db.admin().command({ hello: 1 }));
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
} catch {
  console.error(JSON.stringify({ event: "database_startup_failed" }));
  await mongoose.disconnect();
  process.exit(1);
}
const server = app.listen(
  config.PORT,
  production ? "127.0.0.1" : undefined,
  () => console.log(JSON.stringify({ event: "api_ready", port: config.PORT })),
);

function stop() {
  server.close(async () => {
    await mongoose.disconnect();
  });
  server.closeIdleConnections();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
