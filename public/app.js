const socket = io();
const connectBtn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const deviceIpInput = document.getElementById('device-ip');
const connectionStatus = document.getElementById('connection-status');
const connectionDot = document.getElementById('connection-dot');
const deviceName = document.getElementById('device-name');
const repoList = document.getElementById('repo-list');
const scriptList = document.getElementById('script-list');
const scriptNameInput = document.getElementById('script-name');
const scriptLanguage = document.getElementById('script-language');
const scriptContent = document.getElementById('script-content');
const runScriptBtn = document.getElementById('run-script-btn');
const logs = document.getElementById('logs');

let selectedRepo = null;
let selectedRepoPath = '';
let selectedScript = null;

function setStatus(connected, text) {
  connectionStatus.textContent = text;
  connectionDot.classList.toggle('active', connected);
  connectionDot.style.backgroundColor = connected ? '#00ff00' : '#ff0000';
}

function addLog(message) {
  const line = document.createElement('div');
  line.textContent = message;
  logs.appendChild(line);
  logs.scrollTop = logs.scrollHeight;
}

async function loadRepos() {
  try {
    const response = await fetch('/api/github/repos');
    const repos = await response.json();
    repoList.innerHTML = '';

    repos.forEach((repo) => {
      const repoButton = document.createElement('button');
      repoButton.className = 'btn';
      repoButton.textContent = repo.name;
      repoButton.addEventListener('click', () => {
        selectedRepo = repo.value;
        selectedRepoPath = '';
        fetchRepoContents();
      });
      repoList.appendChild(repoButton);
    });
  } catch (error) {
    addLog(`Erro ao carregar repositórios: ${error.message}`);
  }
}

async function fetchRepoContents(path = '') {
  if (!selectedRepo) {
    addLog('Selecione um repositório primeiro.');
    return;
  }

  try {
    scriptList.innerHTML = '';
    const response = await fetch(`/api/github/contents?repo=${encodeURIComponent(selectedRepo)}&path=${encodeURIComponent(path)}`);
    const data = await response.json();

    if (Array.isArray(data)) {
      data.forEach((item) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'script-item';
        itemEl.textContent = item.name;
        itemEl.addEventListener('click', () => {
          if (item.type === 'dir') {
            selectedRepoPath = item.path;
            fetchRepoContents(item.path);
          } else {
            selectScript(item.name, item.path);
          }
        });
        scriptList.appendChild(itemEl);
      });
    } else if (data.type === 'file') {
      selectScript(data.name, data.path);
    }
  } catch (error) {
    addLog(`Erro ao buscar conteúdo do GitHub: ${error.message}`);
  }
}

async function selectScript(name, path) {
  if (!selectedRepo) {
    addLog('Selecione um repositório primeiro.');
    return;
  }

  try {
    const response = await fetch(`/api/github/raw?repo=${encodeURIComponent(selectedRepo)}&path=${encodeURIComponent(path)}`);
    const content = await response.text();
    scriptNameInput.value = name;
    scriptContent.value = content;
    scriptLanguage.value = name.endsWith('.lua') ? 'lua' : 'js';
    selectedScript = { name, path };
    addLog(`Script carregado: ${name}`);
  } catch (error) {
    addLog(`Erro ao carregar script: ${error.message}`);
  }
}

connectBtn.addEventListener('click', () => {
  const deviceIp = deviceIpInput.value.trim();
  if (!deviceIp) {
    addLog('Informe o IP do dispositivo Android.');
    return;
  }
  socket.emit('connect_device', { deviceIp });
});

disconnectBtn.addEventListener('click', () => {
  socket.emit('disconnect_device');
});

runScriptBtn.addEventListener('click', () => {
  const scriptName = scriptNameInput.value.trim() || `script-${Date.now()}.txt`;
  const content = scriptContent.value.trim();

  if (!content) {
    addLog('O conteúdo do script está vazio.');
    return;
  }

  socket.emit('run_script', {
    scriptName,
    scriptContent: content,
    language: scriptLanguage.value
  });
});

socket.on('status', (payload) => {
  const connected = Boolean(payload.connectedDevice);
  setStatus(connected, payload.message || 'Aguardando status');
  deviceName.textContent = payload.connectedDevice || 'Nenhum';
});

socket.on('log', (message) => {
  addLog(message);
});

socket.on('error', (message) => {
  addLog(`Erro: ${message}`);
});

window.addEventListener('DOMContentLoaded', () => {
  loadRepos();
  setStatus(false, 'Desconectado');
});
