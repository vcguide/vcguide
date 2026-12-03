import "dotenv/config";

const HOST = "vcguide.com.br";
const BASE_URL = `https://${HOST}`;
const KEY = (process.env.INDEXNOW_KEY || "").trim();

if (!KEY) {
  console.error("Erro: defina INDEXNOW_KEY no .env antes de executar o envio.");
  process.exit(1);
}

const urlList = [
  `${BASE_URL}/`,
  `${BASE_URL}/progresso`,
  `${BASE_URL}/progresso/historia`,
  `${BASE_URL}/progresso/finais`,
  `${BASE_URL}/progresso/colecionaveis`,
  `${BASE_URL}/progresso/colecoes-veiculos`,
  `${BASE_URL}/progresso/animais`,
  `${BASE_URL}/progresso/trofeus`,
  `${BASE_URL}/progresso/desafios`,
  `${BASE_URL}/outfits`,
  `${BASE_URL}/veiculos`,
  `${BASE_URL}/veiculos/builds`,
  `${BASE_URL}/veiculos/comparar`,
  `${BASE_URL}/veiculos/melhor-carro-para`,
  `${BASE_URL}/veiculos/carros-gratis`,
  `${BASE_URL}/easter-eggs`,
  `${BASE_URL}/codigos`,
  `${BASE_URL}/sobre`,
];

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: `${BASE_URL}/api/indexnow/key.txt`,
  urlList,
};

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload),
});

if (!response.ok) {
  const body = await response.text().catch(() => "");
  console.error(`IndexNow falhou (${response.status}): ${body}`);
  process.exit(1);
}

console.log(
  `IndexNow aceito (${response.status}): ${urlList.length} URLs enviadas para Bing/DuckDuckGo/Yahoo/Ecosia/Yandex.`
);
