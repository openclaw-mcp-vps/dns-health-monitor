import { getDomainsWithOwners } from "../lib/database";
import { runAndPersistCheck } from "../lib/check-runner";

async function main() {
  const start = Date.now();
  const domains = await getDomainsWithOwners();

  if (domains.length === 0) {
    console.info("[cron] No active domains to check.");
    return;
  }

  console.info(`[cron] Running DNS checks for ${domains.length} domain(s)...`);

  const concurrency = 4;
  let index = 0;

  const workers = Array.from({ length: Math.min(concurrency, domains.length) }, async () => {
    while (index < domains.length) {
      const current = domains[index];
      index += 1;

      try {
        const result = await runAndPersistCheck({
          domainId: current.domainId,
          domain: current.domain,
          alertEmail: current.email
        });

        console.info(
          `[cron] ${current.domain}: ${result.previousStatus ?? "none"} -> ${result.currentStatus} (alerted=${result.alerted})`
        );
      } catch (error) {
        console.error(`[cron] ${current.domain}: failed`, error);
      }
    }
  });

  await Promise.all(workers);

  const durationMs = Date.now() - start;
  console.info(`[cron] Finished in ${durationMs}ms`);
}

main().catch((error) => {
  console.error("[cron] Fatal error", error);
  process.exitCode = 1;
});
