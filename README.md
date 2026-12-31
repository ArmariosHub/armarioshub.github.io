# Gestão de Armários — Serviços Operacionais Sul

Aplicativo web de gestão de armários de vestiário: dashboard com KPIs e alertas de
confirmação de uso, cadastro de armários e colaboradores, movimentações (entrega,
devolução, transferência, troca de responsável, bloqueio, manutenção e confirmação
de uso), consulta geral com filtros, lista de espera, importação/exportação em Excel
e backup em JSON.

Cor principal da identidade: **#007e74**.

## Privacidade — leia antes de publicar

Esta versão **não contém a base real nem dados pessoais**. Ela abre com dados de
demonstração identificados (nomes fictícios "Exemplo").

- **Nunca** envie para o repositório o backup JSON nem a planilha com nome, e-mail,
  telefone ou matrícula dos colaboradores.
- O `.gitignore` deste pacote já bloqueia `*.xlsx`, `*.xls`, `*.csv` e arquivos de
  backup — mantenha essas regras.
- Os dados importados ficam salvos apenas no `localStorage` do navegador de quem
  usa. Nada é enviado para o GitHub nem para qualquer servidor.
- Se o repositório for público, qualquer pessoa pode abrir o site — mas verá somente
  a demonstração, até importar a própria base no navegador dela.

## Como publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `gestao-de-armarios`).
2. Envie **todos os arquivos deste pacote** para a raiz do repositório
   (`index.html`, `css/`, `js/`, `assets/`, `README.md`, `.nojekyll`, `.gitignore`),
   pelo site do GitHub (Add file → Upload files) ou por `git push`.
3. No repositório, abra **Settings → Pages**.
4. Em **Build and deployment → Source**, escolha **Deploy from a branch**,
   branch `main` e pasta `/ (root)`. Salve.
5. Aguarde alguns minutos e abra o endereço publicado
   (`https://SEU-USUARIO.github.io/gestao-de-armarios/`).

## Como carregar a sua base

1. Abra o site publicado.
2. Vá em **Importar / Exportar → Selecionar arquivo** e escolha sua planilha Excel
   (`.xlsx`/`.xls`), um CSV ou um backup JSON.
3. Confira a prévia (novos, existentes, duplicados e inválidos) e confirme:
   *Importar somente novos* ou *Importar e atualizar existentes*.
4. Pronto: a base fica salva neste navegador. Para usar em outro computador,
   exporte o backup JSON em **Backup** e restaure lá — sem passar pelo GitHub.

Colunas reconhecidas na planilha (mesmas do modelo original):
`NÚMERO ARMÁRIO`, `LOCAL`, `NOME`, `E-MAIL`, `TELEFONE`, `MATRÍCULA`, `EMPRESA`,
`Status`, `Data Entrega chaves`, `Proxima Confirmação de Uso`, `Prédio`, `Andar`,
`Setor`, `Tipo`, `Observações`. Há um botão **Baixar modelo de planilha** na tela
de importação.

## Rodar localmente

Abra o `index.html` no navegador ou sirva a pasta com qualquer servidor estático,
por exemplo: `python3 -m http.server` e acesse `http://localhost:8000`.
A importação/exportação em Excel usa a biblioteca SheetJS via CDN, então precisa
de internet para essa função; o restante funciona offline.

## Estrutura

```
index.html      página principal
css/style.css   visual (cor principal #007e74)
js/app.js       aplicativo completo (dados no localStorage)
assets/vale.png logo oficial da Vale (arquivo enviado pelo usuário)
README.md       este arquivo
.nojekyll       publica os arquivos como estão no GitHub Pages
.gitignore      bloqueia planilhas e backups com dados pessoais
```
