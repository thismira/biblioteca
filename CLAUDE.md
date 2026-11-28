# Minha Biblioteca — biblioteca pessoal virtual

Site de presente: uma biblioteca virtual para uma leitora registrar seus
livros. A tela inicial é uma "sala" com estantes em miniatura (automáticas e
criadas por ela); clicar numa estante faz ela crescer e virar a estante
grande, com lombadas (cor extraída da borda esquerda da capa). Página de cada
livro (status, progresso, datas, nota, resenha, trechos, playlist do
Spotify), ordenação com animação FLIP, modo "Personalizado" com arrastar e
soltar, lista de desejos com link para a Amazon UK e backup em JSON.

## Regras de trabalho (obrigatórias)
- **Responder sempre em português.**
- **Explicar cada decisão em linguagem simples antes de executar.** O dono do
  projeto é iniciante.
- **Nunca apagar dados de livros sem pedir confirmação** — isso inclui limpar o
  localStorage, sobrescrever dados ao importar backup ou rodar scripts de teste
  que substituam a biblioteca.
- Acessar dados **somente** por `js/data/db.js`. Nenhum outro arquivo usa
  `localStorage` diretamente (só o `local-store.js`, para ler a biblioteca
  antiga do navegador; a supabase-js guarda ali a sessão de login).
- Desktop primeiro, mas não usar soluções que impeçam a versão para celular
  (pointer events em vez de eventos de mouse, layouts que se redistribuem).
- Um commit a cada funcionalidade que funcionar, testada no preview.
- Testes no preview usam os dados reais do navegador: prefira estantes e
  livros temporários criados para o teste. Se precisar mexer em algo dela
  (ordens, arrumação), guarde antes uma cópia que sobreviva a recarregar a
  página (ex.: `sessionStorage`) e restaure ao final.

## Tecnologia
- HTML, CSS e JavaScript puros, com módulos ES (`<script type="module">`).
  Sem bibliotecas e sem etapa de build.
- Site estático, publicável no GitHub Pages. Rotas com `#` (ex.: `#/livro/id`).
- Rodar localmente: `python3 servidor-local.py` (porta 8080, envia
  `Cache-Control: no-store` — o `http.server` comum deixava o navegador usar
  JS antigo do cache). Módulos não funcionam abrindo o arquivo com duplo
  clique.
- Dados: **Supabase** (nuvem) via `js/data/supabase-store.js`, com login
  por e-mail e senha. Detalhes na seção "Supabase" abaixo.

## Estrutura
- `index.html` — página única.
- `css/` — `base.css` (cores, fontes, componentes), `shelf.css`,
  `room.css` (sala, cabeçalho da estante aberta, escolher livros),
  `wishlist.css` (lista de desejos),
  `add-book.css` (cadastro e chips de categoria), `detail.css` (página do
  livro, confirmações, editor de foto).
- `js/main.js` — inicialização, telas e rotas: `#/` (sala), `#/estante/<id>`
  (estante aberta), `#/livro/<id>` (página do livro por cima da tela
  atual). "Voltar" do navegador funciona em todas.
- `js/data/` — `db.js` (fachada) e `local-store.js` (implementação).
- `js/services/` — Open Library, cor da lombada, Spotify, Amazon.
  - `openlibrary.js`: busca (PT ou EN) sem pedir a lista de ISBNs (pode ter
    milhares); mostra o título da edição que bateu com a busca.
    `getEditions(workKey, lang)` usa a Query API (`/query.json`), que filtra
    o idioma no servidor — a lista comum `/editions.json` vem misturada e
    quase não traz edições em português. Capa, páginas e ISBN vêm da edição
    escolhida. `suggestCategories()` traduz assuntos para categorias em PT.
    Velocidade: todo pedido passa por `getJson()` — respostas guardadas na
    memória (repetir busca/edições é instantâneo) e, se a Open Library não
    responder em 4 s, o mesmo pedido é feito de novo e vale o que chegar
    primeiro. O cadastro pede a busca em duas versões ao mesmo tempo:
    `quick: true` (sem a edição que bateu, ~1 s mais rápida) aparece
    primeiro e a completa atualiza os mesmos itens. Passar o mouse/focar um
    resultado já busca as edições (`prefetchEditions`).
- `js/ui/` — estante, ordenação, FLIP, arrastar, página do livro, cadastro,
  lista de desejos, backup, diálogos.
  - `spine-color.js`: cor da lombada = cor dominante (baldes de cor, não
    média) da faixa esquerda da capa (2%–8% da largura). Se a "capa" for
    foto do livro sobre fundo claro (cantos claros e iguais), acha a borda
    do livro e ignora o fundo. Fila de uma capa por vez. O servidor de capas
    falha às vezes (e a resposta de erro vem sem CORS): a capa volta para a
    fila após 3 s (tentando a versão `-M`) e após 8 s; carga > 15 s = falha. Ao mudar a regra,
    aumente `SPINE_COLOR_VERSION`: `spineColorSource` ("v<n>:<capa>")
    faz as cores antigas serem refeitas. A cor escolhida à mão fica em
    `spineColorCustom` e tem prioridade (`spineColor()` em `shelf.js`).
  - `shelf-defs.js`: quais estantes existem. Automáticas (`AUTO_SHELVES`):
    Lendo agora (capas de frente), Favoritos, Todos os livros, Quero ler,
    Lidos — as vazias somem da sala, menos "Todos os livros". As criadas por
    ela ficam em `settings.shelves` (db.js: `addShelf`, `renameShelf`,
    `deleteShelf`, `setShelfBooks`, `setBookShelves`); um livro pode estar
    em várias (como playlists) e `bookIds` guarda a ordem da arrumação.
  - `room.js`: a sala — miniaturas das estantes (plaquinha, prévia das
    lombadas ou mini capas, contagem) + cartão "Nova estante". As
    lombadinhas copiam a lombada grande em escala 0,3: volume, trama, o
    mesmo acabamento (`spineFinish()` em shelf.js), risquinhos de título e
    autor, pontinho dourado nos favoritos. Estante cheia (>16): os 3 últimos
    ficam deitados numa pilha; não cheia: o último fica inclinado. Hover na
    miniatura: os livros sobem em onda. `fitNiche()` ajusta telas estreitas
    (pilha vira livros em pé, tira livros/capas do fim até caber). Abrir uma
    estante: a miniatura cresce até a estante grande (`growFrom`, FLIP, em
    `main.js`); voltar: o inverso.
  - `reading-shelf.js`: estante "Lendo agora" com a CAPA de frente,
    barrinha de progresso e "32% · pág. 152"; o mais recente primeiro. Em
    telas estreitas as capas encolhem para caberem 2.
  - `sort.js`: critérios ("personalizado", "cor", "titulo", "autor",
    "data", "categoria", "nota"). Cor = arco-íris pela matiz da `spineColor()` em
    faixas de 15°, do claro ao escuro em cada faixa; brancos/cinzas/pretos no
    fim. Título ignora artigos iniciais; autor pelo sobrenome; data = término
    (ou início) mais recente primeiro. Cada estante guarda o seu critério
    (`settings.shelfSort`, `db.getShelfSort/setShelfSort`); a "Lendo agora"
    tem ordem automática e não mostra o seletor (`canSort`).
  - Filtro por nota (estante aberta, em `main.js`): botões 5★…1★ e "sem
    nota", vários ao mesmo tempo; mostra "7 de 39 livros". Guardado só na
    memória (`ratingFilters`, por estante) — ao recarregar, tudo volta a
    aparecer. Usa `flipReorder` para fechar/abrir os espaços.
  - Busca na estante aberta (`#busca-estante`, em `main.js`): filtra
    enquanto ela digita (título, autor, categorias, estantes; sem acentos —
    `matchesSearch()` em search.js), soma com o filtro de nota, Esc limpa.
    Também só na memória (`textFilters`, por estante); a animação espera
    180 ms de pausa na digitação.
  - `search.js`: busca na sala (título, autor, categorias, nomes das
    estantes; ignora acentos). Resultado abre a página do livro saindo da
    capinha (a lista só fecha 400 ms depois, senão a animação perde o ponto
    de partida). Sem resultado: "+ Adicionar este livro" abre o cadastro já
    buscando o texto (`openAddBook(query)`).
  - `flip.js`: `flipReorder(elements, change)` — anima a reorganização
    (First/Last/Invert/Play): o livro sobe, flutua e se encaixa, em onda,
    total ~1 s (PER_BOOK 620 ms + atraso escalonado). Só `transform`;
    fora da tela não anima; trocar no meio parte da posição atual (cancela
    as animações em andamento); livros que reaparecem surgem suavemente.
    Testado: 300 livros a ~58 fps.
  - `drag.js`: arrastar e soltar (pointer events). Mouse: vira arraste
    após 6 px; toque: segurar 350 ms (mexer antes = rolagem). Cópia
    ("fantasma") segue o ponteiro; o original vira a "vaga"; os outros
    deslizam (FLIP curto de 200 ms); rolagem automática perto das bordas;
    Esc cancela; o clique depois de soltar é ignorado. Usa posições sem a
    animação (`cacheLayout`) e ignora o ponteiro sobre a própria vaga para
    não tremer. Em `main.js`: `adoptCurrentOrder()` (arrastar em outra ordem
    vira "Personalizado" partindo da ordem da tela; nas automáticas só os
    lugares dos livros daquela estante são reordenados) e `saveMove()`
    (encaixa entre os mesmos vizinhos visíveis — funciona com filtro de
    nota). A estante não é redesenhada no meio de um arraste.
  - Lista de desejos: livros com `location: "desejos"` (não aparecem nas
    estantes). Na sala é um cartão próprio (papel com fita, `room.js`);
    abre como a "estante" especial `#/estante/desejos` (`WISHLIST` e
    `wishlistBooks()` em shelf-defs.js). `wishlist.js` desenha os cartões
    (reaproveitados, para o campo de preço não perder o foco): capa, link
    "Ver na Amazon UK" + "não abriu? procurar pelo Google" (busca
    `site:amazon.co.uk`, plano B quando a Amazon responde "We're sorry")
    (`services/amazon.js`: título+autor, só um link —
    nunca consultar a Amazon; o ISBN da Open Library costuma ser de edição
    que a Amazon UK não vende, e a busca por ele voltava vazia), preço visto (£) + data (hoje ao
    preencher o preço), "Comprei!" (pergunta Físico/Kindle com
    `chooseDialog`, a capa voa até "← Sala" e o livro vira "quero ler" na
    estante) e "remover" (com confirmação). No cadastro: "Guardar em:
    Estante / Lista de desejos" (`openAddBook(query, { destination })`).
    A busca da sala também acha desejos.
  - `backup.js` (botão "Backup" no topo): exportar tudo
    (`backup-biblioteca-AAAA-MM-DD.json`, de `db.exportAll()`), importar
    backup (valida `app: "minha-biblioteca"`, mostra resumo, confirma) e
    importar do Goodreads ("Juntar" pula repetidos por ISBN ou
    título+autor; "Substituir" confirma). Antes de substituir, baixa
    sozinho `…-antes-de-substituir.json`. Importação busca capa/categorias
    na Open Library (`findBook()`: ISBN, depois título+autor; 4 por vez,
    com barra de progresso; ~90% acham capa). `db.addBooks()` grava vários
    livros de uma vez; `importAll`/`addBooks` só mudam a memória depois de
    salvar (erro de espaço = nada muda).
  - `services/goodreads.js`: lê a planilha oficial (`.csv`, com estantes e
    resenhas) ou a página da lista salva pelo navegador
    (`/review/list/<id>?print=true`, para a lista de um amigo; várias
    páginas, sem repetir). A página não traz estantes: status deduzido
    (começou sem terminar = lendo; leu ou deu nota = lido; senão quero
    ler). Tira subtítulo (": …") e série; "Sobrenome, Nome" vira "Nome
    Sobrenome"; Kindle/ebook = formato kindle. O feed RSS do Goodreads não
    funciona mais (404) e a lista pede login — não tentar buscar online.
  - `shelf-books-picker.js`: lista com caixinhas para escolher os livros de
    uma estante dela: busca sem acentos (título, autor, categoria), filtros
    por status, categoria e nota, "Só os marcados", e "Marcar/Desmarcar
    todos" que valem só para os livros visíveis no filtro.
  - `findPlace(id)` em `main.js` acha o livro na estante aberta (capa ou
    lombada); usado pelas animações de abrir/fechar e de chegada.
  - `book-detail.js`: página do livro (um `<dialog>` em tela cheia).
    Abre com o livro saindo da prateleira, girando (rotateY) e virando capa;
    fecha pelo caminho inverso. Rotas: `#/livro/<id>` (tratadas em
    `main.js`; "voltar" do navegador fecha). Tudo salva na hora. Animações
    usam `done()` (tempo máximo) e um pedido de fechar durante a abertura é
    guardado e executado depois — não remover essas proteções.
  - `quotes.js`: trechos favoritos na página do livro, num carrossel (um
    por vez; setas, bolinhas, arrastar com o dedo via pointer events, setas
    do teclado; do último volta ao primeiro; altura acompanha o trecho via
    ResizeObserver). Em ordem de página, editar no lugar, apagar sempre com
    `confirmDialog`; trecho novo faz o carrossel ir até ele. Quebras de linha
    são mantidas (`white-space: pre-line`). Botão "📷 Fotografar trecho":
    recorta a foto e lê o texto (`services/ocr.js`); confiança < 45 não
    preenche nada, < 75 preenche com aviso para conferir.
  - `services/ocr.js`: Tesseract.js 6.0.1 (jsDelivr), carregado só no
    primeiro uso, português + inglês, modo de bloco único (PSM 6). Antes de
    ler: amplia, tons de cinza, desfoque leve, iguala a iluminação (divide
    pelo "papel" estimado) e contraste pelos percentis 1%/99% — sem isso,
    fotos com sombra e granulado viram lixo. `cleanText()` junta linhas do
    mesmo parágrafo e palavras com hífen no fim da linha.
  - `photo-crop.js`: editor de recorte genérico (`pickAndCrop`), usado pela
    foto da lombada e pela foto de trecho.
  - `playlist.js` + `services/spotify.js`: cola link do Spotify (playlist,
    álbum, música; aceita `intl-pt`, `?si=`, `spotify:` e `embed/`), guarda
    o link "limpo" em `spotifyUrl` e mostra o player embutido. Links curtos
    (`spotify.link`) não dão para resolver: mostra como copiar o completo.
    O player é desligado ao fechar a página do livro (`playlist.stop()`).
  - `spine-photo.js`: usa `pickAndCrop`; gira sozinho se a lombada estiver
    deitada, reduz para 360px de
    altura em JPEG (~10–20 KB, data URL em `spinePhoto`).
  - `dialogs.js`: `confirmDialog()`, `alertDialog()`, `promptDialog()`
    (pede um texto, com validação) e `chooseDialog()` (várias respostas)
    no visual do site.
    Use sempre `confirmDialog({ danger: true })` antes de apagar dados.
  - `cover-image.js`: `setCoverImage(img, url, { onFail })` — use SEMPRE
    para mostrar capas. Tenta de novo após 1,5 s e 4 s (o servidor de capas
    falha por alguns segundos às vezes), esconde o ícone de imagem quebrada
    e pede no modo CORS (senão o navegador guarda uma cópia sem permissão
    de leitura e a extração da cor da lombada falha).
  - `fly-book.js`: ferramentas da animação de "livro voando" (`done()`
    com tempo máximo, `px`, `lerp`, faces de capa/lombada) e
    `flyIntoShelf()`: livro novo voa da janela de cadastro até a estante
    aberta e vira lombada. Na sala, uma CÓPIA voa para cada estante a que o
    livro pertence (`shelvesContaining()` em shelf-defs.js: automáticas que
    combinam + estantes dela), com 120 ms entre as cópias; cada miniatura
    brilha (`flyIntoCard`, que procura o alvo de novo no fim do voo porque a
    sala pode ter sido redesenhada). Numa estante aberta em que o livro não
    entra, ele voa até o botão "← Sala". Evento `livro:adicionado`, tratado
    em `main.js`. Livro cadastrado de dentro de uma estante dela entra
    também nessa estante (somada às escolhidas).
  - `add-book.js`: cadastro em 3 passos (buscar → edição → revisar).
    Status "Lido" mostra nota e "Terminei em" (hoje) e salva progresso 100%.
    Campo "Estantes" (chips) escolhe as estantes dela já no cadastro; nomes
    novos criam a estante ao guardar.
    `isSearchable()` (openlibrary.js) evita buscar só com palavras comuns
    ("the" dá 422, "of the" dá 500 na Open Library).
    ISBN e link da capa não aparecem para ela (o ISBN fica guardado no
    livro). Páginas só são digitáveis no cadastro manual.
  - `category-picker.js`: chips reutilizáveis — categorias (cadastro e
    página do livro) e estantes (seção "Estantes" na página do livro, que
    também cria estantes novas).
  - `favorite-star.js`: estrela que "estoura" com faíscas e `flyStar()`, a
    estrelinha que voa até um alvo.
  - Atenção em formulários: use `form.elements.title`, não `form.title`
    (que é o atributo title do próprio formulário).
- `js/utils/` — funções de cor e utilidades.

## Escritório (parte 2 — em construção na branch `escritorio`)
Sala nova para ela escrever as próprias histórias. Plano completo em
`~/.claude/plans/` (parte 2). **Só vai para a `main`/site quando tudo
estiver pronto** — trabalhar sempre na branch `escritorio`.
- O código do escritório é carregado SÓ quando ela entra nele
  (`import()` em `main.js`: `loadOffice`, `isOfficeHash` local): um erro no
  escritório nunca impede a biblioteca de abrir (testado: a sala abre com
  zero arquivos de `js/office/`).
- Celular (página da história): gêneros/status/cor/números/baixar/apagar
  ficam recolhidos em "Gêneros, status e mais ▾" (`.h-detalhes`) para as
  abas subirem. Botões de texto do escritório com 36px de área de toque em
  telas de toque. Nomes longos (cadernos, capítulos, polaroids, fichas)
  quebram com hífen (`hyphens: auto`, html lang pt-BR), nunca no meio da
  palavra sem aviso. `.h-titulo`/`.h-sinopse` com `min-height: 0` (o
  base.css dá 90px às caixas de texto) e medidos de novo ao aparecer
  (história e personagem; `fit()` não mede caixa escondida — media 0 e o
  "Sobre" do personagem sumia).
- Entrada: botão "Go to workspace" (`#btn-escritorio`, só na sala).
  `js/office/office.js`: `enterOffice()`,
  `leaveOffice()`; o roteador de `main.js` só delega `#/escritorio` e
  `#/historia/…`. Transição: a biblioteca (`.topo` + `#app`) desliza e o
  `#escritorio` entra; a rolagem da biblioteca é restaurada ao voltar.
- Visual (`css/office.css`, aprovado pelo dono a partir do esboço B): mesa
  de carvalho vista de cima, luz da janela no canto, cadernos de tecido
  (costura, elástico, fitinha, etiqueta com título + palavras — **sem
  gênero na capa**), status = washi tape no canto (Ideia, Escrevendo,
  Editando, Pronta). Poucos objetos: xícara, caneta, óculos, clipes,
  post-it "Continuar escrevendo". Flores, eucalipto e polaroids foram
  tirados a pedido (mesa "poluída"), assim como o bilhete de mesa vazia
  e a frase embaixo de "M’s Workspace". Fonte manuscrita: Caveat.
- Texturas SVG com `stitchTiles` e o veio em 600×2400 (o de 600×600
  mostrava emenda).
- Histórias (`db.js`, seção "Escritório"): `loadStories()` só na 1ª
  entrada no escritório; `getStories/getStory/addStory/updateStory`
  (otimista)/`deleteStory` (apaga capítulos junto, cascade);
  `subscribeStories` separado do `subscribe` dos livros; `getAllGenres`.
  Formato: `{ id, title, synopsis, status, genres, color, order,
  chapterOrder, words, characters, world, quotes, spotifyUrl, createdAt,
  updatedAt }`. História nova entra na frente (`order` menor).
- Mesa (`office.js`): cadernos reaproveitados num `Map` (FLIP nos filtros
  com `flipReorder`); a inclinação usa a propriedade CSS `rotate` (não
  `transform`), senão o FLIP a apagaria. Filtros (≥ 2 histórias): status
  com contagem + gênero, só na memória. "Nova história" pede o título
  (`promptDialog`) e o caderno "cai" na mesa. `notebook.js`:
  `paintNotebook()` (cor/inclinação/fitinha fixas pelo id; título longo
  diminui a letra, nunca corta), `COVERS`, `nextCover()`.
- Dragões (`dragons.js`, desenhos em `img/dragoes/*-lado.svg`; classes com
  prefixo `dr-` — a xícara já usa `.asa`): o preto e o dourado cruzam a
  mesa da esquerda para a direita (paralelos → "X" num mergulho → looping
  em que passam um pelo outro 2×, dourado na frente e depois o preto →
  saem juntos). Caminho por curvatura em forma de sino (sem trancos); o
  tempo de cada trecho usa a distância REAL entre as amostras (senão
  "treme"). **Easter egg** (escolha do dono, no lugar de aparecer
  sozinho): só voam ao clicar nos clipes da mesa (`.esc-clipes`, um botão
  que parece só os dois clipes; sobem um tiquinho no hover e sacodem no
  clique — `callDragons()` em office.js). Um voo por vez; some se sair da
  mesa/esconder a aba; "reduzir movimento" = nada. Os clipes somem em
  telas ≤ 1000px (regra antiga da mesa), então o easter egg é só no
  computador. Camada `.esc-dragoes` fixa, sem cliques. `dragons.stop()`
  ao sair do escritório; `dragons.fly()`/`dragons.flying` (exportado em
  office.js) para testes — com o painel escondido o navegador pausa o
  `requestAnimationFrame`: no teste, trocar por `setTimeout`. Protótipo e
  geradores em `rascunhos/dragoes/` (fora do git — não commitar: o site
  é público).
- Página da história (`story-page.js`, `#/historia/<id>[/<aba>]`): o
  caderno cresce até virar a página e volta ao fechar. Esquerda: título e
  sinopse (textareas que crescem; sinopse salva 800 ms após parar e no
  blur, sem ser sobrescrita enquanto espera), gêneros (category-picker
  com sugestões fixas), status (carimbos), cor da capa, números, "Apagar
  história" (confirmDialog danger). Abas = divisórias à direita (no
  celular viram uma faixa em cima); trocar de aba usa `replaceState`.
- Manuscrito (`chapters.js`, aba da página da história): sumário escrito
  nas pautas (cada linha = 34px, alinhada ao fundo pautado). Criar
  (`promptDialog`, sugere "Capítulo N"), renomear, apagar (confirmDialog
  danger), reordenar arrastando (`drag.js` generalizado: opções `item`,
  `row: null`, `axis: "y"`, `ghostClass`, `slotClass`) ou Alt+seta.
  **Cliques dentro de `.aba-conteudo` são ignorados pela página da
  história** (um "apagar" de capítulo chegava lá e abria "apagar
  história"); a ação da história chama `apagar-historia`.
- Capítulos (`db.js`): `loadChapters(storyId)` baixa só título e palavras
  (`select` com `data->>title`), `getChapters` (na ordem de
  `story.chapterOrder`; os fora da ordem vão para o fim, nunca somem),
  `getChapter(id)` (texto inteiro, sob demanda), `addChapter`,
  `saveChapter` (recalcula `story.words`), `renameChapter`,
  `moveChapters`, `deleteChapter`. Formato: `{ id, storyId, title, html,
  words, createdAt, updatedAt }`.
- Editor (`editor.js` + `css/editor.css`, rota
  `#/historia/<id>/capitulo/<id>`), no jeito do Google Docs (pedido do
  dono): cabeçalho com "← Manuscrito", título do capítulo (editável),
  história e "Salvo às…"; barra completa (desfazer/refazer, estilo Texto
  normal/Título de cena, fonte, tamanho −/+, N I S R, alinhamentos,
  espaçamento, "Parágrafos: livro/Docs", listas, ✦, sumário); páginas A4
  brancas sobre fundo cinza; sumário das cenas (`h3`) à esquerda (só
  ≥ 1260px; pula direto, sem rolagem suave); rodapé "Página X de Y ·
  palavras · na história · hoje". `contenteditable` + `execCommand`.
  Modo foco (Esc sai). Anterior/próximo capítulo depois da última página.
- **Só o estilo de parágrafo (livro/Docs) vale para o texto todo** e fica
  na história: `story.layout` (`db.storyLayout()`, padrão `STORY_LAYOUT` =
  Lora 12 pt, 1,5, "livro"; fonte/tamanho/espaçamento de lá viraram só o
  PADRÃO de quem não tem o seu). Aplicados como variáveis CSS no
  `.ed-texto`. Fontes em `FONTS` (agora em sanitize.js, que precisa dela;
  editor.js reexporta; EB Garamond e Courier Prime no link do Google Fonts).
- **Fonte = só o trecho selecionado** (pedido do dono em 2026-11-28, igual
  ao tamanho): `applyFont()` usa o comando `fontName` com `styleWithCSS`
  (vira `<span style="font-family:…">`); cursor no meio de uma palavra = a
  palavra, num espaço = aviso. A caixinha mostra a fonte onde está o cursor
  (`fontNameOf(getComputedStyle().fontFamily)`). Word: `w:rFonts`.
- Clicar na parte vazia da folha (margens, vão entre páginas) põe o cursor
  na linha mais perto (`placeCaretNear`, `caretRangeFromPoint`); só abaixo
  do fim do texto vai para o fim. (Antes ia sempre para o fim e rolava até
  lá: "apertei espaço e foi para o final do arquivo".)
- **Tamanho da letra = só o trecho selecionado** (pedido do dono em
  2026-11-28; antes valia para o texto todo). − / + e a lista viram
  `<span style="font-size:Npt">` (`applySize()` em editor.js: comando
  `fontSize` "7" com `styleWithCSS` e depois `fixSizes()` troca o tamanho
  provisório "xxx-large" pelo de verdade — desfazer funciona). Cursor no
  meio de uma palavra = a palavra (`selectWordAtCursor`); num espaço =
  aviso. A caixinha mostra o tamanho onde está o cursor (`showSize`, pelo
  tamanho calculado). `layout.size` virou só o tamanho padrão de quem não
  tem tamanho próprio. Exportado no Word como `w:sz` (meios pontos).
- **Espaçamento = só os parágrafos selecionados**, com menu como o do
  Docs (pedido do dono em 2026-11-28): botão "Espaçamento ▾" (`.ed-menu`,
  solto fora da barra porque ela rola e cortaria) com Simples/1,15/1,5/
  Duplo (✓ no atual), "Personalizado…" (janela: entre linhas 0,5–4 e
  antes/depois 0–96 pt; a seleção volta depois) e Adicionar/Remover
  espaço antes/depois (10 pt). Vira `line-height`/`margin-top`/
  `margin-bottom` (pt) no próprio `p`/`h3`/`li` (`selectedBlocks()`:
  seleção que termina no começo do parágrafo seguinte não o conta).
  `layout.spacing` virou só o padrão. Não entra no ⌘Z (o navegador não
  registra). Word: `w:spacing` (antes/depois ×20, entre linhas ×240).
- Páginas (`paginate()`, só ≥ 900px; no celular folha contínua): A4 =
  1123px + 16px de vão, margens de 96px. Um bloco que atravessaria o pé
  da página vai inteiro para a próxima com `padding-top` por regras
  `nth-child` num `<style class="ed-quebras">` — nunca escrevendo no texto
  dela (desfazer e salvar não mudam). Diferença do Docs: não corta
  parágrafo no meio, pode sobrar espaço no pé da página. Recalcula 250 ms
  após digitar, ao mudar o visual, ao redimensionar e quando as fontes
  carregam.
- Cabeçalho do editor preso no alto (`position: sticky`) — por isso
  `.escritorio` usa `overflow: clip`, não `hidden`.
- `base.css` deixa todo `select` com 100% de largura: na barra usa
  `width: auto`. `.vazio` já existe no base.css — a folha vazia usa
  `folha-vazia`.
- Nunca perder texto: salva 1 s após parar de digitar, ao sair e no
  `pagehide`/`visibilitychange`. Antes de cada envio grava o rascunho
  NESTE aparelho (`local-store.js`: `saveDraft/loadDraft/removeDraft`,
  síncronos; via `db.saveChapterDraft` etc.); a nuvem confirmou → apaga.
  Falhou → "guardado neste aparelho", tenta de novo a cada 15 s e no
  evento `online`. Ao abrir: rascunho diferente da nuvem → se a nuvem não
  mudou desde o rascunho, recupera sozinho; se mudou, pergunta qual usar
  (descartar pede confirmação). Testado com a rede bloqueada + recarregar.
- Dois aparelhos: `store.putChapter(ch, expectedUpdatedAt)` só grava se o
  `updated_at` do banco ainda for o da versão aberta (`update … eq
  updated_at`); senão `saveChapter` lança `err.conflict` e
  `db.keepBothVersions` guarda a versão daqui como capítulo novo
  "(cópia deste aparelho)" logo depois. `loadChapter` usa o `updated_at`
  do banco como `updatedAt`.
- `sanitize.js`: tudo o que entra (colar, nuvem) vira só `p`, `h3`, `hr`,
  `ul`/`ol` > `li` (um nível), `strong`, `em`, `u`, `s`, `br` e
  `style="text-align:…"` (left/center/right/justify) nos blocos; texto
  sempre escapado. Só com `{ editorStyles: true }` (o editor ao
  abrir/salvar): `<span style="font-family:…;font-size:Npt">` (só fontes de
  `FONTS`; 6–96 pt, px vira pt), o espaçamento do parágrafo (`line-height`
  0,5–4, `margin-top/bottom` 0–96 pt), **os parágrafos vazios
  (`<p><br></p>`, o Enter) e os espaços que ela digitou (nbsp)** — antes a
  limpeza os apagava e parecia que "Enter e espaço não salvam". Colar e
  fichas do Mundo continuam jogando tudo isso fora (o Docs põe fonte, 11 pt
  e line-height em tudo). O estilo da própria caixa (raiz) nunca conta. Sublinhado de link colado não conta. Entende o Google Docs
  (`<b style="font-weight:normal">` não é negrito; formatação vem do
  `style` dos spans; `<p>` dentro de `<li>` não quebra o item); linhas "* * *", "***", "✦ ✦ ✦", "#" viram `<hr>`.
  `countWords()` conta "guarda-chuva"/"d’água" como uma palavra.
  20 mil palavras: contar 14 ms, limpar 3 ms.
- História ganhou `writingDays` (palavras por dia, 120 dias; o que ela
  apaga desconta) e `lastEdit` ({ chapterId, title, at }), usado pelo
  post-it "Continuar escrevendo" da mesa (abre o capítulo com o cursor no
  fim; "voltar" leva ao Manuscrito e depois à mesa).
- Trazer do Google Docs (botão da mesa → `story-import.js`): ela baixa
  Arquivo → Fazer download → Microsoft Word (.docx). `services/docx.js` lê
  o arquivo NO NAVEGADOR (zip lido à mão + `DecompressionStream
  ("deflate-raw")`; `document.xml`, `styles.xml`, `numbering.xml`) e devolve
  nós `heading` (nível: Título = 0, Título N = N, pelo NOME do estilo ou
  `outlineLvl`) e `block` (HTML com negrito, itálico, sublinhado — menos o
  de link —, riscado, alinhamento, listas, `<br>`; quebra de página e
  texto apagado/código de campo ignorados; tabelas viram parágrafos).
  Sem estilos de título: deduz (linha curta sem ponto final, em negrito,
  com letra ≥ 1,2× a normal ou começando com Capítulo/Parte/Prólogo…;
  letra maior = nível mais alto, "Destaque N"). O arquivo dela nunca é
  enviado nem entra no repositório.
- Prévia: "Como dividir" (níveis → história/capítulo, 1 capítulo por
  história, uma história só, tudo junto); outros níveis viram `<h3>`;
  texto antes do 1º capítulo vira o capítulo "Início"; texto antes do 1º
  título vira uma história com o nome do arquivo (desmarcada se < 30
  palavras). Títulos editáveis, caixinhas, "↑ juntar" (capítulo ao
  anterior — o título vira `<h3>` — ou história à de cima), "✂ virar
  história". Nome igual a uma história existente (sem acento/maiúscula):
  "Não trazer" (padrão), "Juntar" (capítulos no fim) ou "cópia". Nada é
  apagado. `db.importStories(list, onProgress)` (ordem do documento, na
  frente da mesa, status "escrevendo", palavras não contam como "hoje")
  e `db.appendChapters`; `store.putChapters` em lotes de ~800 KB.
  Testado com .docx gerados no navegador (com e sem estilos).
- Personagens (aba, `characters.js`): quadro de linho com polaroids
  (alfinete, inclinação/cor fixas pelo id, foto ou inicial, nome em
  Caveat, papel, até 3 traits); arrastar muda a ordem (`drag.js` com
  `row: "auto"` = grade). "+ Novo personagem" pede o nome e abre a página.
- Página do personagem (`character-page.js`, `#/historia/<id>/personagem/<id>`,
  tela `.esc-personagem` em office.js): esquerda = **capa** (polaroid;
  "Trocar capa" recorta em retrato, "Tirar capa"), nome, papel (datalist),
  traits (category-picker, `db.getAllTraits`), "Sobre" (salva 800 ms após
  parar); direita = **álbum** (mural em colunas, cada foto no formato dela;
  "+ Adicionar fotos" escolhe várias de uma vez, sem recorte, 1400px;
  clicar abre o visor: foto grande, setas/teclado/arrastar, "★ Usar como
  capa", "Apagar" com confirmação), quotes (`createQuotes` com `chapters`),
  playlist (`createPlaylist`) e frases das músicas (carrossel; `lyrics`).
  Formato em `characterDefaults` (db.js): `{ id, name, role, about, traits,
  cover: { path, w, h } | null, photos: [{ path, w, h }] (álbum),
  quotes: [{ id, text, chapterId }], spotifyUrl, lyrics: [{ id, text, song,
  artist }] }`. Personagens antigos (sem `cover`): a 1ª foto vira a capa.
- Capa e álbum podem usar o MESMO arquivo ("usar como capa"): um arquivo
  só sai do Storage quando não é usado em nenhum dos dois
  (`setCharacterCover`, `useAlbumPhotoAsCover`, `removeCharacterCover`,
  `addAlbumPhotos`, `removeAlbumPhoto`, `characterFiles`).
- Fotos: `photos.js` (`pickPortrait` para a capa: recorte "retrato" + 900px;
  `pickImages` + `prepareAlbumPhoto` para o álbum). Storage privado
  `escritorio`, caminho guardado SEM o id da pessoa
  (`<storyId>/<characterId>/<id>.jpg`; o store soma o `uid/`). Mostrar =
  `db.getPhotoUrls()` (links temporários de 6 h, guardados na memória).
  Sem o link, o servidor recusa (testado). Apagar personagem ou história
  também apaga os arquivos (`removePhotosQuietly`).
- `ui/carousel.js` (`createCarousel`): o motor do carrossel (setas,
  bolinhas, arrastar, teclado, altura acompanha), usado pelos trechos dos
  livros (`quotes.js`), quotes e frases das músicas. Na página estreita do
  caderno (`@container`, ≤ 440px) as setas descem para a linha das
  bolinhas.
- `createQuotes` e `createPlaylist` agora têm ids únicos (vários na mesma
  tela) e opções: quotes `chapters`, `photo`, `emptyText`, `placeholder`;
  playlist `frameTitle`, `removeMessage`. Na página do livro nada muda.
- Testes no preview com abas em segundo plano: o navegador adia eventos
  (`close` de dialog chegou ~3 s depois, teclado). Trazer a aba de teste para a frente quando
  o painel estiver escondido (e devolver a aba do dono no fim).
- Abas Playlist e Best quotes da história (story-page.js): `createPlaylist`
  (`story.spotifyUrl`) e `createQuotes` com `chapters` (`story.quotes`).
  Os quotes só são redesenhados ao abrir a aba (`freshTab`). A música
  continua ao abrir um capítulo ou personagem (a aba fica escondida, não é
  removida) e para na mesa e ao sair do escritório (`storyPage.stopMusic`).
- Editor: selecionar um trecho mostra o balão `.ed-balao` ("⭐ Best quote" →
  `db.addStoryQuote`; "Dar a um personagem" → `chooseDialog` com os
  personagens → `db.addCharacterQuote`). Cópia do trecho, com o capítulo;
  o texto não muda. O balão fica acima da seleção (abaixo se não couber).
- Backup (versão 2): `db.exportAll()` leva também `stories` e `chapters`
  (texto completo, `store.loadAllChapters`); sem as fotos. Importar backup:
  livros/configurações como antes (substitui, com cópia de segurança, que
  agora sai sempre) + `db.storiesMissingFrom` / `restoreStories`: só voltam
  histórias que NÃO existem (pelo id), sem as referências às fotos; as
  existentes não são tocadas.
- "⬇ Baixar história (Word)" (página da história): `services/docx-write.js`
  (`buildStoryDocx`) monta o .docx no navegador (zip com CRC32 +
  `CompressionStream`): título (Title), sinopse (Subtitle), cada capítulo
  em página nova (Heading 1), cenas (Heading 2), separador ✦, listas
  (numeradas reiniciam), N/I/S/R, alinhamento; fonte/tamanho/espaçamento/
  parágrafos de `story.layout`. A ordem das tags dentro de w:pPr/w:rPr
  importa para o Word. Testado: lê de volta com `readDocx`, zip/XML válidos
  e `textutil` do macOS abre (ele não entende listas numeradas — não serve
  de referência para isso). `db.getFullChapters(storyId)`: uma consulta.
- `album.js` (`createAlbum`): mural de fotos + visor (setas/teclado/
  arrastar, apagar com confirmação; opção `cover` = "★ Usar como capa").
  Usado pelo personagem (álbum + capa) e pelo Mundo (fotos do mundo).
- Mundo, no topo: divisória rosa "Fotos" (álbum de inspiração,
  `story.worldPhotos = [{ path, w, h }]`, Storage `<storyId>/mundo/fotos/…`,
  `db.addWorldPhotos`/`removeWorldPhoto`); some durante a busca; abre e
  fecha (só na memória).
- Mundo (aba, `world.js` + `world-card.js`): seções = divisórias verdes
  (abrir/fechar só na memória, renomear, apagar com confirmação; nome
  repetido é recusado); sugestões (`db.WORLD_SUGGESTIONS`: Lugares, Magia
  & regras, Povos & culturas, História & linha do tempo, Objetos,
  Glossário) só viram seção quando ela clica. Fichas = cartões pautados
  (título, resumo, miniatura). Busca no título e no texto, sem acentos,
  Esc limpa. Janela da ficha: título, imagem opcional (Storage
  `<storyId>/mundo/<fichaId>/…`, sem recorte), texto com N/I/lista (colar
  passa pelo sanitize), salva 800 ms após parar e ao fechar; ficha NOVA
  que fica vazia é apagada ao fechar. Formato: `story.world = [{ id, name,
  cards: [{ id, title, html, image, createdAt, updatedAt }] }]`. Apagar
  ficha/seção/história apaga as imagens (`worldFiles`).
- Painel do navegador escondido = screenshots falham ("not compositing"):
  conferir o desenho por medidas (getBoundingClientRect) ou pedir para
  mostrar o painel.
- Banco: `supabase/schema-escritorio.sql` (já rodado): `stories`,
  `chapters` (FK com cascade) e bucket privado `escritorio` (pasta por
  usuária). Não usar `settings` para nada do escritório.

## Celular (até 600px de largura)
- Cabeçalho mais baixo; na estante aberta "← Sala" e o nome na mesma linha
  e o filtro de nota numa faixa que rola para o lado (`room.css`).
- Lombadas 20% menores (`COMPACT` em `spineSize()`, shelf.js, via
  `matchMedia`) e prateleiras mais baixas (`--prateleira-altura` em
  shelf.css): cabem 7–8 livros por prateleira. A miniatura da sala também
  usa `spineSize`, então encolhe junto.
- Página do livro em tela cheia: capa pequena ao lado do título, status
  logo abaixo, "Lombada" e "Excluir" no fim. Feito só com CSS:
  `.detalhe-lado`/`.detalhe-principal` viram `display: contents` e os
  blocos são ordenados na grade (`order`). O × fica fixo no canto.
- Janelas quase da largura da tela; revisão do cadastro com capa pequena.
- Toque (`base.css`): campos com 16px em telas de toque (senão o iPhone dá
  zoom), sem menu de copiar ao segurar livro (necessário para arrastar),
  `touch-action: manipulation`, chips com 36px de altura.
- Arrastar com o dedo: segurar 350 ms (drag.js) — testado no tamanho de
  celular com eventos de toque.

## Visual
- Título do site: **M’s Library**, centralizado, com ornamento em SVG.
- Paleta: fundo `#FDF1F1` com papel de parede (listras e florzinhas em SVG),
  painéis `#F5DADF`, destaques `#FFD1DC`, texto `#4A2C35`, botões `#9E4A65`.
- Estante: móvel de madeira pintada em rosa antigo (`--tinta`, `--nicho`),
  com cornija, laterais, tábuas, rodapé com pés e veios suaves (SVG
  `feTurbulence` em `--veio-h`/`--veio-v`). Interior mais escuro para
  dar contraste aos livros.
- Lombadas realistas: volume em degradê, trama de tecido e granulado; 4
  acabamentos fixos por livro (`data-estilo` 0–3: filetes, faixas escuras,
  filetes dourados, filete simples — **sem moldura em volta do título**, a
  dona não gostou). O texto é montado na horizontal e girado 90°; título
  centralizado, autor em maiúsculas no pé.
- **Regra: nada na lombada pode ser cortado** (sem "…"). `fitText()` em
  `js/ui/shelf.js` mede o texto (`measureText`), divide o título em até 3
  linhas equilibradas (cada linha vira um `<span>`) e escolhe a maior letra
  que cabe; o autor usa nome completo ou sobrenome e diminui a letra em vez
  de cortar.
- Hover na lombada: o livro sobe 14px, cresce 4,5% e a sombra aumenta
  ("puxar"). Usa as propriedades CSS `translate`/`scale`, deixando
  `transform` livre para as animações FLIP e de arrastar. (A versão com
  inclinação 3D pelo topo foi testada e descartada pela dona do projeto.)
- Fontes: Cormorant Garamond (títulos, lombadas, quotes) + Nunito Sans
  (interface).
- Cores definidas como variáveis em `:root` (`css/base.css` e `css/shelf.css`).

## Supabase (dados na nuvem e login)
- Projeto `omtrntkwpdupulcvubwi` (São Paulo). `js/data/config.js` tem a URL
  e a chave **publishable** (pública por natureza). A chave secreta nunca
  entra no site nem nesta conversa.
- Banco: `supabase/schema.sql` (rodado no SQL Editor; idempotente). Tabela
  `books` (`user_id`, `id`, `data` jsonb = o livro inteiro no formato do
  site) e `settings` (`user_id`, `data` jsonb). RLS em tudo com
  `(select auth.uid()) = user_id`; UPDATE com USING + WITH CHECK; `anon` sem
  acesso; `grant` explícito para `authenticated` (tabelas novas não são
  expostas automaticamente no Supabase desde 2026).
- `supabase-store.js` tem as mesmas funções do `local-store.js` (+
  `putBooks` em lotes de 100). Gravações do mesmo livro vão em fila
  (`enqueue`) para uma antiga nunca chegar depois de uma nova.
  `db.updateBook` é otimista: muda a tela na hora e desfaz se a gravação
  falhar (aviso com `toast()` via `unhandledrejection` em `main.js`).
- `supabase-js` 2.118.0 copiada em `js/vendor/supabase.js` (UMD, global
  `window.supabase`; conferida no jsDelivr e no unpkg). Atualizar = baixar
  versão fixa nova e conferir.
- Login (`ui/login.js`): `ensureLogin()` antes de `db.init()`; sessão
  lembrada no aparelho; "Esqueci minha senha" (`resetPasswordForEmail`,
  volta para o próprio endereço do site → evento `PASSWORD_RECOVERY` pede a
  senha nova); "Trocar senha" e "Sair" na janela "Conta e backup".
  Cadastro público desligado no painel; a conta dela é criada no painel
  (Authentication → Users). No painel, URL Configuration precisa ter o
  endereço do site (e `http://localhost:8080`) nas Redirect URLs.
- Primeiro login com a conta vazia: `offerLocalUpload()` (main.js) oferece
  enviar a biblioteca antiga deste navegador (`db.readLocalLibrary()` →
  `importAll`). Os dados locais não são apagados.
- Eu (Claude) não faço login no site: entrar com a senha é sempre com o dono.
  Testes logados = ele entra no preview e eu observo.

## Publicação
Publicado em **https://thismira.github.io/biblioteca/** (repositório público
`thismira/biblioteca`, GitHub Pages servindo a raiz da branch `main`).
Atualizar = `git push` (o Pages republica em ~1 min). **Sempre perguntar ao
dono antes de dar push** — o site está no ar. O push usa a CLI oficial `gh`
(login já feito, token no Keychain), guardada em `~/.local/bin/gh`
(v2.103.3, desde 2026-11-17 — antes ficava em pasta temporária e sumia); se
sumir, baixar de github.com/cli/cli/releases (conferir o checksum) e usar
`git -c credential.helper= -c "credential.helper=!<gh> auth git-credential" push`.
Commits usam o e-mail noreply do GitHub (configurado no repositório; o
e-mail pessoal foi tirado do histórico antes de publicar). Domínio próprio
planejado: `mlibrary.com.br` (o dono compra; depois: arquivo `CNAME` +
registros DNS). Os dados ficam por endereço (localStorage): ela deve
começar a usar já no endereço definitivo. Passo a passo manual no README. Todos os caminhos são relativos (`css/…`, `js/…`, `img/…`)
para funcionar em `usuario.github.io/<repositório>/` — nunca usar caminhos
começando com `/`. `.nojekyll` desliga o processamento do GitHub. Ícone:
`img/icone.svg` (aba) e `img/icone-180.png` (tela inicial do iPhone, sem
cantos transparentes); `site.webmanifest` para "Adicionar à tela inicial".
Dados de leitura nunca entram no repositório (ficam no navegador).
`<meta name="robots" content="noindex, nofollow">` no index.html: o site não
aparece em buscadores (só quem tem o link). Senha de verdade só com o
Supabase (login).

## Preview local
O macOS impede o servidor iniciado pelo preview de ler a pasta Documentos.
Por isso o servidor é ligado pelo terminal (`python3 servidor-local.py`
dentro da pasta) e o `.claude/launch.json` só se conecta a
`http://localhost:8080`.

## Formato de um livro
```
{ id, title, author, coverUrl, pages, isbn, categories: [], goodreadsId?,
  location: "estante" | "desejos",
  status: "quero ler" | "lendo" | "lido",
  format: "fisico" | "kindle",
  currentPage, progressLog: [{ date, page, percent? }], favorite,
  progressPercent,                  // % lido (só Kindle; null = usa a página)
  edition: { publisher, year, lang },
  startDate, endDate, rating, review,
  quotes: [{ id, text, page, createdAt }], spotifyUrl,
  spineColor, spineColorSource,     // cor automática (da capa)
  spineColorCustom,                 // cor escolhida à mão (prioridade)
  spinePhoto, spinePhotoAspect,     // foto da lombada (só livros físicos)
  wishPrice, wishPriceDate, createdAt, updatedAt }
```
Configurações (`settings`): `shelfSort` (critério por estante),
`customOrder` (lista de ids; arrumação das estantes automáticas), `categories` (criadas pela leitora), `shelves`
(estantes dela: `[{ id, name, bookIds, createdAt }]`).

Não existe fonte automática de fotos de lombada (Open Library e Google
Books só têm capas): por isso ela fotografa os próprios livros. Fotos
ocupam espaço no localStorage (~5 MB no total); se lotar, `local-store.js`
lança um erro claro e a página do livro mostra um aviso. No Supabase, as
fotos devem ir para o Storage.

Kindle não mostra páginas, só %: nos livros Kindle a página do livro e o
cadastro pedem "Estou em __ %" (`js/utils/progress.js`: `readPercent`,
`percentProgress`); a % fica em `progressPercent` e, se houver total de
páginas, `currentPage` guarda a página aproximada. Use sempre
`readPercent(book)` para mostrar o progresso.
`progressLog` ganha uma entrada a cada atualização de página; a página do
livro usa isso para mostrar % que falta, páginas que faltam e páginas lidas
desde a última atualização. Ao abrir o banco, `db.init()` completa livros
antigos com os campos novos (`withDefaults`). Excluir um livro também o tira
de todas as estantes. Apagar uma estante nunca apaga livros. Favoritos têm
estrelinha dourada na lombada em qualquer estante.

As etapas 7 (ordenação) e 8 (arrastar) funcionam dentro da estante aberta:
cada estante dela tem sua própria ordem (`bookIds`); as automáticas usam
`customOrder`.
