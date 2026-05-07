// config/logger.ts
import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import fs from 'fs';

// Kreiraj logs folder ako ne postoji
if (!fs.existsSync('logs')) {
  fs.mkdirSync('logs');
}

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    if (stack) log += `\n${stack}`;
    if (Object.keys(meta).length) log += `\n${JSON.stringify(meta, null, 2)}`;
    return log;
  })
);

const logger = winston.createLogger({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  format: logFormat,
  transports: [
    // Console uvek aktivan
    new winston.transports.Console({ format: consoleFormat }),
    
    // Daily rotate za sve logove
    new DailyRotateFile({
      filename: "logs/app-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      maxSize: "20m",
      maxFiles: "14d",
      format: logFormat,
    }),
    
    // Poseban fajl samo za errore
    new DailyRotateFile({
      filename: "logs/error-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      level: "error",
      maxSize: "20m",
      maxFiles: "30d",
      format: logFormat,
    }),
  ],
});

// Ne loguj u fajlove tokom testova
if (process.env.NODE_ENV === "test") {
  logger.transports.forEach(transport => {
    if (transport instanceof winston.transports.File || 
        transport instanceof DailyRotateFile) {
      logger.remove(transport);
    }
  });
}

export default logger;