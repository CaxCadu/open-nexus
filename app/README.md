# App

Barra flutuante que ouve, lê a tela e mostra o que entendeu. Nesta fase **só observa**: o código de clique e de teclado nem faz parte do app, e um teste confere isso.

```
npm ci
npm run app:preparar   # baixa o modelo de voz, cerca de 100 MB, uma vez
npm start
```

## Como funciona

| Processo | O que faz |
|---|---|
| Barra (`barra/`) | Abre o microfone e mostra a fala. Cinza ainda pode mudar; branco já firmou |
| Ouvido (`ouvido.ts`) | Recebe o áudio direto da barra, percebe quando há fala e a transforma em texto |
| Olho (`olho.ts`) | Lê os elementos da janela em uso, só com o microfone ligado |
| Principal (`principal.ts`) | Junta a fala com o último retrato da tela e contorna o elemento citado |

Cada parte tem seu processo. Se o ouvido ou o olho cair, a barra avisa e continua aberta.

## Privacidade

- O microfone começa desligado. Ligado, o botão fica laranja e o anel acompanha o volume.
- Áudio, texto e leitura da tela não são gravados nem saem do computador.
- Campos de senha não são lidos.

## Ensaio

`npm run app:ensaio -- --segundos=60` roda o app inteiro com os comandos gravados no lugar do microfone, que não é aberto. Na metade, desliga e liga a escuta. O resultado vai para `bancada/resultados/`.
