import "dotenv/config";
import { buildApp } from "./bootstrap/app.js";
import { createClubsServiceForApp } from "./modules/clubs/clubs.routes.js";

const RENEWAL_INTERVAL_MS = 60 * 60 * 1000;

const start = async (): Promise<void> => {
  const app = await buildApp();
  const clubsService = createClubsServiceForApp(app);

  const runRenewals = async () => {
    try {
      const summary = await clubsService.processDueClubRenewals();
      if (summary.processed > 0) {
        app.log.info(summary, "club_renewals_processed");
      }
    } catch (error) {
      app.log.error({ err: error }, "club_renewals_failed");
    }
  };

  const renewalTimer = setInterval(() => {
    void runRenewals();
  }, RENEWAL_INTERVAL_MS);
  renewalTimer.unref();

  app.addHook("onClose", async () => {
    clearInterval(renewalTimer);
  });

  try {
    await app.listen({
      host: app.config.HOST,
      port: app.config.PORT
    });

    app.log.info(
      {
        host: app.config.HOST,
        port: app.config.PORT
      },
      "server_started"
    );

    void runRenewals();
  } catch (error) {
    app.log.error({ err: error }, "server_start_failed");
    process.exit(1);
  }
};

await start();
