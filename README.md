# Arkana Lane

Idle RPG de coleção de campeões, com clima de MOBA e propriedade intelectual
original. Web primeiro, empacotado como APK para a Google Play Store depois.

Você monta um time de cinco campeões, eles lutam sozinhos, e você decide em quem
investir. Quatro facções num ciclo fechado de counter, cinco papéis que ecoam as
posições de um MOBA, e uma campanha que nunca deixa dúvida sobre qual é a
próxima jogada.

## Estado atual

**Fase 4 concluída — o jogo tem ritmo diário.**

| Fase | Entrega | Estado |
|---|---|---|
| 0 | Ferramental, fronteira do núcleo, curvas | ✅ |
| 1 | Combate 5×5, campanha, chefes, ganho AFK, níveis, save, interface | ✅ |
| 2 | Gacha, estrelas, equipamento por classe, Ressonância | ✅ |
| 3 | Talentos, Reconvocação, relíquias, Torre, Masmorra | ✅ |
| 4 | Diárias, login de 7 dias, conquistas | ✅ |
| 5 | Capacitor, AdMob, compras, push, arte real | pendente |
| 6 | Teste fechado, verificação, publicação | pendente |

340 testes passando, mais uma travessia das sete abas num Firefox real.

## Começando

```bash
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Suíte completa |
| `npm run test:watch` | Testes em modo observador |
| `npm run typecheck` | TypeScript estrito, sem emitir |
| `npm run lint` | ESLint, incluindo a fronteira do núcleo |
| `npm run check` | Typecheck, lint e testes em sequência |
| `npm run check:navegador` | Percorre as abas num Firefox real e tira prints |
| `npm run build` | Build de produção |

## Documentação

- **[docs/ARQUITETURA.md](docs/ARQUITETURA.md)** — como o código é organizado e
  por quê: a fronteira do núcleo, determinismo, persistência, defesa contra
  relógio adulterado.
- **[docs/BALANCEAMENTO.md](docs/BALANCEAMENTO.md)** — as curvas, os números
  medidos, o que a simulação encontrou e como retunar.

O Game Design Document completo cobre o desenho inteiro do jogo, incluindo as
fases que ainda não existem.

## A ideia central do código

`src/core` não importa nada de render, de DOM ou de plataforma. É a simulação
pura, roda no Node, e o cálculo offline usa exatamente o mesmo código do jogo em
execução.

O efeito colateral mais útil disso é que **30 dias de jogo cabem em
milissegundos**. O balanceamento deste projeto não foi escolhido no papel: foi
medido rodando o jogo inteiro sem render, e a simulação encontrou três problemas
reais que a leitura do design sozinha não pegaria.

A fronteira é aplicada pelo ESLint, não pela revisão de código.

## Licença

Proprietário. Todos os direitos reservados — ver [LICENSE](LICENSE).
