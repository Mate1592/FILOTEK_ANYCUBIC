<h1 align="center">Filoteca 🧵</h1>

> Agradecemos a [@ACAsquare19](https://github.com/ACAsquare19) pelos seis idiomas, formatos regionais e barra adaptável.

<p align="center"><b>Estoque de filamentos para impressão 3D — visual, inteligente e offline</b></p>

<p align="center"><a href="README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt.md">Português (Brasil)</a></p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="Licença MIT" />
  <img src="https://img.shields.io/badge/Offline-4CAF50?style=flat-square" alt="Offline" />
  <img src="https://img.shields.io/badge/Version-v2.1.1-blue?style=flat-square" alt="Filoteca 2.1.1" />
</p>

> Desenvolvido pela **TermuxX solutions**, o Filoteca transforma as planilhas de filamentos em uma estante 3D interativa para sua oficina. Gerencie os carretéis, acompanhe o consumo, planeje o reabastecimento e revise os trabalhos do fatiador.

**Filoteca 2.1.1 · Windows x64**

## 🧵 Gerenciamento de carretéis e visualização 3D

Cada carretel é representado por um modelo 3D que reproduz a cor, o acabamento e a quantidade de filamento restante registrada. O volume de filamento enrolado muda conforme você atualiza o estoque; não é uma medição em tempo real feita pela impressora.

![Tema claro](docs/screenshots/gallery/01-shelf-light.png)

![Tema escuro](docs/screenshots/gallery/03-shelf-dark.png)

- Acabamentos fosco, brilhante, seda (silk, perolado), translúcido e com glitter.
- Abra um carretel para girá-lo e examiná-lo de forma interativa por todos os ângulos.
- Consulte temperaturas, custo por grama, fornecedor, local de armazenamento, data de compra e anotações em um só lugar.

![PETG Blanco nube, carretel cheio](docs/screenshots/gallery/04-spool-detail.png)

![PLA Negro carbón, 87% restante](docs/screenshots/gallery/05-spool-detail-2.png)

## 🤖 Detecção automática de trabalhos do fatiador

O Filoteca monitora em segundo plano as pastas temporárias dos fatiadores compatíveis. Os trabalhos detectados aparecem na **Bandeja de fatiados**, onde você pode conferir as prévias das mesas, o consumo estimado de filamento e as posições das cores. As correspondências sugeridas consideram a semelhança de cor, a marca e o material; confira os carretéis associados e os pesos antes de confirmar, inclusive em trabalhos multicoloridos com sistemas Anycubic ACE Pro / Kobra.

![Trabalhos detectados na Bandeja de fatiados](docs/screenshots/gallery/10-companion-tray.png)

Fatiar não é imprimir. A simples detecção de um trabalho na bandeja não desconta filamento do estoque. Para registrar o consumo, escolha o resultado da impressão:

- **Imprimi** — registra o consumo de filamento atribuído.
- **Falhou / parcial** — ajuste a porcentagem para descontar uma quantidade proporcional.
- **Não imprimi** — descarta o trabalho sem descontar filamento.

## 📊 Estatísticas da oficina

Explore o estoque com gráficos de rosca interativos por material (PLA, PETG, ABS, TPU etc.) e marca, um mapa de árvore organizado por material → marca → cor e indicadores da quantidade de carretéis, peso, valor do estoque e custo médio por grama.

![Estatísticas do estoque por material e marca](docs/screenshots/gallery/07-statistics.png)

## 🛡️ Estoque e alertas de reabastecimento

Use o histórico de consumo dos últimos 30 dias e as estimativas para planejar suas compras. Os indicadores vermelho, amarelo e verde sinalizam a urgência de reabastecimento; carretéis de reserva podem reduzir essa urgência. As estimativas dependem dos dados disponíveis e não garantem que uma impressão seja concluída.

![Previsão de reabastecimento](docs/screenshots/gallery/08-replenishment.png)

Adicione itens com estoque baixo à lista de **Compras**, organize as compras e os pedidos a caminho e registre o recebimento dos carretéis. Confira as quantidades e o orçamento antes de registrar as compras.

![Lista de compras com sugestões](docs/screenshots/gallery/09-shopping.png)

## 🛒 Adicionar e editar carretéis

Selecione marcas, materiais e cores que você usa com frequência, informe um código hexadecimal de cor ou use a paleta editável e acompanhe a prévia 3D enquanto edita um carretel.

![Adicionar um carretel](docs/screenshots/gallery/06-add-roll.png)

## 🖨️ Compatibilidade com fatiadores

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next" /><br />
      <b>Anycubic Slicer Next</b><p>Detecta trabalhos fatiados e lê as posições das cores, as prévias das mesas e as estimativas de material dos arquivos compatíveis.</p>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orcaslicer.png" width="90" alt="OrcaSlicer" /><br />
      <b>OrcaSlicer</b><p>Detecta trabalhos fatiados e lê as prévias das mesas e as posições de múltiplos materiais dos arquivos compatíveis.</p>
    </td>
  </tr>
</table>

A detecção depende dos arquivos gerados e da configuração do fatiador; não envia arquivos à impressora nem verifica automaticamente a conclusão da impressão.

## 🛠️ Ferramentas offline para a oficina de impressão 3D

- **Orçamento 3D** — estime os custos de filamento de vários carretéis (incluindo a purga), desgaste da máquina, energia elétrica, mão de obra, margem para falhas e lucro. Exporte orçamentos em TXT ou HTML. O resultado é uma estimativa com base nos dados informados.
- **Lote Fatiador** — analise vários arquivos `.gcode` ou `.3mf`, confira trabalhos com várias mesas e o estoque disponível e envie os trabalhos à Bandeja ou à calculadora de orçamento, quando houver suporte.
- **Matemática e Secagem** — estime gramas, metros e centímetros cúbicos com base na densidade do material e no diâmetro do filamento. Use perfis de tara de carretéis vazios ou uma tara medida para calcular o peso líquido de filamento restante a partir da pesagem; aplique o resultado ao estoque se quiser.
- Consulte as temperaturas de referência do bico, da mesa aquecida e da secagem, incluindo os tempos de secagem. Siga as especificações do fabricante do filamento.

## ⚙️ Ajustes, idiomas e moedas

Configure o tema (claro ou escuro), a cor de destaque, os limites de alerta, os prazos de reabastecimento e o comportamento do assistente do fatiador. A interface inclui seis idiomas: English, Español, Italiano, Português (Brasil), Deutsch e Français. Consulte o [guia de traduções e pacotes de idioma offline](docs/localization.pt.md).

Escolha uma moeda de exibição, como COP, USD, EUR ou BRL. Alterar a moeda não converte os preços já cadastrados de acordo com uma taxa de câmbio.

![Ajustes na interface anterior em espanhol](docs/screenshots/gallery/02-settings.png)

## 🔒 Offline e privacidade

Os principais recursos da oficina funcionam sem conta, assinatura ou conexão com a internet; o banco de dados é armazenado localmente. É preciso ter acesso à internet para baixar o aplicativo, abrir links da comunidade ou de doações e instalar dependências de desenvolvimento. Os recursos experimentais (Oportunidades, Mercado Livre e fatiamento de STL via MCP) não fazem parte desta versão.

## 🚀 Primeiros passos (versão portátil ou instalador)

1. [Filoteca 2.1.1 · GitHub Releases](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/tag/v2.1.1)
2. Windows 10/11 x64 · `Filoteca-Portable-2.1.1.exe` / `Filoteca-Setup-2.1.1.exe`
3. Execute o arquivo portátil sem instalá-lo ou use o instalador se preferir atalhos no menu Iniciar.

## 👥 Comunidade e contribuições

- Dúvidas e ideias: [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions).
- Relatos de erros e solicitações: [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues).

## ☕ Apoio e doações

O Filoteca é um projeto de código aberto da **TermuxX solutions** para a comunidade mundial de impressão 3D. Se ele ajuda na sua oficina, você pode apoiar seu desenvolvimento.

- Colômbia (Wompi / PSE / Nequi / Bancolombia / cartões): [Wompi](https://checkout.wompi.co/l/miKi8F).
- Pagamentos internacionais: [PayPal](https://paypal.me/matec15).

## 🛠️ Desenvolvimento e compilação local

Na raiz do repositório, com versões compatíveis do Node.js e do npm, execute:

```powershell
npm install
npm run dev
# Ctrl+C
npm run dist
```

Windows x64 · `release/`

## 📄 Licença

Distribuído sob a licença MIT, conforme declarado pelo projeto. O texto da licença não está incluído nesta cópia do código-fonte.

Desenvolvido pela **TermuxX solutions** para a comunidade maker de todo o mundo.
