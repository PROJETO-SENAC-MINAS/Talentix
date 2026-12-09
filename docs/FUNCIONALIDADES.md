# Funcionalidades

O Talentix tem quatro perfis de acesso. Cada perfil vê somente o que é dele: a API
confere o papel e a empresa de quem faz o pedido em todas as rotas, então esconder um
botão na tela nunca é a única proteção.

| Perfil | Quem é | Painel |
|---|---|---|
| Candidato | Pessoa procurando vaga | `html/dashboard-candidato.html` |
| Empresa | Responsável pela conta da empresa | `html/dashboard-empresa.html` |
| Recrutador | Pessoa da equipe vinculada a uma empresa | `html/dashboard-recrutador.html` |
| Administrador | Equipe que administra a plataforma | `html/dashboard-admin.html` |

## Para todos os perfis

- **Conta:** cadastro, login, recuperação de senha por e-mail e confirmação de e-mail.
- **Aba Segurança:** trocar a senha, verificação em duas etapas (2FA), lista de sessões
  ativas com opção de encerrar uma ou todas, e status da conta.
- **Preferências:** modo escuro, alto contraste, texto ampliado e menos movimento. O
  botão "Acessibilidade" fica em todas as páginas.
- **Tix, o ajudante:** o T do Talentix em 3D, com olhos, no canto da tela. Mostra uma dica
  na primeira visita a cada página ou aba, responde às dúvidas comuns da tela (com "Mostrar
  onde") e lista os campos que faltam quando um formulário dá erro. As respostas são fixas
  (sem IA). Liga e desliga, junto com as dicas automáticas, no menu "Acessibilidade".
- **Visual:** fonte Arial em todo o site e marca d'água com o T do Talentix no fundo das páginas.
- **Mensagens e notificações:** conversa por processo seletivo e avisos dentro do site.
  O e-mail só é enviado quando o SMTP está configurado.
- **Central de processos** (`html/central.html`): agenda, comunicação, orientações,
  privacidade e, para empresas, equipe, automações, analytics e páginas públicas.
- **Aplicativo instalável (PWA):** o site pode ser instalado no celular ou no computador
  e mostra uma tela própria quando está sem internet.

## Candidato

| Aba | O que dá para fazer |
|---|---|
| Início | Candidaturas em andamento, próxima entrevista, vagas recomendadas e o que falta no perfil. |
| Perfil | Página única com índice de seções, em modo de leitura: os dados salvos aparecem e cada formulário grande abre pelo botão da seção ("Editar dados do perfil", "Adicionar projeto"...). Seções: dados pessoais, foto, habilidades, idiomas, projetos, experiências, formação e certificados. Os certificados aparecem em cartões e aceitam a foto do documento (JPG, PNG ou WebP, até 5 MB), que o próprio candidato abre ampliada, troca ou remove; a imagem só é visível ao dono, à administração e a empresas que receberam uma candidatura dele. Os projetos aparecem como cartões de sites, com o endereço e o botão "Visitar site". Mostra o quanto o perfil está completo. Habilidades técnicas repetidas são recusadas, mesmo escritas de outro jeito ("Linguagem: HTML" quando já existe "HTML"), no cadastro manual e na importação do currículo. |
| Perfil → Currículos | Enviar currículo em PDF, DOC ou DOCX (botão ou arrastar o arquivo), importar os dados para o perfil revisando campo a campo e guardar versões nomeadas do currículo. |
| Vagas | Busca com filtros (cargo, palavra-chave, local, modalidade, nível, contrato, área, salário e habilidades), buscas salvas com alerta, detalhe completo da vaga (no computador abre num painel ao lado da lista; no celular, em tela cheia) com logo da empresa e compatibilidade explicada habilidade por habilidade. |
| Minhas candidaturas | Linha do tempo com a data de cada etapa (Enviada, Em análise, Triagem, Entrevista e resultado), botão "Adicionar à agenda" (arquivo `.ics`) e cancelamento da candidatura enquanto o processo está aberto. Em "Acompanhar", o histórico do processo junta mensagens, entrevistas, anexos e e-mails da candidatura em ordem. |
| Mensagens e Notificações | Conversas com as empresas e avisos de mudança de etapa. |
| Desenvolvimento | Análises de compatibilidade, vagas recomendadas, cursos recomendados e vagas favoritas. |

Ao se candidatar, o candidato escolhe a versão do currículo que a empresa vai ver e
responde às perguntas de triagem da vaga, quando houver. Na Central ele exporta os
próprios dados em JSON, gerencia consentimentos e pode pedir a exclusão da conta (o
pedido pode ser cancelado antes de ser processado).

## Empresa

| Aba | O que dá para fazer |
|---|---|
| Início | Números da empresa, primeiros passos para quem acabou de se cadastrar e relatório por vaga em CSV ou PDF. |
| Vagas | Criar, editar, publicar e encerrar vagas. Cada vaga pode ter até 5 perguntas de triagem (sim/não ou resposta curta). Depois da primeira resposta, as perguntas ficam fixas. |
| Candidatos | Processo seletivo por vaga: currículo enviado, respostas de triagem e mudança de status. Ao marcar "Recusada", a conversa abre com uma mensagem de retorno pronta, que a empresa revisa antes de enviar. |
| Mensagens e Notificações | Conversas por candidatura e avisos. |
| Equipe | Convidar recrutadores e definir papéis (Owner, RH Admin, Recrutador, Hiring Manager, Entrevistador). Remover um vínculo tira o acesso na hora. |
| Dados da empresa | Nome fantasia, setor, descrição, site e endereço. A API já recebe o logo (`POST /uploads/logo-empresa/{id}`), mas o painel ainda não tem o botão de envio. |

### ATS (`html/ats.html`)

- **Pipeline:** quadro (kanban) por vaga com as etapas do processo. O cartão pode ser
  arrastado ou movido pelo teclado e mostra há quantos dias o candidato está na etapa.
- **Status sincronizado:** mover o cartão atualiza o status da candidatura e mudar o
  status no painel move o cartão. O candidato vê a mesma etapa na linha do tempo.
- **Scorecards:** critérios definidos pela empresa e avaliação cega (uma pessoa não vê a
  nota das outras antes de avaliar).
- **Comparação:** 2 ou 3 candidatos lado a lado, com notas e respostas de triagem.
- **Banco de talentos:** grupos de candidatos para futuras vagas, sempre com o
  consentimento do candidato para aquela empresa.

### Central de processos, parte da empresa

- **Agenda:** entrevistas marcadas manualmente, com fuso horário, duração, aviso de
  conflito, reagendamento e cancelamento.
- **Comunicação:** modelos de mensagem e envios em lote só para quem autorizou.
- **Automações:** regras de lembrete e de tarefa (por exemplo, "candidatura parada há 7
  dias"). Nenhuma regra aprova ou reprova alguém.
- **Orientação de IA:** fatores de compatibilidade, lacunas e sugestões de perguntas
  para a entrevista. É só informativa: a decisão é sempre de uma pessoa.
- **Analytics:** funil por vaga e por período, com exportação em CSV e PDF.
- **Páginas públicas:** publicar a página da empresa (`/p/empresa/{slug}`) e das vagas
  (`/p/vaga/{slug}`) com data de expiração e moderação de avaliações.

## Recrutador

O recrutador usa o mesmo painel da empresa, limitado às permissões do seu vínculo. Se
estiver em mais de uma empresa, escolhe qual está usando e a API confere essa escolha
em cada pedido. Se o vínculo for removido, o acesso termina na mesma hora.

## Administrador

| Aba | O que dá para fazer |
|---|---|
| Início | Totais da plataforma, "Precisa de atenção" (denúncias abertas, empresas sem verificação e mensagens de contato novas, com atalho para cada aba) e evolução semanal de cadastros e candidaturas. Editar usuário ou empresa abre num painel lateral no computador. |
| Usuários | Busca com filtros e paginação, edição, "Desativar acesso" (menu "⋯", com confirmação) e arquivamento, que mantém o histórico. |
| Empresas | Mesmo padrão de usuários, para as empresas cadastradas. |
| Denúncias | Denúncias feitas pelos usuários para moderação. |
| Catálogo | Cursos recomendados e idiomas disponíveis no perfil. |
| Contato | Mensagens enviadas pelo formulário de contato do site. |

No celular, as tabelas do administrador viram cartões. Toda ação administrativa fica
registrada na trilha de auditoria. O administrador também pode entrar no "modo usuário"
(`html/dashboard.html`) e, nesse modo, perde os poderes de administração.

## Páginas públicas

- **Página inicial** (`html/index.html`) com números reais da plataforma
  (`/publico/numeros`) e a seção "Sobre o projeto".
- **Vitrine de vagas** em `/p/vagas`, páginas de vaga e de empresa com Open Graph para
  aparecer bem quando o link é compartilhado, e sitemap para buscadores.
- **Contato, termos de uso e política de privacidade.**

## O que o sistema não faz

Estes limites são decisões do projeto, e não esquecimentos:

- Não cobra de verdade. O módulo financeiro guarda assinaturas internas, sem checkout.
- A IA não decide. Ela não publica, não aprova, não reprova e não muda perfis sozinha.
- Entrevistas não são marcadas automaticamente; uma pessoa escolhe o horário.
- Não há folha de pagamento, ponto, app nativo, videoconferência própria nem cursos
  hospedados na plataforma.
- A entrega de e-mail e de push não foi homologada com provedores reais.
