# Planejamento original (outubro/2026 a maio/2027)

> Plano de 23 updates escrito no início do projeto e preservado como referência.
> O estado atual de cada update está em [ROADMAP.md](../ROADMAP.md).


## Visão do Talentix para maio de 2027

O produto final deveria funcionar como quatro sistemas integrados:

| Área | Resultado esperado |
|---|---|
| Candidato | Perfil profissional, currículo, busca, matching, candidatura, acompanhamento, entrevistas e recomendações |
| Empresa/RH | ATS completo, banco de talentos, pipeline, entrevistas, avaliações, comunicação e analytics |
| IA | Matching explicável, busca semântica, resumo de perfil, análise de lacunas e assistência ao recrutador |
| Plataforma | Segurança, acessibilidade, observabilidade, SEO, administração, integrações e deploy real |

A regra será **até 3 releases relevantes por mês**, evitando commits gigantes e permitindo testar cada módulo antes do próximo.

## Outubro de 2026 — Fundação profissional

### Update 1 — Estabilização e arquitetura

Primeiro eu fecharia completamente a base que já existe.

Entregas:

- deixar GitHub Actions 100% verde;
- eliminar inconsistências entre `talentix_db.sql`, migrations e banco existente;
- migrations versionadas `001`, `002`, `003` etc.;
- padronizar erros da API;
- revisar todos os endpoints;
- documentação OpenAPI organizada;
- logging estruturado;
- IDs de requisição;
- separar configurações `development`, `test` e `production`;
- Docker Compose com FastAPI + MySQL;
- script único de instalação;
- seed de demonstração.

Critério de conclusão:

```text
clone
→ configurar .env
→ docker compose up
→ migrations
→ seed
→ aplicação funcionando
```

sem intervenções manuais.

### Update 2 — Segurança e contas 2.0

O login já existe, mas precisa evoluir para padrão de produto real.

Implementaria:

- confirmação de e-mail;
- alteração de e-mail;
- alteração de senha;
- sessões ativas;
- botão “encerrar todas as sessões”;
- rate limiting;
- proteção contra brute force;
- bloqueio temporário após tentativas repetidas;
- autenticação em dois fatores opcional;
- registro de último login;
- histórico de acessos;
- auditoria de alterações administrativas;
- permissões mais granulares.

Novo conceito:

```text
Usuário
 ├── Candidato
 ├── Empresa
 ├── Recrutador
 └── Administrador
```

mas permitindo múltiplos papéis quando necessário.

### Update 3 — Acessibilidade completa

Esse deveria ser um diferencial forte do Talentix.

Meta:

**WCAG 2.2 AA.**

O W3C recomenda WCAG 2.2 para maximizar a acessibilidade futura, cobrindo necessidades relacionadas a visão, audição, movimento e aspectos cognitivos, em desktop e dispositivos móveis. [W3C](https://www.w3.org/TR/wcag/)

Implementaria:

- navegação completa por teclado;
- foco visível;
- contraste adequado;
- `aria-label`;
- landmarks semânticos;
- formulários acessíveis;
- mensagens de erro acessíveis;
- suporte a leitores de tela;
- `prefers-reduced-motion`;
- zoom 200% sem quebrar interface;
- tamanho mínimo de áreas clicáveis;
- modo alto contraste;
- testes automatizados de acessibilidade.

Isso combina muito bem com o próprio conceito do nome **Talentix: ampliar acesso às oportunidades**.

## Novembro de 2026 — Experiência do candidato

### Update 4 — Perfil profissional 2.0

O candidato passaria a ter um perfil comparável a plataformas profissionais.

Adicionar:

- foto;
- headline;
- apresentação;
- cidade/estado;
- disponibilidade;
- modalidade desejada;
- pretensão salarial;
- tipos de contrato;
- experiências;
- formações;
- certificados;
- cursos;
- projetos;
- habilidades;
- idiomas;
- links GitHub/LinkedIn/portfólio;
- preferências profissionais.

Criaria ainda um:

```text
Completude do perfil: 82%
```

com orientações:

```text
+10% adicionar experiência
+5% adicionar GitHub
+3% adicionar idioma
```

### Update 5 — Currículo inteligente

Hoje vocês têm currículos, mas podem transformar isso em um sistema muito mais interessante.

Implementaria:

```text
Upload PDF
      ↓
Extração de texto
      ↓
Experiências
Formação
Skills
Idiomas
Contato
      ↓
Sugestão para preencher perfil
```

Nunca alteraria automaticamente os dados; o candidato confirma.

Também:

- múltiplas versões de currículo;
- currículo principal;
- preview no navegador;
- geração de currículo Talentix;
- exportação PDF;
- histórico de versões;
- currículo específico por candidatura.

### Update 6 — Busca de vagas profissional

Criaria um verdadeiro mecanismo de busca:

```text
Cargo
Localização
Remoto/Híbrido/Presencial
Faixa salarial
Senioridade
Contrato
Empresa
Data de publicação
Skills
```

Com:

- paginação;
- ordenação;
- autocomplete;
- histórico de pesquisas;
- buscas salvas;
- filtros persistentes;
- alerta de novas vagas.

Isso transforma o sistema de “lista de vagas” em marketplace de empregos.

## Dezembro de 2026 — ATS para empresas

### Update 7 — Pipeline visual

Esse é um dos recursos mais importantes.

Criaria Kanban:

```text
Novos
  ↓
Triagem
  ↓
Entrevista RH
  ↓
Entrevista técnica
  ↓
Proposta
  ↓
Contratado
```

Com drag-and-drop.

Cada vaga poderá ter seu próprio pipeline.

Também:

- motivos de reprovação;
- histórico de movimentação;
- responsável por etapa;
- prazo da etapa;
- observações internas.

### Update 8 — Scorecards e entrevistas estruturadas

Greenhouse coloca contratação estruturada e scorecards no centro do produto, justamente para que candidatos sejam avaliados com os mesmos critérios. [Greenhouse](https://www.greenhouse.com/blog/structured-hiring-explained)

Talentix deveria adicionar:

```text
Entrevista Backend Developer

Python ................ 4/5
SQL ................... 5/5
APIs .................. 4/5
Comunicação ........... 3/5
Resolução de problemas  5/5
```

Com:

- critérios configuráveis;
- pesos;
- comentários;
- avaliadores diferentes;
- média automática;
- decisão final;
- histórico.

Isso deixa o sistema muito mais sério para RH.

### Update 9 — Talent CRM

Hoje um candidato normalmente existe associado ao processo.

Criaria um banco de talentos independente:

```text
Talent Pool
├── Backend
├── Front-end
├── Dados
├── Jovem Aprendiz
└── Estágio
```

Recursos:

- tags;
- notas;
- favoritos;
- pesquisa por skills;
- pesquisa por experiência;
- histórico;
- candidato já avaliado;
- convite para vaga;
- segmentação.

Workable também trata um Talent CRM pesquisável como parte central de seu ATS. [Workable](https://www.workable.com/features/?key=job-descriptions\)

## Janeiro de 2027 — Comunicação e automação

### Update 10 — Agenda de entrevistas

Criaria calendário Talentix:

```text
Janeiro 2027
SEG TER QUA QUI SEX
        14:00 João
             Backend
```

Recursos:

- disponibilidade do recrutador;
- disponibilidade do candidato;
- autoagendamento;
- reagendamento;
- cancelamento;
- timezone;
- lembretes.

Greenhouse e Workable oferecem autoagendamento e integração com calendário justamente para reduzir o trabalho manual de coordenação. [Greenhouse](https://www.greenhouse.com/candidate-experience)

Arquitetura preparada para:

- Google Calendar;
- Outlook;
- Google Meet;
- Microsoft Teams.

### Update 11 — Central de comunicação

Unificaria:

```text
Mensagens
E-mail
Notificações
Eventos
```

dentro de uma timeline:

```text
10:30 Candidato enviou candidatura
11:15 RH abriu currículo
14:20 Mensagem enviada
17:00 Entrevista marcada
```

Também:

- templates de mensagem;
- mensagens em massa;
- lembretes;
- confirmação de leitura;
- anexos;
- resposta diretamente pelo processo seletivo.

### Update 12 — Motor de automação

Esse seria um recurso excelente para apresentação.

Exemplo:

```text
QUANDO
candidatura entrar em "Entrevista"

ENTÃO
enviar notificação
+
enviar e-mail
+
criar tarefa para recrutador
```

Outro:

```text
SE
candidato permanecer 7 dias em Triagem

ENTÃO
avisar recrutador
```

Ou:

```text
SE
score >= 85

ENTÃO
marcar como candidato prioritário
```

Isso aproxima bastante o Talentix de ATS comerciais modernos, nos quais workflows e automações são um recurso central. [Workable](https://www.workable.com/features/?key=job-descriptions\)

## Fevereiro de 2027 — Talentix IA 2.0

Esse deveria ser o mês de maior diferencial técnico.

### Update 13 — Matching semântico

Hoje vocês já têm TF-IDF e skills.

Eu manteria isso como camada explicável, mas adicionaria embeddings.

Arquitetura:

```text
Vaga
 ↓
Skills + texto + experiência
 ↓
Embedding

Candidato
 ↓
Currículo + skills + experiência
 ↓
Embedding

        ↓

similaridade semântica
+
requisitos obrigatórios
+
pesos do recrutador
+
regras estruturadas
        ↓
Score Talentix
```

Resultado:

```text
Compatibilidade: 87%

Skills obrigatórias     92%
Experiência             80%
Formação                90%
Localização            100%
Skills desejáveis       75%
```

Não apenas:

```text
87%
```

### Update 14 — IA explicável

A IA nunca deveria apenas dizer “esse candidato é melhor”.

Mostrar:

```text
Pontos fortes
• Python: 2 anos
• FastAPI
• MySQL
• APIs REST

Lacunas
• Docker solicitado
• AWS desejável
• inglês intermediário solicitado
```

Para candidatos:

```text
Você tem 7 de 9 requisitos.
```

Para RH:

```text
Por que o candidato recebeu 84%?
```

Isso segue uma direção sensata em produtos atuais: usar IA dentro de critérios definidos e manter humanos responsáveis pela decisão. [Greenhouse](https://www.greenhouse.com/blog/structured-hiring-explained)

### Update 15 — Assistente Talentix

Criaria um assistente de IA restrito ao domínio da plataforma.

Para empresa:

```text
"Crie uma descrição para uma vaga
de desenvolvedor Python Júnior."
```

Ele produz rascunho, nunca publica automaticamente.

Para candidato:

```text
"Como posso melhorar meu perfil para esta vaga?"
```

Resultado:

```text
1. Adicionar experiência com APIs
2. Informar seu conhecimento em SQL
3. Adicionar projeto FastAPI ao portfólio
```

Também:

- resumo automático de candidato;
- resumo de vaga;
- sugestão de skills;
- sugestão de perguntas de entrevista.

LinkedIn hoje destaca assistência de IA para busca, insights e mensagens de recrutamento, enquanto Gupy usa IA para ordenar candidatos conforme critérios definidos. [LinkedIn Business Solutions](https://business.linkedin.com/hire/product-update/wave2-2025)

## Março de 2027 — Marketplace e alcance

### Update 16 — Página pública de empresas

Cada empresa ganha algo como:

```text
talentix.com.br/empresa/nubank
```

Com:

- logo;
- capa;
- descrição;
- setor;
- tamanho;
- localização;
- cultura;
- benefícios;
- tecnologias;
- redes;
- vagas abertas;
- avaliações.

Isso transforma Talentix também em plataforma de employer branding.

### Update 17 — Página pública de vagas + SEO

Cada vaga:

```text
talentix.com.br/vagas/desenvolvedor-python-1234
```

Adicionar:

```html
<script type="application/ld+json">
{
  "@type": "JobPosting"
}
</script>
```

O Google documenta que `JobPosting` pode tornar vagas elegíveis à experiência especializada de busca de empregos, inclusive com informações como cargo, local e empresa. [Google for Developers](https://developers.google.com/search/docs/appearance/structured-data/job-posting?hl=pt-br\)

Também:

- sitemap;
- canonical URL;
- Open Graph;
- compartilhamento LinkedIn;
- compartilhamento WhatsApp;
- metadata dinâmica.

Isso pode trazer candidatos sem eles conhecerem Talentix previamente.

### Update 18 — PWA e experiência mobile

Transformaria em Progressive Web App.

Adicionar:

```text
manifest.json
service-worker.js
icons/
```

Permitir:

```text
Instalar Talentix
```

no celular.

Também:

- layout mobile completo;
- notificações push;
- navegação mobile;
- candidatura simplificada;
- upload de currículo pelo celular.

Não faria app Android/iOS separado nesse estágio. PWA entrega muito mais resultado pelo tempo disponível.

## Abril de 2027 — Plataforma empresarial

### Update 19 — Analytics avançado

Dashboard de RH deveria mostrar:

```text
Vagas abertas
Candidaturas
Conversão
Tempo médio por etapa
Tempo até contratação
Taxa de desistência
Origem dos candidatos
Entrevistas realizadas
Taxa de aprovação
```

Funil:

```text
1.250 candidaturas
      ↓ 38%
475 triagens
      ↓ 40%
190 entrevistas
      ↓ 20%
38 propostas
      ↓ 84%
32 contratações
```

Também:

- filtro por período;
- vaga;
- recrutador;
- departamento;
- exportação CSV/PDF.

Analytics já faz parte do núcleo de ATS como Greenhouse e Workable. [Greenhouse](https://www.greenhouse.com/pricing)

### Update 20 — Empresa multiusuário e RBAC

Hoje existe empresa/recrutador.

Eu expandiria para:

```text
Empresa
├── Owner
├── Administrador RH
├── Recrutador
├── Hiring Manager
└── Entrevistador
```

Permissões:

| Função | Vagas | Candidatos | Entrevistas | Financeiro |
|---|---:|---:|---:|---:|
| Owner | ✓ | ✓ | ✓ | ✓ |
| RH Admin | ✓ | ✓ | ✓ | — |
| Recrutador | ✓ | ✓ | ✓ | — |
| Hiring Manager | leitura | ✓ | ✓ | — |
| Entrevistador | — | limitado | ✓ | — |

Isso é muito mais próximo de sistemas empresariais reais.

### Update 21 — Auditoria, LGPD e governança

Criaria:

```text
AuditLogs
```

registrando:

```text
Quem
Quando
IP
Ação
Recurso
Valor anterior
Valor novo
```

Também:

- consentimentos;
- exportar meus dados;
- excluir conta;
- anonimização;
- retenção de currículos;
- política de dados;
- histórico de consentimento;
- exclusão automática após período configurado.

Admin poderia consultar:

```text
Arthur alterou vaga #382
01/04/2027 14:32
```

## Maio de 2027 — Fechamento do produto

Eu faria apenas **duas grandes releases** nesse mês.

### Update 22 — Hardening e performance

Nenhuma funcionalidade nova grande.

Somente qualidade:

```text
segurança
performance
acessibilidade
responsividade
testes
bugs
UX
```

Executaria:

- testes unitários;
- testes de API;
- MySQL real;
- testes E2E;
- Playwright;
- testes de acessibilidade;
- testes de carga;
- concorrência;
- uploads;
- segurança;
- recuperação de senha;
- permissões;
- migrations;
- backup/restore.

Meta:

```text
CI: 100% verde
```

e nenhuma vulnerabilidade crítica conhecida nas dependências.

## Update 23 — Release Candidate e apresentação final

Entre aproximadamente **10 e 20 de maio de 2027**, congelaria funcionalidades.

Versão:

```text
Talentix 1.0 RC
```

Depois só:

```text
bugfix
documentação
polimento
```

Entrega final:

```text
Talentix 1.0
```

com ambiente de demonstração real.

Prepararia três usuários:

```text
candidato@demo.talentix.com
empresa@demo.talentix.com
admin@demo.talentix.com
```

e dados fictícios cuidadosamente construídos.

A demonstração deveria conseguir mostrar em sequência:

```text
CANDIDATO
cria perfil
→ adiciona currículo
→ recebe recomendação
→ visualiza explicação da IA
→ candidata

EMPRESA
publica vaga
→ recebe candidato
→ vê matching
→ movimenta pipeline
→ avalia scorecard
→ agenda entrevista

CANDIDATO
recebe notificação
→ escolhe horário
→ acompanha processo

EMPRESA
finaliza contratação

ADMIN
visualiza métricas
→ usuários
→ empresas
→ denúncias
→ auditoria
```

Essa história vale muito mais em uma apresentação do que mostrar 100 endpoints isolados.

## Cronograma resumido

| Mês | Update 1 | Update 2 | Update 3 |
|---|---|---|---|
| **Out/26** | Arquitetura/CI | Segurança 2.0 | Acessibilidade |
| **Nov/26** | Perfil 2.0 | Currículo inteligente | Busca de vagas |
| **Dez/26** | Pipeline Kanban | Scorecards | Talent CRM |
| **Jan/27** | Agenda | Comunicação | Automações |
| **Fev/27** | Matching semântico | IA explicável | Assistente IA |
| **Mar/27** | Empresa pública | SEO/JobPosting | PWA/mobile |
| **Abr/27** | Analytics | RBAC empresarial | LGPD/auditoria |
| **Mai/27** | Hardening | Talentix 1.0 | — |

São **23 releases relevantes em oito meses**, nunca ultrapassando três em um mês.

## O que eu deixaria fora da versão 1.0

Mesmo plataformas como Workable hoje agrupam recursos como SMS, videoentrevistas, assessments, referrals, e-signatures e diversos sistemas de RH. [Workable](https://www.workable.com/pricing) Tentar implementar todos de forma completa diminuiria a qualidade do Talentix.

Eu deixaria para uma eventual **Talentix 2.0**:

- folha de pagamento;
- controle de ponto;
- onboarding de funcionário completo;
- avaliação de desempenho de funcionários;
- benefícios;
- app Android/iOS nativo;
- marketplace de cursos próprio;
- background check real;
- assinatura eletrônica própria;
- videoconferência própria.

Em 1.0, é melhor **integrar** esses serviços do que tentar recriá-los.

## Os cinco diferenciais que eu priorizaria

Se chegarmos em maio com apenas cinco coisas realmente excepcionais, eu escolheria:

1. **Matching explicável**, não uma porcentagem misteriosa.
2. **Pipeline + contratação estruturada + scorecards**.
3. **Experiência excelente de candidato**, especialmente mobile.
4. **Acessibilidade WCAG 2.2 AA**.
5. **Arquitetura, segurança e testes de nível profissional**.

O Talentix então deixaria de parecer apenas “um site para procurar emprego” e passaria a se apresentar como um **ATS + marketplace de vagas + Talent CRM + mecanismo de matching**, que é uma posição muito mais convincente diante dos professores e também muito melhor para seu portfólio.

A partir de agora, eu trataria esse cronograma como o **roadmap oficial do projeto**: cada uma dessas 23 entregas vira um milestone no GitHub, com issues menores, critérios de aceite e testes associados.
