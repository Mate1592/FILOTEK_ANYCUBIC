<h1 align="center">Filoteca 🧵</h1>

<p align="center">
  <b>Inventário de Filamentos para Impressão 3D — Visual, Inteligente e Projetado para Uso Offline</b>
</p>

<p align="center">
  <a href="../../README.md">🇺🇸 English</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.it.md">🇮🇹 Italiano</a> · <a href="#">🇧🇷 Português</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11%20x64-0078D6?style=flat-square&logo=windows" alt="Windows 10/11 x64" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-green?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/100%25-Offline-4CAF50?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Vers%C3%A3o-v2.1.2-blue?style=flat-square" alt="Version" />
</p>

> Desenvolvido pela **TermuxX solutions** — Um aplicativo desktop moderno que transforma planilhas tediosas de filamentos em uma estante 3D interativa para a sua oficina. Gerencie carretéis visualmente, acompanhe o consumo registrado, receba alertas inteligentes de reabastecimento e conecte-se perfeitamente ao seu fatiador.

---

## 🧵 Gestão de Carretéis e Visualização 3D

Cada carretel do seu inventário é renderizado como um **modelo 3D realista** que reflete sua cor real, o acabamento do material e o nível restante de filamento. A visualização utiliza os dados registrados no estoque.

<table>
<tr>
<td width="50%">

### ☀️ Modo Claro
![Estante Modo Claro](../screenshots/gallery/01-shelf-light.png)

</td>
<td width="50%">

### 🌙 Modo Escuro
![Estante Modo Escuro](../screenshots/gallery/03-shelf-dark.png)

</td>
</tr>
</table>

- **Nível de Filamento** — O carretel 3D reflete o peso restante registrado no seu estoque.
- **Acabamentos Autênticos de Material** — Cada carretel é exibido com seu acabamento real: fosco, brilhante, seda (perolado), translúcido ou glitter.
- **Inspeção Interativa 360°** — Clique em qualquer carretel para abrir a visualização detalhada, girar e examinar de todos os ângulos com inércia suave.
- **Detalhes Completos do Carretel** — Temperaturas, custo por grama, fornecedor, local físico de armazenamento, data de compra e anotações — tudo em um só lugar.

<table>
<tr>
<td width="50%">

![Detalhe — PETG Blanco Nube 100%](../screenshots/gallery/04-spool-detail.png)

</td>
<td width="50%">

![Detalhe — PLA Negro Carbón 87%](../screenshots/gallery/05-spool-detail-2.png)

</td>
</tr>
</table>

---

## 🤖 Detecção Automática do Fatiador

O Filoteca monitora em segundo plano as pastas configuradas do fatiador. Quando detecta um arquivo fatiado compatível, o trabalho aparece na **Bandeja Companion** sem exportação manual.

![Bandeja Companion — Trabalhos Auto-Detectados](../screenshots/gallery/10-companion-tray.png)

- **Detecção em Segundo Plano** — Os trabalhos detectados aparecem na bandeja. Um selo `Bandeja (2)` indica os trabalhos pendentes.
- **Correspondência Automática de Cores** — O Filoteca sugere carretéis compatíveis quando possível, com base em cor, marca, material e outros critérios do estoque.
- **Suporte Multicolorido** — Controle do peso estimado de filamento por slot em arquivos fatiados multimateriais compatíveis.
- **Você Decide o Que Conta** — Os trabalhos da bandeja são descontados quando você confirma seu uso:
  - ✅ **"Imprimi"** — Usa os gramas estimados registrados para descontar o estoque dos carretéis associados.
  - ⚠️ **"Falhou / Parcial"** — Ajuste a porcentagem realmente utilizada.
  - ❌ **"Não Imprimi / Descartar"** — Sem desconto, trabalho arquivado.

---

## 📊 Estatísticas e Indicadores da Oficina

Um painel analítico integrado oferece uma visão geral de todo o estoque da sua oficina com gráficos interativos e indicadores-chave de desempenho.

![Painel de Estatísticas — Materiais, Marcas e KPIs](../screenshots/gallery/07-statistics.png)

- **Distribuição por Material** — Veja como seu estoque se divide por tipo de filamento (PLA, PETG, ABS, TPU, etc.) com gráficos de rosca interativos.
- **Panorama de Marcas** — Compare o peso restante de filamento por marca.
- **KPIs da Oficina** — Total de carretéis, peso total em estoque, valor total do inventário (na sua moeda local) e custo médio por grama para carretéis com preço e peso inicial positivos.
- **Visualização em Treemap** — Veja os carretéis com filamento restante organizados por material → marca → cor.

---

## 🛡️ Estoque Inteligente e Alertas de Reabastecimento

Planeje as compras com estimativas de reabastecimento e alertas baseados no consumo quando houver informações suficientes.

![Previsão Inteligente de Reabastecimento](../screenshots/gallery/08-replenishment.png)

- **Previsão de Consumo** — Estima o esgotamento por produto a partir do consumo dos últimos 30 dias, recorrendo a 90 dias ou a uma estimativa manual quando disponível.
- **Alertas Semáforo** — 🔴 Crítico (compre agora), 🟡 Em breve (planeje), 🟢 Pronto (tudo certo); também indica pedidos a caminho ou dados insuficientes.
- **Detecção de Carretéis Reserva** — Já tem um rolo lacrado de reposição? O Filoteca detecta e ajusta a urgência.
- **Lista de Compras em Um Clique** — Adicione carretéis com baixo estoque diretamente à sua lista de compras.

![Lista de Compras com Sugestões Automáticas](../screenshots/gallery/09-shopping.png)

---

## 🛒 Adicionar e Editar Carretéis

Cadastre novos rolos de filamento rapidamente com chips de marca, paleta de cores hexadecimal, presets de material e uma prévia 3D ao vivo que atualiza enquanto você digita.

![Modal para Adicionar Novo Carretel](../screenshots/gallery/06-add-roll.png)

---

## 🖨️ Compatibilidade com Fatiadores

<table>
  <tr>
    <td align="center" width="50%">
      <img src="../assets/anycubic-slicer-next.png" width="90" alt="Anycubic Slicer Next Gen" />
      <br /><br />
      <b>Anycubic Slicer Next Gen</b>
      <br />
      <code>Detecção de arquivos do fatiador</code>
      <p>Detecção de arquivos fatiados compatíveis, slots multicoloridos, prévias quando disponíveis e estimativas de material.</p>
    </td>
    <td align="center" width="50%">
      <img src="../assets/orcaslicer.png" width="90" alt="OrcaSlicer" />
      <br /><br />
      <b>OrcaSlicer</b>
      <br />
      <code>Detecção de arquivos do fatiador</code>
      <p>Detecção de arquivos fatiados compatíveis, slots multimateriais, miniaturas de mesa quando disponíveis e estimativas de material.</p>
    </td>
  </tr>
</table>

A detecção depende de arquivos compatíveis e pastas monitoradas; não há garantia de compatibilidade com todas as versões do fatiador ou configurações da impressora.

---

## 🛠️ Ferramentas Offline de Oficina 3D

O Filoteca 2.x reúne um conjunto dedicado de utilitários offline para agilizar seu negócio de impressão 3D e o dia a dia na oficina:

- **💰 Calculadora de Custos e Orçamentos** — Estime custos de filamento (múltiplos carretéis e purga), desgaste da máquina, energia elétrica (potência e tarifa kWh configuráveis), mão de obra, margem de risco e lucro. Exporte orçamentos profissionais prontos para clientes em texto ou HTML sem internet. Se um material com consumo registrado tiver ambos os campos de preço vazios, é necessário confirmar antes de copiar ou salvar o orçamento.
- **📦 Inspetor de Lotes do Fatiador** — Arraste vários arquivos compatíveis `.gcode` ou `.3mf` de uma vez. Analise impressões com múltiplas mesas, verifique o consumo acumulado frente ao seu estoque real, detecte faltas antes de iniciar impressões longas e envie lotes direto para a Bandeja ou para o Orçamentador.
- **⚖️ Matemática de Filamento e Estimador por Balança (Tara)** — Estime conversões entre gramas, metros e centímetros cúbicos ($cm^3$) usando densidades predefinidas para 11 materiais (PLA, PETG, ABS, ASA, TPU, PA/Nylon, PC, etc.) e um perfil genérico. Pese rolos parciais e desconte a tara predefinida do carretel vazio (Bambu Lab, Prusament, eSUN, SUNLU, Polymaker, Elegoo, Anycubic) para estimar e atualizar o peso líquido em um clique.
- **🌡️ Guia Térmico e de Secagem** — Tabela de referência rápida para temperaturas de bico, mesa aquecida, secagem e tempo em horas para os perfis de materiais incluídos.

---

## ⚙️ Configurações Totalmente Personalizáveis

Configure tema, cor de destaque, idioma, limites de alerta, prazos de reabastecimento e comportamento do companion do fatiador — tudo em um painel limpo.

![Painel de Configurações](../screenshots/gallery/02-settings.png)

---

## 🌍 Multi-Idioma, Moeda Local e Temas

- **6 Idiomas Integrados** — English 🇺🇸, Español 🇨🇴, Português 🇧🇷, Italiano 🇮🇹, Deutsch 🇩🇪 e Français 🇫🇷. [Guia de traduções](../localization/localization.pt.md).
- **Suporte a Moeda Local** — COP (\$), USD (\$), EUR (€), BRL (R\$) e mais.
- **Modos Escuro e Claro** — Estética maker refinada pensada para a sua oficina.

---

## 🔒 Armazenamento Local e Uso Offline

Os dados de carretéis, preços e histórico ficam armazenados localmente no PC. O uso básico do estoque não exige conta, serviço em nuvem ou assinatura. Links externos, downloads e conteúdo online opcional podem exigir internet.

---

## 🚀 Download para Windows 10/11 x64

Windows x64 é o alvo de compilação. Faça um backup antes de mudar de versão ou variante de distribuição; verifique a compatibilidade e o comportamento de backup/restauração no seu ambiente.

- **[Instalador · recomendado](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Setup-2.1.2.exe)**. Instale uma vez e abra o Filoteca pelo menu Iniciar.
- **[Portátil](https://github.com/Mate1592/FILOTEK_ANYCUBIC/releases/download/v2.1.2/Filoteca-Portable-2.1.2.exe)**. Clique duas vezes para usar sem instalar. Os arquivos são extraídos automaticamente a cada abertura, o que pode levar mais tempo.

---

## 👥 Comunidade e Participação

- **Discussões e Ideias:** [GitHub Discussions](https://github.com/Mate1592/FILOTEK_ANYCUBIC/discussions)
- **Relato de Bugs e Sugestões:** [GitHub Issues](https://github.com/Mate1592/FILOTEK_ANYCUBIC/issues)
- **Colaboradores:** Agradecimento especial a [@ACAsquare19](https://github.com/ACAsquare19) pela contribuição dos 6 idiomas, formatos regionais e melhorias na barra adaptável.

---

## ☕ Apoio e Doações

O Filoteca é um projeto criado pela **TermuxX solutions** para a comunidade global de impressão 3D. Se ele ajuda a organizar sua oficina e economizar filamento, considere apoiar seu desenvolvimento:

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
