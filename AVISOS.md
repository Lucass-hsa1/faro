# Marcas, dados e licenças de terceiros

**Projeto de fã, sem fins lucrativos.** Não tem ligação, patrocínio nem aprovação da Nintendo, Creatures Inc. ou Game Freak. Pokémon e os nomes dos personagens são marcas dessas empresas. A licença MIT deste repositório cobre só o código.

| O quê | Origem | Licença | No repositório? |
|---|---|---|---|
| Artes e gritos | Links da [PokéAPI](https://pokeapi.co) | Das empresas donas da marca | Não. O navegador carrega da fonte pública |
| Fatos (tipos, números, golpes) | PokéAPI | Código da PokéAPI em BSD-3 | Sim, em `app/public/api/v1` |
| Modelo SigLIP 2 base 224 | [Google](https://huggingface.co/google/siglip2-base-patch16-224), [versão ONNX](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX) | Apache 2.0 | Não. `npm run preparar` baixa e confere o SHA-256 |
| Índice `gen1.bin` | Números calculados a partir das artes | – | Sim. Não dá para remontar as artes com ele |
| Transformers.js, ONNX Runtime Web, Three.js | npm | Apache 2.0, MIT, MIT | Não |
| Bricolage Grotesque, Martian Mono | Fontsource | OFL 1.1 | Não |

**Dados de treino.** Nenhum modelo foi treinado aqui. O SigLIP 2 foi treinado pelo Google no conjunto WebLI, de imagens da internet, que não é público.

**Fotos de teste.** Ficam fora do repositório. As de objetos que não são Pokémon vêm do Wikimedia Commons, com autor e licença em `bancada/creditos-nao-pokemon.json`. As de Pokémon vêm de um [conjunto rotulado](https://huggingface.co/datasets/keremberke/pokemon-classification) que não informa a autoria de cada foto; por isso foram usadas só para medir, em cache local.
