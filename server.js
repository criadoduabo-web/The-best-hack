const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const axios = require('axios');
const adb = require('adbkit');
const { Server } = require('socket.io');
const adbUtil = adb.util;

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const client = adb.createClient();

const DEFAULT_GITHUB_REPOS = [
  {
    name: 'Repositório de Cheats Exemplo',
    value: 'octocat/hello-world'
  },
  {
    name: 'Script Lua Exemplo',
    value: 'octocat/Spoon-Knife'
  }
];

let connectedDevice = null;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/github/repos', (req, res) => {
  res.json(DEFAULT_GITHUB_REPOS);
});

app.get('/api/github/contents', async (req, res) => {
  const repo = req.query.repo;
  const repoPath = req.query.path || '';

  if (!repo) {
    return res.status(400).json({ error: 'Parâmetro repo é obrigatório.' });
  }

  try {
    const url = `https://api.github.com/repos/${repo}/contents/${repoPath}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'The-best-hack-app'
      }
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar conteúdo do GitHub.', details: error.message });
  }
});

app.get('/api/github/raw', async (req, res) => {
  const repo = req.query.repo;
  const repoPath = req.query.path;

  if (!repo || !repoPath) {
    return res.status(400).json({ error: 'Parâmetros repo e path são obrigatórios.' });
  }

  try {
    const url = `https://raw.githubusercontent.com/${repo}/main/${repoPath}`;
    const response = await axios.get(url, { responseType: 'text' });
    res.set('Content-Type', 'text/plain');
    res.send(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar arquivo raw do GitHub.', details: error.message });
  }
});

async function executeShell(serial, command) {
  const stream = await client.shell(serial, command);
  const output = await adbUtil.readAll(stream);
  return output.toString().trim();
}

async function connectDevice(deviceIp) {
  const [host, port = '5555'] = deviceIp.split(':');
  const serial = `${host}:${port}`;
  await client.connect(host, parseInt(port, 10));
  connectedDevice = serial;
  return serial;
}

async function pushScript(serial, filename, content) {
  const localPath = path.join(os.tmpdir(), filename);
  fs.writeFileSync(localPath, content, 'utf8');

  const remotePath = `/data/local/tmp/${filename}`;
  await client.push(serial, localPath, remotePath);
  await executeShell(serial, `chmod 755 ${remotePath}`);
  return remotePath;
}

async function runRemoteScript(serial, remotePath, language) {
  let command;

  if (language === 'lua') {
    command = `if command -v lua >/dev/null 2>&1; then lua ${remotePath}; elif command -v luajit >/dev/null 2>&1; then luajit ${remotePath}; else echo 'Lua não encontrado'; fi`;
  } else if (language === 'js') {
    command = `if command -v node >/dev/null 2>&1; then node ${remotePath}; else echo 'Node.js não encontrado'; fi`;
  } else {
    command = `echo 'Formato de script não suportado: ${language}'`;
  }

  return executeShell(serial, command);
}

io.on('connection', (socket) => {
  socket.emit('status', {
    connectedDevice,
    message: connectedDevice ? 'Dispositivo conectado' : 'Nenhum dispositivo conectado'
  });

  socket.on('connect_device', async ({ deviceIp }) => {
    try {
      const serial = await connectDevice(deviceIp);
      socket.emit('status', {
        connectedDevice: serial,
        message: `Conectado em ${serial}`
      });
    } catch (error) {
      socket.emit('error', `Falha ao conectar dispositivo: ${error.message}`);
    }
  });

  socket.on('disconnect_device', async () => {
    if (!connectedDevice) {
      socket.emit('error', 'Nenhum dispositivo conectado.');
      return;
    }

    try {
      await client.disconnect(connectedDevice);
      connectedDevice = null;
      socket.emit('status', {
        connectedDevice: null,
        message: 'Dispositivo desconectado'
      });
    } catch (error) {
      socket.emit('error', `Falha ao desconectar: ${error.message}`);
    }
  });

  socket.on('run_script', async ({ scriptName, scriptContent, language }) => {
    if (!connectedDevice) {
      socket.emit('error', 'Conecte um dispositivo antes de executar um script.');
      return;
    }

    try {
      const remotePath = await pushScript(connectedDevice, scriptName, scriptContent);
      socket.emit('log', `Script carregado em ${remotePath}`);
      const output = await runRemoteScript(connectedDevice, remotePath, language);
      socket.emit('log', output || 'Execução concluída com saída vazia.');
    } catch (error) {
      socket.emit('error', `Falha na execução do script: ${error.message}`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor iniciado em http://localhost:${PORT}`);
});
