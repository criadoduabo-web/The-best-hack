# The-best-hack

Painel web experimental para carregar scripts de repositórios GitHub e enviar para dispositivos Android via ADB WiFi.

## Instalação

1. Instale dependências:

```bash
npm install
```

2. Inicie o servidor:

```bash
npm start
```

3. Acesse `http://localhost:3000` no navegador.

## Como usar

- Informe o IP do dispositivo Android no formato `192.168.x.x:5555`.
- Selecione um repositório GitHub.
- Escolha um arquivo de script e envie para o dispositivo.

## Observações

- O projeto é uma estrutura de painel web e demonstração de integração com GitHub e ADB.
- O dispositivo Android deve aceitar conexões ADB via WiFi.
- Scripts externos não são fornecidos aqui; o backend busca arquivos a partir de repositórios GitHub públicos.
