<p align="center"><img src="logo.png" alt="Tarefas - Organize seu dia" width="360"></p>

# Minhas Tarefas

Aplicativo de lista de tarefas (To-Do) feito com HTML, CSS e JavaScript puros, sem dependências. Foi pensado para celular, mas funciona em qualquer navegador.

## Funcionalidades

- **Tarefas:** adicionar, concluir (com tela de confirmação), editar e apagar (com opção de desfazer).
- **Lembretes:** data e hora por tarefa, com aviso dentro do app, vibração e notificação do sistema.
- **Adiar:** botões de 10 minutos, 1 hora ou amanhã, no aviso e na tela de edição.
- **Prioridade:** baixa, média ou alta, com indicação por cor.
- **Categorias:** Geral, Trabalho, Casa e Estudos, com filtro.
- **Repetição:** diária, semanal ou mensal. Ao concluir, a próxima tarefa é criada.
- **Subtarefas e notas:** checklist e descrição dentro de cada tarefa.
- **Busca:** pelo título e pelas notas.
- **Reordenar:** arraste pela barrinha à esquerda, com animação.
- **Abas:** *Todas* mostra as pendentes. *Concluídas* mostra as finalizadas.
- **Backup:** copiar e importar as tarefas em texto (JSON).
- **Tema:** claro ou escuro, pela lâmpada no canto superior. Por padrão segue o tema do celular.
- **Atrasadas:** são destacadas na lista.

## Estrutura

```
todo-app/
├── index.html   estrutura da página e telas (edição, backup, confirmação)
├── style.css    visual, cores (variáveis CSS) e animações
├── app.js       lógica do aplicativo
└── README.md
```

## Como executar

1. Mantenha os três arquivos (`index.html`, `style.css`, `app.js`) na mesma pasta.
2. Abra o `index.html` no navegador. Não precisa de instalação nem de servidor.

Para testar no celular, hospede a pasta em qualquer serviço de páginas estáticas e abra o endereço no navegador do aparelho.

## Onde os dados ficam

Tudo é salvo no `localStorage` do navegador, no próprio aparelho:

| Chave | Conteúdo |
|---|---|
| `todo.v1` | lista de tarefas |
| `todo.v1.meta` | tema escolhido e histórico de conclusões |
| `todo.v1.n` | se os avisos estão ativados |

Os dados **não são sincronizados** entre aparelhos ou navegadores e podem ser perdidos se você limpar os dados do navegador ou desinstalar o app. Use o botão **Backup** (aba *Copiar*) para guardar uma cópia e a aba *Importar* para restaurar. Importar substitui as tarefas atuais.

## Notificações

- Toque em **Ativar avisos** e permita as notificações quando o navegador pedir.
- Quando o horário de uma tarefa chega, o app mostra um aviso na tela, vibra e tenta enviar uma notificação do sistema.
- **Limitação:** o app verifica os horários a cada 15 segundos e ao voltar para a tela, então os lembretes só disparam com o app aberto ou em segundo plano. Com o app fechado por completo, o celular não entrega o aviso.
- Para notificação com o app fechado, é preciso empacotar como app nativo e usar notificações locais (veja abaixo). Esse recurso ainda não está implementado neste código.

## Gerar um APK (Android) com Capacitor

Requer Node.js e Android Studio instalados.

```bash
mkdir tarefas-apk && cd tarefas-apk
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Tarefas" com.exemplo.tarefas --web-dir=www
mkdir www
# copie index.html, style.css e app.js para a pasta www
npx cap add android
npx cap sync
npx cap open android
```

No Android Studio, use **Build > Build APK(s)** para gerar o arquivo instalável.

Para lembretes com o app fechado, instale também `@capacitor/local-notifications` e agende cada lembrete pelo plugin. Isso exige adaptar o `app.js`.

## Personalização

- **Categorias:** edite a lista `CATS` no início do `app.js`.
- **Cores:** altere as variáveis CSS (`--ac`, `--ok`, `--bad` e outras) no topo do `style.css`. Há um bloco para o tema claro e outro para o escuro.
- **Intervalo de verificação dos lembretes:** altere o valor `15000` (em milissegundos) na chamada `setInterval(check,15000)` no `app.js`.
- **Horário padrão do lembrete:** a função `setDefaultDue` define a próxima hora cheia do dia atual.

## Observações

- A reordenação por arrastar usa eventos de ponteiro e foi escrita para toque e mouse. Teste no seu aparelho.
- O tema respeita a preferência de "reduzir movimento" do sistema, desligando as animações.

## 👤 Autor

**Iarlley**
/ GitHub: @Patinhokkjj(https://github.com/Patinhokkjj)

---

📚 Projeto desenvolvido para fins pessoais.
