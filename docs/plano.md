# Plano do projeto

Decisões do Lucas em 17/12/2026, durante a etapa 1:

- **Escopo inicial:** só a primeira geração (151). Expandir depois.
- **Arte em três estilos**, com troca na tela: pixelado, ilustração 2D e render 3D. Imagens carregadas da fonte pública da PokéAPI, nunca guardadas no repositório.
- **API para outros devs plugarem**, com documentação (etapa 3).

Aparelho: desenho original, com forma, cores e nome próprios. Abre em 3D, com botões que funcionam, luzes, som e voz.

## API (etapa 3)

| Parte | O que entrega |
|---|---|
| Pacote JS | Reconhecimento por imagem no aparelho de quem usa; a foto não é enviada |
| API de consulta | JSON dos 151, busca, fraquezas e análise de time; só aponta para as artes da PokéAPI |
| Componente web | A Pokédex inteira dentro de outro site |
| Documentação | Exemplos executáveis e especificação OpenAPI |
