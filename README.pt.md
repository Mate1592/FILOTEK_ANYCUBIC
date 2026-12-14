<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>Inventário de Filamentos para Impressão 3D — Visual, Inteligente e 100% Offline</b>
</p>

<p align="center">
  <a href="README.md">🇺🇸 English</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.it.md">🇮🇹 Italiano</a> · <a href="#">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Vers%C3%A3o-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Desenvolvido pela **TermuxX solutions** — Um aplicativo desktop moderno que transforma planilhas tediosas de filamentos em uma estante 3D interativa para a sua oficina. Gerencie carretéis visualmente, acompanhe o consumo em tempo real, receba alertas inteligentes de reabastecimento e conecte-se perfeitamente ao seu fatiador.

---

## 🧵 Gestão de Carretéis e Visualização 3D

Cada carretel do seu inventário é renderizado como um **modelo 3D realista** que reflete sua cor real, o acabamento do material e o nível restante de filamento. Chega de adivinhar quanto sobrou no rolo — basta olhar.

<table>
<tr>
<td width="50%">

### ☀️ Modo Claro
![Estante Modo Claro](docs/screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Modo Escuro
![Estante Modo Escuro](docs/screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Nível de Filamento em Tempo Real** — O carretel 3D diminui proporcionalmente ao peso restante real. Um carretel com 30% parece um carretel com 30%.
- **Acabamentos Autênticos de Material** — Cada carretel é exibido com seu acabamento real: fosco, brilhante, seda (perolado), translúcido ou glitter.
- **Inspeção Interativa 360°** — Clique em qualquer carretel para abrir a visualização detalhada, girar e examinar de todos os ângulos com inércia suave.
- **Detalhes Completos do Carretel** — Temperaturas, custo por grama, fornecedor, local físico de armazenamento, data de compra e anotações — tudo em um só lugar.

<table>
<tr>
<td width="50%">

![Detalhe — PETG Blanco Nube 100%](docs/screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Detalhe — PLA Negro Carbón 87%](docs/screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Detecção Automática do Fatiador

O Filoteca monitora a pasta temporária do seu fatiador em segundo plano. No instante em que você fatia um modelo, ele aparece automaticamente na **Bandeja Companion** do Filoteca — sem exportações manuais, sem arrastar e soltar, sem procurar pastas.

![Bandeja Companion — Trabalhos Auto-Detectados](docs/screenshots/gallery/10-companion-tray.png)

- **Detecção Instantânea em Segundo Plano** — Fatie seu modelo e o Filoteca captura tudo silenciosamente. Um selo discreto `Bandeja (2)` acende na barra de título.
- **Correspondência Automática de Cores** — Cada slot de cor é associado automaticamente ao melhor carretel do seu estoque com base em semelhança de cor, marca e material.
- **Suporte Multicolorido Completo** — Compatibilidade total com sistemas multimateriais (Anycubic ACE Pro / Série Kobra) com controle de peso por slot.
- **Você Decide o Que Conta** — Nada é descontado sem a sua confirmação:
  - ✅ **"Imprimi"** — Desconta os gramas exatos do seu estoque.
  - ⚠️ **"Falhou / Parcial"** — Ajuste a porcentagem realmente utilizada.
  - ❌ **"Não Imprimi / Descartar"** — Sem desconto, trabalho arquivado.

---

## 📊 Estatísticas e Indicadores da Oficina

Um painel analítico integrado oferece uma visão geral de todo o estoque da sua oficina com gráficos interativos e indicadores-chave de desempenho.

![Painel de Estatísticas — Materiais, Marcas e KPIs](docs/screenshots/gallery/07-statistics.png)

- **Distribuição por Material** — Veja como seu estoque se divide por tipo de filamento (PLA, PETG, ABS, TPU, etc.) com gráficos de rosca interativos.
- **Panorama de Marcas** — Acompanhe quais marcas dominam sua estante e compare o valor do estoque entre fornecedores.
- **KPIs da Oficina** — Total de carretéis, peso total em estoque, valor total do inventário (na sua moeda local) e custo médio por grama.
- **Visualização em Treemap** — Veja cada carretel organizado hierarquicamente por material → marca → cor.

---

## 🛡️ Estoque Inteligente e Alertas de Reabastecimento

Nunca mais fique sem filamento no meio de uma impressão. O Filoteca acompanha seus padrões de consumo e avisa antes que seja tarde.

![Previsão Inteligente de Reabastecimento](docs/screenshots/gallery/08-replenishment.png)

- **Previsão de Consumo** — Monitora seu uso dos últimos 30 dias por carretel e estima quando ele vai acabar.
- **Alertas Semáforo** — 🔴 Crítico (compre agora), 🟡 Em breve (planeje), 🟢 Pronto (tudo certo).
- **Detecção de Carretéis Reserva** — Já tem um rolo lacrado de reposição? O Filoteca detecta e ajusta a urgência.
- **Lista de Compras em Um Clique** — Adicione carretéis com baixo estoque diretamente à sua lista de compras.

![Lista de Compras com Sugestões Automáticas](docs/screenshots/gallery/09-shopping.png)

---

## 🛒 Adicionar e Editar Carretéis

Cadastre novos rolos de filamento rapidamente com chips de marca, paleta de cores hexadecimal, presets de material e uma prévia 3D ao vivo que atualiza enquanto você digita.

![Modal para Adicionar Novo Carretel](docs/screenshots/gallery/06-add-roll.png)

---

## 🖨️ Compatibilidade com Fatiadores

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>✅ Suporte Nativo Ativo</code>
      <p>Detecção automática de projetos fatiados, slots multicoloridos, prévias de mesa e estimativas de material.</p>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>✅ Suporte Nativo Ativo</code>
      <p>Detecção automática de projetos fatiados, miniaturas de mesa, slots multimateriais e suporte companion em tempo real.</p>
    </td>
  </tr>
</table>

---

## 🛠️ Ferramentas Offline de Oficina 3D

O Filoteca 2.x reúne um conjunto dedicado de utilitários offline para agilizar seu negócio de impressão 3D e o dia a dia na oficina:

- **💰 Calculadora de Custos e Orçamentos** — Calcule com precisão custos de filamento (múltiplos carretéis e purga), desgaste da máquina, energia elétrica (potência e tarifa kWh configuráveis), mão de obra, margem de risco e lucro. Exporte orçamentos profissionais prontos para clientes em texto ou HTML sem internet.
- **📦 Inspetor de Lotes do Fatiador** — Arraste dezenas de arquivos `.gcode` ou `.3mf` de uma vez. Analise impressões com múltiplas mesas, verifique o consumo acumulado frente ao seu estoque real, detecte faltas antes de iniciar impressões longas e envie lotes direto para a Bandeja ou para o Orçamentador.
- **⚖️ Matemática de Filamento e Estimador por Balança (Tara)** — Conversões físicas precisas entre gramas, metros e centímetros cúbicos ($cm^3$) em 12 materiais (PLA, PETG, ABS, ASA, TPU, PA/Nylon, PC, etc.). Pese rolos parciais em uma balança comum e desconte a tara do carretel vazio (Bambu, Prusa, eSun, Sunlu, Polymaker, Creality, Anycubic) para atualizar o peso líquido em um clique.
- **🌡️ Guia Térmico e de Secagem** — Tabela de referência rápida para temperaturas de bico, mesa aquecida, secagem e tempo em horas para todos os filamentos técnicos.

---

## ⚙️ Configurações Totalmente Personalizáveis

Configure tema, cor de destaque, idioma, limites de alerta, prazos de reabastecimento e comportamento do companion do fatiador — tudo em um painel limpo.

![Painel de Configurações](docs/screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Idioma, Moeda Local e Temas

- **6 Idiomas Integrados** — English 🇺🇸, Español 🇨🇴, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪 e Français 🇫🇷. [Guia de traduções](docs/localization/localization.pt.md).
- **Suporte a Moeda Local** — COP (\$), USD (\$), EUR (€), BRL (R\$) e mais.
- **Modos Escuro e Claro** — Estética maker refinada pensada para a sua oficina.

---

## 🔒 100% Offline e Privado

Seus dados nunca saem do seu computador. Sem contas, sem nuvem, sem internet obrigatória, sem assinaturas. Todos os dados de carretéis, preços e histórico ficam armazenados localmente no seu PC.

---

## 🚀 Download para Windows 10/11 x64

- **[Instalador · recomendado](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Instale uma vez e abra o Filoteca pelo menu Iniciar para uma inicialização mais rápida.
- **[Portátil](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Clique duas vezes para usar sem instalar. Os arquivos são extraídos automaticamente a cada abertura, o que pode levar mais tempo.

---

## 👥 Comunidade e Participação

- **Discussões e Ideias:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Relato de Bugs e Sugestões:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Colaboradores:** Agradecimento especial a [@ACAsquare19](https://github.com/ACAsquare19) pela contribuição dos 6 idiomas, formatos regionais e melhorias na barra adaptável.

---

## ☕ Apoio e Doações

O Filoteca é um projeto open-source criado pela **TermuxX solutions** para a comunidade global de impressão 3D. Se ele ajuda a organizar sua oficina e economizar filamento, considere apoiar seu desenvolvimento:

### Colômbia 🇨🇴 (Pagamentos Locais)
- **Wompi / PSE / Nequi / Bancolombia / Cartões:**
  👉 [checkout.wompi.co/l/miKi8F](https://checkout.wompi.co/l/miKi8F)

### Global 🌎 (Pagamentos Internacionais)
- **PayPal:**
  👉 [paypal.me/matec15](https://paypal.me/matec15)

---

## 🛠️ Desenvolvimento e Compilação Local

```powershell
# 1. Instalar dependências
npm install

# 2. Executar em modo de desenvolvimento
npm run dev

# 3. Compilar versão portátil (.exe)
npm run dist:portable
```

---

## 📄 Licença

Distribuído sob a Licença MIT.

---

<p align="center">Desenvolvido com dedicação pela <b>TermuxX solutions</b> para a comunidade maker global.</p>
