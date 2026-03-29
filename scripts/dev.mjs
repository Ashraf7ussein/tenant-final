import { access } from 'node:fs/promises';
import net from 'node:net';
import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const dockerCommand = process.platform === 'win32' ? 'docker.exe' : 'docker';

const databaseUrl = 'postgresql://postgres:postgres@localhost:5433/app_db';
const redisUrl = 'redis://localhost:6379';
const apiUrl = 'http://localhost:3000';

let shuttingDown = false;
let apiProcess;
let webProcess;

function escapeWindowsArgument(value) {
  if (value.length === 0) {
    return '""';
  }

  if (!/[\s"]/u.test(value)) {
    return value;
  }

  return `"${value.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/g, '$1$1')}"`;
}

function getSpawnCommand(command, args) {
  if (process.platform === 'win32' && command.toLowerCase().endsWith('.cmd')) {
    const shellCommand = [command, ...args].map(escapeWindowsArgument).join(' ');

    return {
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', shellCommand],
    };
  }

  return { command, args };
}

async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const { quiet = false, ...spawnOptions } = options;
    const spawnTarget = getSpawnCommand(command, args);
    const child = spawn(spawnTarget.command, spawnTarget.args, {
      cwd: rootDir,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
      ...spawnOptions,
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString();
      stdout += text;

      if (!quiet) {
        process.stdout.write(text);
      }
    });

    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString();
      stderr += text;

      if (!quiet) {
        process.stderr.write(text);
      }
    });

    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      const error = new Error(
        `${command} ${args.join(' ')} exited with ${code ?? signal ?? 'unknown status'}`,
      );

      error.stdout = stdout;
      error.stderr = stderr;

      reject(error);
    });
  });
}

async function retryCommand(command, args, options = {}) {
  const {
    attempts = 1,
    delayMs = 0,
    shouldRetry = () => false,
    ...runOptions
  } = options;

  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await runCommand(command, args, runOptions);
    } catch (error) {
      lastError = error;

      if (attempt === attempts || !shouldRetry(error)) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

async function waitForPort(port, label, timeoutMs = 60000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const isOpen = await new Promise((resolve) => {
      const socket = net.createConnection({ host: '127.0.0.1', port });

      socket.once('connect', () => {
        socket.end();
        resolve(true);
      });

      socket.once('error', () => {
        resolve(false);
      });
    });

    if (isOpen) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(`${label} did not become ready on port ${port}`);
}

async function waitForContainerHealth(containerName, label, timeoutMs = 60000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const { stdout } = await runCommand(
        dockerCommand,
        [
          'inspect',
          '--format',
          '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}',
          containerName,
        ],
        { quiet: true },
      );

      const status = stdout.trim();

      if (status === 'healthy' || status === 'running') {
        return;
      }

      if (status === 'unhealthy' || status === 'exited') {
        throw new Error(`${label} became ${status}`);
      }
    } catch (error) {
      if (error instanceof Error && /became (unhealthy|exited)/.test(error.message)) {
        throw error;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(`${label} did not become healthy in time`);
}

async function ensureDependenciesInstalled() {
  const nodeModulesPath = path.join(rootDir, 'node_modules');

  if (await pathExists(nodeModulesPath)) {
    return;
  }

  console.log('Installing workspace dependencies...');
  await runCommand(npmCommand, ['install']);
}

async function ensureDockerAvailable() {
  await runCommand(dockerCommand, ['version'], {
    quiet: true,
  });
}

async function startInfrastructure() {
  console.log('Starting PostgreSQL and Redis containers...');
  await runCommand(dockerCommand, ['compose', 'up', '-d', 'postgres', 'redis']);

  console.log('Waiting for PostgreSQL container health...');
  await waitForContainerHealth('tenant_postgres', 'PostgreSQL');

  console.log('Waiting for Redis container health...');
  await waitForContainerHealth('tenant_redis', 'Redis');

  console.log('Waiting for PostgreSQL...');
  await waitForPort(5433, 'PostgreSQL');

  console.log('Waiting for Redis...');
  await waitForPort(6379, 'Redis');
}

async function prepareApi() {
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    PORT: '3000',
  };

  console.log('Generating Prisma client...');
  await runCommand(npmCommand, ['exec', '--workspace', 'api', '--', 'prisma', 'generate'], {
    env,
  });

  console.log('Applying Prisma migrations...');
  await retryCommand(
    npmCommand,
    ['exec', '--workspace', 'api', '--', 'prisma', 'migrate', 'deploy'],
    {
      env,
      attempts: 12,
      delayMs: 5000,
      shouldRetry: (error) => {
        const output = `${error?.message ?? ''}\n${error?.stdout ?? ''}\n${error?.stderr ?? ''}`;
        return output.includes('P1001');
      },
    },
  );
}

function spawnWorkspaceProcess(args, env) {
  const spawnTarget = getSpawnCommand(npmCommand, args);

  return spawn(spawnTarget.command, spawnTarget.args, {
    cwd: rootDir,
    env,
    stdio: 'inherit',
    shell: false,
  });
}

function stopChild(child) {
  if (!child || child.exitCode !== null || child.killed) {
    return Promise.resolve();
  }

  if (process.platform === 'win32') {
    return runCommand('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
      quiet: true,
    }).catch(() => {});
  }

  child.kill('SIGINT');
  return new Promise((resolve) => child.once('exit', () => resolve()));
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  await Promise.all([stopChild(apiProcess), stopChild(webProcess)]);

  try {
    await runCommand(dockerCommand, ['compose', 'down', '--remove-orphans']);
  } catch {
    process.exit(exitCode || 1);
    return;
  }

  process.exit(exitCode);
}

function registerProcessHandlers() {
  process.on('SIGINT', () => {
    void shutdown(0);
  });

  process.on('SIGTERM', () => {
    void shutdown(0);
  });
}

function attachChildExitHandlers() {
  apiProcess.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`API process exited with code ${code ?? 'unknown'}`);
      void shutdown(code ?? 1);
    }
  });

  webProcess.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`Web process exited with code ${code ?? 'unknown'}`);
      void shutdown(code ?? 1);
    }
  });
}

async function main() {
  registerProcessHandlers();

  await ensureDependenciesInstalled();
  await ensureDockerAvailable();
  await startInfrastructure();
  await prepareApi();

  console.log('Starting API and web development servers...');

  apiProcess = spawnWorkspaceProcess(['run', 'dev', '--workspace', 'api'], {
    ...process.env,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    PORT: '3000',
  });

  webProcess = spawnWorkspaceProcess(['run', 'dev', '--workspace', 'web'], {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: apiUrl,
  });

  attachChildExitHandlers();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await shutdown(1);
});