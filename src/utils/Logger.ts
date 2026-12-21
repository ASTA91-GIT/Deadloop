export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const activeLevel: LogLevel = import.meta.env.DEV ? 'debug' : 'warn';

function shouldLog(level: LogLevel): boolean {
  return LEVEL_RANK[level] >= LEVEL_RANK[activeLevel];
}

export const logger = {
  debug(scope: string, message: string, data?: unknown): void {
    if (!shouldLog('debug')) return;
    if (data !== undefined) {
      console.debug(`[DEADLOOP:${scope}] ${message}`, data);
    } else {
      console.debug(`[DEADLOOP:${scope}] ${message}`);
    }
  },
  info(scope: string, message: string, data?: unknown): void {
    if (!shouldLog('info')) return;
    if (data !== undefined) {
      console.info(`[DEADLOOP:${scope}] ${message}`, data);
    } else {
      console.info(`[DEADLOOP:${scope}] ${message}`);
    }
  },
  warn(scope: string, message: string, data?: unknown): void {
    if (!shouldLog('warn')) return;
    if (data !== undefined) {
      console.warn(`[DEADLOOP:${scope}] ${message}`, data);
    } else {
      console.warn(`[DEADLOOP:${scope}] ${message}`);
    }
  },
  error(scope: string, message: string, data?: unknown): void {
    if (!shouldLog('error')) return;
    if (data !== undefined) {
      console.error(`[DEADLOOP:${scope}] ${message}`, data);
    } else {
      console.error(`[DEADLOOP:${scope}] ${message}`);
    }
  },
};
