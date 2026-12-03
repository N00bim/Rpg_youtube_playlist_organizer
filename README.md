# Rpg Music Controler

No Linux, clique duas vezes em **Rpg Music Controler.desktop** para iniciar o servidor e abrir o navegador. Caso o gerenciador de arquivos peça permissão, marque o arquivo como confiável ou permita executá-lo. Mantenha a janela do terminal aberta e pressione Ctrl+C nela para encerrar.

Como alternativa, abra um terminal nesta pasta e rode:

```bash
python3 -m http.server 8000 --directory dist
```

Depois abra **http://localhost:8000** no navegador. Mantenha o terminal aberto enquanto usa o aplicativo; pressione Ctrl+C para encerrar o servidor. Não abra `dist/index.html` diretamente, pois o YouTube precisa identificar a origem da página. HTTPS não é necessário para esse servidor local.

As playlists ficam armazenadas no navegador, separadamente para cada endereço. O servidor local não acessa os dados salvos no site publicado.

Use **Salvar JSON** para baixar um backup das playlists, tags e configurações. **Importar JSON** restaura um backup e substitui os dados atuais depois de uma confirmação. O backup contém links e informações das músicas, não os arquivos de áudio.

Para adicionar várias músicas sem chave de API, selecione uma playlist e clique em **Adicionar links em massa**. Cole um link do YouTube por linha; opcionalmente, acrescente ` | título` após o link. Quando o título for omitido, o aplicativo tenta obtê-lo pelo player do YouTube. Se algum título não estiver disponível, informe-o manualmente antes de salvar.

Você também pode arrastar o link de um vídeo do YouTube até uma playlist na barra lateral. Uma música já cadastrada pode ser arrastada para outra playlist: ela será copiada com suas tags e remix. No menu **⋯** da música, escolha **Editar nome** para renomeá-la. Alguns elementos ou navegadores não fornecem o link ao arrastar; nesse caso, arraste o link do título do vídeo ou cole-o em **Adicionar música**.

Clique no nome da playlist ou no lápis ao lado para editá-lo. Para adicionar uma tag a uma música, arraste a tag dos filtros até a música; clicar na tag continua filtrando a lista.

Crie pastas pelo ícone de pasta ao lado de **PLAYLISTS**. Arraste pastas e playlists para reorganizá-las; solte uma playlist no centro de uma pasta para movê-la para dentro, entre itens para mudar sua posição, ou na área “fora de pastas” para removê-la da pasta. Excluir uma pasta mantém suas playlists fora dela. Pastas e ordem são incluídas no backup JSON.

Use Tab para alcançar os controles, as setas para cima e para baixo para navegar pelas playlists, músicas e tags, e Enter para ativar o item selecionado. Fora dos módulos, as setas esquerda e direita voltam ou avançam a música. Nos módulos, Esc fecha a janela; setas percorrem os controles e, entre os botões de confirmação, esquerda e direita mudam a seleção. Campos de texto e controles deslizantes mantêm o uso normal das setas.

A barra de espaço reproduz ou pausa a música quando o foco não está em um campo ou botão. No modo remix, as setas esquerda e direita mudam de loop; ao editar texto, ajustar um controle ou navegar pelos botões de confirmação, as teclas mantêm sua função normal.

## Organização do código e verificação

O aplicativo é estático e não precisa de dependências para funcionar. Em `dist/`, `app.js` contém o estado e a renderização compartilhada; `library.js`, os diálogos da biblioteca; `player.js`, o controle de reprodução; e `actions.js`, as ações principais e o backup. Os demais arquivos separam inclusão em massa, arraste, edição, atalhos, pastas, remix e indicadores de reprodução. A ordem dos scripts em `index.html` é importante: eles compartilham o estado e registram suas próprias atualizações de interface.

Para executar as verificações automatizadas locais, use `node tests/smoke.cjs`. Elas não substituem o teste de reprodução com o YouTube no navegador.
