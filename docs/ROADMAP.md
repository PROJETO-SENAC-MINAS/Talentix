# Roadmap do Talentix

O Talentix foi planejado em **23 updates**, de outubro de 2026 a maio de 2027, com no máximo
três entregas por mês. No GitHub, cada mês é um **marco (milestone)** e cada update é uma
**issue** com o que falta para o aceite. O planejamento completo, com as entregas e os critérios
de cada update, está em [historico/agenda-original.md](historico/agenda-original.md).

- Marcos: <https://github.com/PROJETO-SENAC-MINAS/Talentix/milestones>
- Issues do roadmap: <https://github.com/PROJETO-SENAC-MINAS/Talentix/issues?q=label%3Aroadmap>

## Visão para maio de 2027

| Área | Resultado esperado |
|---|---|
| Candidato | Perfil profissional, currículo, busca, matching, candidatura, acompanhamento, entrevistas e recomendações |
| Empresa/RH | ATS completo, banco de talentos, pipeline, entrevistas, avaliações, comunicação e analytics |
| IA | Matching explicável, resumo de perfil, análise de lacunas e assistência ao recrutador |
| Plataforma | Segurança, acessibilidade, observabilidade, SEO, administração e integrações |

## Cronograma

| Mês | Update 1 | Update 2 | Update 3 |
|---|---|---|---|
| **Out/26** | 1. Arquitetura e CI | 2. Segurança e contas | 3. Acessibilidade |
| **Nov/26** | 4. Perfil profissional | 5. Currículo inteligente | 6. Busca de vagas |
| **Dez/26** | 7. Pipeline (kanban) | 8. Scorecards | 9. Banco de talentos |
| **Jan/27** | 10. Agenda | 11. Comunicação | 12. Automações |
| **Fev/27** | 13. Matching | 14. IA explicável | 15. Assistente |
| **Mar/27** | 16. Empresas públicas | 17. Vagas públicas e SEO | 18. PWA e celular |
| **Abr/27** | 19. Analytics | 20. Equipes e permissões | 21. LGPD e auditoria |
| **Mai/27** | 22. Hardening | 23. Versão 1.0 e apresentação | — |

## Decisões do produto

- A IA é **apenas informativa**: nunca publica vaga, contrata, reprova ou altera um perfil sozinha.
- Entrevistas são agendadas manualmente; o autoagendamento ficou para depois da versão 1.0.
- Comunicação em massa exige permissão, contexto, limites, preferências do usuário e auditoria.
- O SMTP é a integração de e-mail atual; calendários e videoconferência têm pontos de extensão.
- O sistema precisa rodar no computador do SENAC sem Docker e sem npm (eles são usados só no desenvolvimento e no CI).
- Fora da versão 1.0: folha de pagamento, ponto, onboarding de funcionários, app nativo,
  cursos e videoconferência próprios e cobrança real.

## Estado de cada update

Legenda: **CONCLUÍDO** exige implementação, validação e aceite; **PARCIAL** indica o que falta;
**BLOQUEADO** depende de algo externo; **FORA DO ESCOPO** registra um adiamento confirmado.

| Update / mês | Antes | Agora e evidência de implementação | Pendência para aceite completo |
|---|---|---|---|
| 1 — Out/26, arquitetura | PARCIAL | PARCIAL: FastAPI/MySQL, migrations 001–010, bootstrap de privilégio mínimo, servidor frontend restrito, execução sem Docker | Restore/recuperação e operação no computador do SENAC |
| 2 — Out/26, contas | PARCIAL | PARCIAL: sessões persistidas, CSRF, bcrypt, confirmação, revogação e regressões | Homologação de entrega SMTP. A senha SMTP exposta foi trocada em 05/12/2026; limpar o histórico do Git é decisão da equipe |
| 3 — Out/26, acessibilidade | PARCIAL | PARCIAL: Axe WCAG 2.2 A/AA, teclado, mobile e reflow nos painéis/ATS/Central | Leitor de tela, zoom real, textos e revisão humana |
| 4 — Nov/26, perfil | PARCIAL | PARCIAL: experiências/formações/projetos/certificações, privacidade e revisão manual preservados | Aceite humano; detalhes no [histórico técnico](historico/historico-tecnico.md) |
| 5 — Nov/26, currículo | PARCIAL | PARCIAL: versões, importação com seleção e confirmação, PDF privado e worker | Corpus real autorizado e avaliação de extração |
| 6 — Nov/26, busca | PARCIAL | PARCIAL: filtros, busca salva/alertas, testes HTTP/MySQL/navegador | Homologação de relevância e entrega dos alertas |
| 7 — Dez/26, pipeline | PARCIAL | PARCIAL: Kanban por vaga, histórico, concorrência, navegação e movimentação por teclado | Aceite de operação/UX |
| 8 — Dez/26, scorecards | PARCIAL | PARCIAL: avaliações cegas e permissões; entrevistador limitado à atribuição na API | Homologar experiência de formulário do entrevistador na Central/ATS |
| 9 — Dez/26, CRM | PARCIAL | PARCIAL: consentimento por empresa, pools, convites/revogação e testes reais | Política de retenção final e aceite |
| 10 — Jan/27, agenda | PARCIAL | PARCIAL: UTC/fuso IANA, duração, conflito concorrente, repetição segura, versões, reagendar/cancelar/realizar, lembretes | Homologar fusos e operação manual; autoagendamento adiado |
| 11 — Jan/27, comunicação | PARCIAL | PARCIAL: timeline por processo, leitura, modelos, lote limitado/consentido, PDF privado, outbox com retentativas | SMTP externo real e revisão dos textos/modelos |
| 12 — Jan/27, automações | NÃO INICIADO | PARCIAL: regras determinísticas, tarefas, notificações/e-mail, histórico e execução única comprovada | Homologar regras na rotina; nenhuma decisão seletiva automática |
| 13 — Fev/27, matching | PARCIAL | PARCIAL: V2 local, TF-IDF, aliases, habilidades ponderadas e atributos estruturados sensíveis excluídos | Embeddings semânticos e avaliação de qualidade não implementados; experiência/formação/logística sem pontuação estruturada |
| 14 — Fev/27, explicação | PARCIAL | PARCIAL: fatores/pesos, lacunas, obrigatórios, limites, versão e histórico persistidos | Calibração, avaliação de viés e aceite das explicações |
| 15 — Fev/27, assistente | NÃO INICIADO | PARCIAL: orientações de perfil, resumo de vaga e perguntas sugeridas integradas à Central | É assistência determinística, sem modelo generativo ou avaliação com usuários |
| 16 — Mar/27, empresas públicas | NÃO INICIADO | PARCIAL: publicação explícita, cultura/benefícios/tecnologias, vagas e avaliações moderadas | Capa/redes sociais e revisão editorial completa |
| 17 — Mar/27, SEO | NÃO INICIADO | PARCIAL: HTML SSR, canonical/OG/JSON-LD, sitemap/robots, país, expiração e salário confidencial protegido | Domínio HTTPS, validação externa e indexação pelo buscador |
| 18 — Mar/27, PWA | NÃO INICIADO | PARCIAL: manifest/ícones, instalação, offline sem cache privado, push consentido com allowlist e fila | Push externo e instalação em dispositivos reais |
| 19 — Abr/27, analytics | PARCIAL | PARCIAL: coorte, filtros, conversão/desistência, histórico de tempo por etapa, CSV/PDF privado | Origem/departamento não coletados; carga sustentada e aceite das definições |
| 20 — Abr/27, RBAC | PARCIAL | PARCIAL: multiempresa, cinco papéis, convites, revogação, publicação privilegiada e último Owner protegido | Homologação completa de todos os papéis na interface |
| 21 — Abr/27, governança | PARCIAL | PARCIAL: auditoria/IP, exportação própria, consentimento, exclusão cancelável/anonimização e retenção conservadora | Política definitiva de candidaturas/backups/auditoria e revisão dos responsáveis |
| 22 — Mai/27, hardening | NÃO INICIADO | PARCIAL: regressões, MySQL concorrente, revisão de fonte/Bandit, auditoria de dependências e CI ampliado | Pentest independente, carga, restore e infraestrutura HTTPS |
| 23 — Mai/27, RC/apresentação | NÃO INICIADO | PARCIAL: roteiro integrado fictício e instruções de operação disponíveis | Congelamento, aceite, apresentação e RC na data oficial |

### Evidências (registro de 14/10/2026)

- Suíte rápida: 138 testes aprovados naquela data (hoje são 151).
- MySQL real 8.0.46: preparação limpa/upgrade legado e migrations repetidas; cenários anteriores
  e cenário integrado com conflito concorrente, repetição, revogação, worker, exportações e privacidade.
- Navegador real: perfil/importação, 15 casos de painéis, ATS em quatro larguras, fluxo de 33 casos
  e ATS real. A Central e páginas públicas acrescentam cenários próprios de Axe, isolamento e cache.
- `python/check_sast.py`: 30 alertas B608 médios revisados individualmente, sem alertas altos;
  novo achado/arquivo alterado exige revisão e falha no CI. Não foram suprimidas regras.
- `pip-audit` e `npm audit`: nenhuma vulnerabilidade conhecida encontrada na execução local.
- Ambiente local não tinha Docker; o bootstrap Compose é validado no job próprio do GitHub Actions.
- Playwright 1.63 local usou Chromium 141 por indisponibilidade do download padrão nesse ambiente;
  o CI instala o Chromium padrão da versão fixada. Isso limita a equivalência local/CI.

Resultados detalhados de API, Axe, screenshots e logs são gerados em `test-results/` e nos artefatos do CI.
A auditoria automática não certifica WCAG, privacidade ou segurança integral.

### Decisões e bloqueios

Decisões confirmadas: completar o produto com o fluxo integrado primeiro, IA apenas informativa,
mais controle sobre dados sensíveis, comunicação somente autorizada e preservação das entregas,
dos dados, das APIs e da identidade visual.

Autoagendamento e integrações funcionais Calendar/Outlook/Meet/Teams: FORA DO ESCOPO desta
entrega inicial. A agenda preserva horários/fuso/link/versão para adaptadores futuros.
SMTP e push reais: BLOQUEADOS para homologação externa sem configuração/credenciais atuais.
Rotação de credenciais históricas, domínio/HTTPS e aceite humano dependem dos responsáveis.
Esses pontos não foram apresentados como concluídos nem impedem testar a implementação local.

Próxima ação de produto: homologar o roteiro da seção [Operação da plataforma](OPERACAO.md), registrar aceite por update
e priorizar as lacunas técnicas indicadas. Não mover releases futuras para a data desta execução.
