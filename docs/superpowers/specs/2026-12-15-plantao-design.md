# App de Plantões — design

## Por quê
Hoje os plantões vão numa planilha; a cada 1–2 semanas sai um print das colunas DATA / HORA INICIAL / HORA FINAL para o WhatsApp do RH. O problema: às vezes o plantão não é anotado. O app existe para registrar na hora, no celular, e gerar a tela que vira o print.

## Objetivos
- Registrar um plantão com o mínimo de toques, no momento em que acontece.
- Tela de resumo no formato da planilha atual, pronta para print.
- Funcionar offline, no Android e no iPhone.

## Fora do escopo
Login, nuvem, sincronização, envio automático ao RH, notificações, vários usuários.

## Anti-objetivos (seria fracasso mesmo funcionando)
- Registrar dar mais trabalho que a planilha.
- Perder registros sem aviso.

## Abordagens consideradas
1. **App web instalável (escolhida):** página única com ícone na tela inicial e dados no aparelho. É barato, multiplataforma e não passa por loja. O risco de perder dados é coberto por um backup manual.
2. App nativo Android (APK): dados mais seguros e com notificações, mas com custo alto e sem iPhone.
3. Google Sheets + formulário/AppSheet: dados na nuvem, mas iniciar/encerrar e a divisão na meia-noite ficam desajeitados, e depende de internet.

## Design
**Tela inicial**
- Botão grande "Iniciar plantão" grava a data e hora atuais. Enquanto está em andamento, a tela mostra "Em plantão desde HH:MM" e o botão "Encerrar". O estado sobrevive ao fechar o app.
- "Lançar manualmente": campos de data, hora inicial e hora final.

**Regra da meia-noite**
Um plantão que cruza a meia-noite é salvo dividido por dia: até 23:59 e a partir de 00:00 do dia seguinte. A regra vale para o botão e para o lançamento manual (hora final menor que a inicial = dia seguinte).

**Resumo**
- Seletor de período: mês atual por padrão, com opção de escolher datas de início e fim.
- Tabela DATA (dd/mm) | HORA INICIAL | HORA FINAL, ordenada por data e com visual limpo para print.
- Rodapé com o total de horas (HH:MM) e a quantidade de plantões.
- Tocar numa linha mostra a duração e o dia da semana, com opções de editar e excluir.

**Dados**
- Guardados no armazenamento do navegador (localStorage). O app pede armazenamento persistente quando o navegador permite.
- "Exportar backup" baixa um arquivo JSON; "Importar backup" restaura esse arquivo.

**Entrega**
Um site estático (HTML/CSS/JS, sem build) com manifest e service worker para instalar e funcionar offline. Hospedagem gratuita no GitHub Pages.

## Decisões do builder (minhas, ajustáveis)
- Mês atual como período padrão do resumo.
- Total e quantidade no rodapé do resumo (dá para cortar no print).
- Backup em JSON, feito manualmente.
- Conta e repositório do GitHub Pages: a definir com o usuário na hora de publicar.
