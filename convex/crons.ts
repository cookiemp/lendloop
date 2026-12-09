import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.hourly(
  "purge expired webhook nonces",
  { minuteUTC: 15 },
  internal.automationEvents.purgeExpiredNoncesInternal,
);

crons.interval(
  "keep self-hosted n8n warm",
  { minutes: 10 },
  internal.webhooks.keepN8nWarm,
);

export default crons;
