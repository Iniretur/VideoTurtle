export interface CollectedLogEntry {
  timestamp: string;
  level: 'ERROR' | 'WARN' | 'API' | 'WINDOW';
  message: string;
}

const MAX_LOG_ENTRIES = 35;
const logBuffer: CollectedLogEntry[] = [];
let installed = false;

function formatArg(arg: unknown): string {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}${arg.stack ? `\n${arg.stack}` : ''}`;
  }
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

export function recordAppErrorLog(
  level: CollectedLogEntry['level'],
  message: string
): void {
  const entry: CollectedLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message: message.slice(0, 1500),
  };
  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_ENTRIES) {
    logBuffer.splice(0, logBuffer.length - MAX_LOG_ENTRIES);
  }
}

export function getCollectedErrorLogs(): CollectedLogEntry[] {
  return [...logBuffer];
}

export function installErrorLogCollector(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  console.error = (...args: unknown[]) => {
    recordAppErrorLog('ERROR', args.map(formatArg).join(' '));
    origError(...args);
  };

  console.warn = (...args: unknown[]) => {
    recordAppErrorLog('WARN', args.map(formatArg).join(' '));
    origWarn(...args);
  };

  window.addEventListener('error', (event) => {
    const loc = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : '';
    recordAppErrorLog('WINDOW', `${event.message || 'Uncaught error'}${loc}`);
  });

  window.addEventListener('unhandledrejection', (event) => {
    recordAppErrorLog('WINDOW', `UnhandledRejection: ${formatArg(event.reason)}`);
  });
}

export function formatErrorLogsForCopy(
  toastErrorText: string,
  appVersion?: string
): string {
  const lines: string[] = [
    `VideoTurtle Error Report`,
    `Time: ${new Date().toISOString()}`,
    `Version: ${appVersion || 'unknown'}`,
    `URL: ${typeof window !== 'undefined' ? window.location.href : 'n/a'}`,
    `Error: ${toastErrorText}`,
    ``,
    `--- Recent Console & API Logs (${logBuffer.length}) ---`,
  ];

  if (logBuffer.length === 0) {
    lines.push('(нет дополнительных записей в консоли)');
  } else {
    for (const entry of logBuffer) {
      lines.push(`[${entry.timestamp}] [${entry.level}] ${entry.message}`);
    }
  }

  return lines.join('\n');
}
