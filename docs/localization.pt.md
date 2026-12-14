# Catálogos de tradução e pacotes de idioma offline

[English](localization.md) · [Español](localization.es.md) · [Italiano](localization.it.md) · [Português (Brasil)](localization.pt.md)

[Voltar ao README](../README.pt.md)

O Filoteca 2.1.1 inclui seis catálogos da interface em arquivos JSON separados, com codificação UTF-8, na pasta `src/shared/locales/`:

- `src/shared/locales/es.json` (espanhol — catálogo de referência)
- `src/shared/locales/en.json` (inglês)
- `src/shared/locales/pt.json` (português do Brasil)
- `src/shared/locales/it.json` (italiano)
- `src/shared/locales/de.json` (alemão)
- `src/shared/locales/fr.json` (francês)

## Editar as traduções incluídas

1. Edite os valores correspondentes em `src/shared/locales/<lang>.json`.
2. Preserve exatamente os marcadores nomeados, como `{count}`, `{grams}`, `{name}` e `{hex}`, inclusive a quantidade de ocorrências. Não altere chaves, nomes de produtos nem identificadores.
3. Ao adicionar uma chave, inclua-a nos seis arquivos JSON.
4. Na raiz do repositório, valide a correspondência das chaves, os marcadores e as referências. Com Python 3 e as dependências de desenvolvimento instaladas, execute:

```sh
python scripts/check-locales.py
npm run typecheck
npm run test:tools
npm run test:localization
```

## Pacote de idioma offline opcional (`translations.v1.json`)

O aplicativo para desktop aceita um pacote local opcional que substitui textos na inicialização, sem acesso à internet nem alterações no banco de dados.

1. Copie os seis arquivos JSON de `src/shared/locales/` para uma pasta de trabalho (por exemplo, `edited-catalogs/`) e edite apenas os valores de texto que deseja substituir. Use os catálogos da mesma versão do aplicativo instalado.
2. Na raiz do repositório, gere um pacote compacto contendo apenas as alterações:

```sh
python scripts/make-language-pack.py edited-catalogs translations.v1.json
```

3. Use **Ajustes → Abrir pasta de dados** para localizar a pasta de dados do usuário do Filoteca. Encerre o Filoteca por completo (inclusive o processo na bandeja do sistema, se estiver ativado) e coloque `translations.v1.json` nessa pasta, ao lado de `filoteca.db`. Não substitua nem edite o banco de dados.
4. Reinicie o Filoteca. Apenas as chaves modificadas são substituídas; as demais entradas continuam usando os catálogos incluídos.

## Segurança e validação

Se `translations.v1.json` não passar na validação (UTF-8 ou JSON inválidos, estrutura ou versão incorreta do pacote, tamanho acima de 1 MiB, idioma ou chave desconhecidos, par idioma/chave duplicado, texto vazio, caracteres de controle não permitidos ou U+FFFD, valor com mais de 8192 unidades de código UTF-16 ou marcadores `{placeholder}` que não correspondem), o pacote inteiro é rejeitado e o Filoteca usa os catálogos incluídos. Remova ou renomeie `translations.v1.json` e reinicie o aplicativo para restaurar todas as traduções padrão.

As substituições também se aplicam às caixas de diálogo nativas e às ações da bandeja do sistema, aos erros de backup, às exportações de orçamentos e às descrições de materiais.

Para um pacote criado para uma versão anterior, confira cada chave e seus marcadores em relação aos catálogos atuais. Gere novamente o pacote a partir de uma cópia dos catálogos atuais. O Filoteca não tenta adivinhar quais chaves substituem as que foram renomeadas. Um pacote pode substituir textos existentes, mas não cadastrar um novo idioma da interface.
