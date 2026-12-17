# Faro

**[Abrir o Faro](https://lucasaraujo-dev.com/faro/)**

**Aponte a câmera para uma pelúcia, um brinquedo, uma carta ou um desenho, e ele diz qual dos 151 primeiros Pokémon é.** A IA roda no seu aparelho. A foto não é enviada.

Projeto de fã, sem fins lucrativos e sem ligação com Nintendo, Creatures ou Game Freak. Veja [AVISOS.md](AVISOS.md).

## O que tem

- **Câmera e foto:** responde quem é, com a nota de cada candidato, ou diz que aquilo não parece um Pokémon.
- **Aparelho 3D próprio:** uma lente dobrável com obturador de íris. Dentro há um cenário em camadas, pintado por código conforme o tipo.
- **Três estilos de arte:** pixel, ilustração e 3D; o cenário muda junto.
- **Busca por frase:** "um de fogo que voa e é rápido", "azul e pesado, que não seja de água".
- **Sombra:** jogo de adivinhar a silhueta, com recorde.
- **Time:** seis vagas, análise de fraquezas e link para compartilhar.
- **Por dentro:** os recortes que o modelo viu, os 768 números, as notas e o tempo de cada etapa.
- **API:** JSON, componente para colar em outro site e motor separado.
- **Sem internet:** abre o que já foi visitado.

## Como funciona

```mermaid
flowchart LR
  F[Foto] --> R[2 recortes<br>inteira e miolo]
  R --> M[SigLIP 2<br>WebGPU ou WASM]
  M --> V[768 números]
  V --> C{Comparação<br>151 × 3 estilos}
  I[(gen1.bin<br>351 KB)] --> C
  C -->|abaixo do mínimo| N[Não parece um Pokémon]
  C -->|acima| P[Os mais parecidos]
```

| Pasta | Responsabilidade |
|---|---|
| `packages/motor` | Busca por imagem. Não conhece Pokémon, tela nem rede |
| `packages/consulta` | Busca em português, fraquezas e time. Funções puras |
| `app` | A página, o aparelho 3D e a API estática |
| `bancada` | Os experimentos que geraram os números abaixo |
| `ferramentas` | Geram dados, índice, ícones e especificação |

## Números medidos

Das 476 imagens de teste, metade das espécies serviu para ajustar e a outra metade para a prova: **200 imagens de Pokémon e 33 de outras coisas**.

| Modelo | Download | 1º palpite | Entre os 5 | Licença |
|---|---|---|---|---|
| **SigLIP 2 q4f16 (usado)** | 54,6 MB | **80,5%** | **94%** | Apache 2.0 |
| MobileCLIP S2 | 71,7 MB | 76% | 94% | Apple, restrita |
| MobileCLIP S0 | 22,9 MB | 63% | 82% | Apple, restrita |
| CLIP B/32 q4f16 | 53,3 MB | 53% | 76% | MIT |
| DINOv2 small q8 | 24,5 MB | 46% | 66% | Apache 2.0 |

A linha usada foi medida com o arquivo `gen1.bin` publicado e 2 recortes; as outras, comparando com os mesmos três estilos de arte e 3 recortes.

| Na prova, com o índice publicado | Resultado |
|---|---|
| Pelúcia | 61 de 68 |
| Brinquedo | 32 de 35 |
| Carta ou ilustração | 30 de 38 |
| Foto ruim (montagem escura, torta e tremida) | 33 de 54 |
| Pokémon aceitos como Pokémon | 187 de 200 |
| Outras coisas recusadas | 28 de 33 |

| Tempo por recorte no Chrome, sem placa de vídeo | |
|---|---|
| Servidor Xeon, 4 núcleos | 1,0 s |
| Celular simulado: 1 núcleo, 4 vezes mais lento | 14,1 s |

**Limites:** as fotos ruins são simuladas, não tiradas com celular. Havia só 6 desenhos à mão, pouco para concluir algo. Não medi em celular físico nem com WebGPU. Formas regionais não estão no índice.

## Decisões

- **O nome escrito ficou de fora.** A ideia era somar "foto × arte" com "foto × nome". Com a regra final, o melhor peso do nome no ajuste foi zero.
- **A versão q8 foi descartada.** É duas vezes mais rápida, mas acertou só 20 de 200 com o mesmo índice.
- **Subtrair a média.** Foto parece com foto e arte com arte. Tirar o "jeito" médio de cada grupo, junto com os recortes e os três estilos, levou o acerto de 71% a 80%.
- **Resposta em duas etapas.** O primeiro recorte já dá um palpite. Se ele passar de 5 s, o segundo é dispensado (156 de 200, em vez de 161).
- **Placa de vídeo sob suspeita.** Antes de usar WebGPU, o motor lê uma imagem conhecida e compara com a resposta certa. Se não bater, vai para o processador.
- **Nenhuma arte no repositório.** Só links, e cache no aparelho de quem usa.

## Rodar

```bash
npm ci
npm run preparar   # baixa o modelo (54,6 MB) e confere o SHA-256
npm run dev
```

`npm test` roda os testes e `npm run build` gera `app/dist`. O nome e o endereço do projeto ficam em `app/projeto.json`.

Para refazer dados e índice: `npm run dados`, depois os scripts de `bancada/scripts` e `npm run indice`.

## Licença

Código em [MIT](LICENSE). Marcas, artes e sons são de seus donos: [AVISOS.md](AVISOS.md).
