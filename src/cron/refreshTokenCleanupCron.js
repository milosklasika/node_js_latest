import cron from "node-cron";
import { cleanupExpiredRefreshTokens } from "../services/authService.js";
import logger from "../utils/logger.js";

const cleanupSchedule = process.env.REFRESH_TOKEN_CLEANUP_CRON || "*/5 * * * *"; // hocu jednom u 5 minuta

// Proverava da li je Prisma javio da tabela ne postoji (tipicno kad migracije nisu pokrenute).
const isMissingRefreshTokenTableError = (error) =>
  error?.code === "P2021" && error?.meta?.modelName === "RefreshToken";

// Pokrece jedno ciscenje i loguje koliko je isteklih tokena obrisano.
const runCleanupJob = async () => {
  try {
    const deletedCount = await cleanupExpiredRefreshTokens();
    logger.info(`Refresh token cleanup finished. Deleted: ${deletedCount}`);
  } catch (error) {
    if (isMissingRefreshTokenTableError(error)) {
      logger.warn(
        "Refresh token cleanup skipped: RefreshToken table does not exist yet. Run Prisma migration/schema sync first.",
      );
      return;
    }

    logger.error("Refresh token cleanup failed", { error });
  }
};

// Registruje periodican cron i odmah radi prvo ciscenje na startu servera.
export const startRefreshTokenCleanupCron = () => {
  cron.schedule(cleanupSchedule, runCleanupJob);
  logger.info(
    `Refresh token cleanup cron started with schedule: ${cleanupSchedule}`,
  );
  runCleanupJob().catch((error) => {
    logger.error("Initial refresh token cleanup failed", { error });
  });
};
