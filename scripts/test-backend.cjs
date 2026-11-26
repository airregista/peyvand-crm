const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const backendDir = path.resolve(__dirname, '..', 'backend');

function resolvePython() {
  if (process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH;
  }

  // 1. Check active virtualenv (VIRTUAL_ENV)
  if (process.env.VIRTUAL_ENV) {
    const venvPy = process.platform === 'win32'
      ? path.join(process.env.VIRTUAL_ENV, 'Scripts', 'python.exe')
      : path.join(process.env.VIRTUAL_ENV, 'bin', 'python');
    if (fs.existsSync(venvPy)) {
      return venvPy;
    }
  }

  // 2. Check active Conda environment (CONDA_PREFIX)
  if (process.env.CONDA_PREFIX) {
    const condaPy = process.platform === 'win32'
      ? path.join(process.env.CONDA_PREFIX, 'python.exe')
      : path.join(process.env.CONDA_PREFIX, 'bin', 'python');
    if (fs.existsSync(condaPy)) {
      return condaPy;
    }
  }

  // 3. Known local conda environment path for this repository
  const knownCondaPath = 'C:\\Users\\user\\miniconda3\\envs\\ai_bootcamp\\python.exe';
  try {
    if (fs.existsSync(knownCondaPath)) {
      return knownCondaPath;
    }
  } catch {}

  // 4. Fallback commands
  if (process.platform === 'win32') {
    return 'python';
  }
  return 'python3';
}

const pythonExe = resolvePython();
const rawArgs = process.argv.slice(2);
const normalizedArgs = rawArgs.map(arg => {
  if (arg.startsWith('backend/') || arg.startsWith('backend\\')) {
    return arg.slice(8);
  }
  return arg;
});
const pytestArgs = normalizedArgs.length > 0 ? normalizedArgs : ['-q'];

const env = {
  ...process.env,
  PYTHONIOENCODING: 'utf-8',
};

const result = spawnSync(pythonExe, ['-m', 'pytest', ...pytestArgs], {
  cwd: backendDir,
  stdio: 'inherit',
  env,
  shell: false,
});

if (result.error) {
  console.error(`[test-backend] Error executing ${pythonExe}:`, result.error.message);
  process.exit(1);
}

process.exit(result.status !== null ? result.status : 0);
