# JuMakeup — Studio de Beleza

O JuMakeup é um sistema completo de agendamento online para maquiagem profissional, desenvolvido para o estúdio de beleza da Julia Roberta, em Campina Grande, Paraíba. A plataforma permite que clientes marquem horários para formaturas, ensaios fotográficos, festas e noivas, enquanto a equipe gerencia atendimentos, serviços, clientes, portfólio e depoimentos por meio de um painel administrativo. O projeto é dividido em duas partes: um frontend em React com Vite e Tailwind CSS, e um backend em Python com FastAPI e PostgreSQL.

## Sobre o projeto

O sistema nasceu da necessidade de digitalizar o fluxo de agendamentos do estúdio JuMakeup. Antes, todo o controle era feito de forma manual, o que gerava dificuldades para organizar horários, confirmar presença e lembrar clientes dos atendimentos. Com esta aplicação, a cliente acessa o site, escolhe o serviço, seleciona data e horário disponíveis, recebe um código de verificação por e-mail e finaliza o agendamento. Cada agendamento gera um token único que permite à cliente confirmar ou cancelar o atendimento pelo link recebido por e-mail, sem precisar fazer login.

Do lado administrativo, a proprietária e a equipe têm acesso a um painel completo onde é possível visualizar a agenda do dia, gerenciar agendamentos pendentes, concluídos e cancelados, cadastrar e editar serviços com preço e duração, controlar horários de trabalho por profissional, bloquear datas na agenda, administrar clientes e usuários do sistema, publicar itens de portfólio e depoimentos, e ajustar a aparência do site, como a imagem principal da página inicial.

O frontend é uma aplicação React 19 construída com Vite, consumindo a API do backend via REST e WebSocket para atualizações em tempo real. O design utiliza uma paleta de cores inspirada em maquiagem, com tons de rosa, ouro e nude, além de fontes elegantes como Playfair Display, Cormorant Garamond e Lato. A navegação pública inclui seções de Hero, Sobre, Serviços, Portfólio e Depoimentos, com um botão flutuante do WhatsApp para contato direto.

O backend roda com FastAPI e utiliza SQLAlchemy como ORM com PostgreSQL como banco de dados. As migrações são gerenciadas pelo Alembic. A autenticação de clientes é feita por código OTP enviado por e-mail, enquanto o acesso ao painel administrativo usa JWT com sessões gerenciadas por dispositivo. O sistema também envia e-mails automáticos de lembrete de agendamento e código de verificação via SMTP.

## Estrutura de pastas

A raiz do projeto contém o frontend React e arquivos de configuração geral. Dentro dela, a pasta `backend` aloja toda a API em Python, organizada em módulos como `core` para configurações e segurança, `db` para modelos e sessão do banco, `routers` para as rotas da API e `schemas` para validação de dados com Pydantic. Ainda na raiz, a pasta `src` guarda o código React, dividida em `app` para componentes e rotas, `styles` para CSS global e tema, e `utils` para utilitários de API, navegação administrativa e tempo real. A pasta `public` contém arquivos estáticos como o favicon e regras de redirecionamento para aplicações de página única. A pasta `dist` é gerada após o build de produção do frontend. Já a pasta `deploy` reúne arquivos específicos para implantação no servidor, como configuração do Nginx, serviço systemd do FastAPI e variáveis de ambiente de exemplo.

## Tecnologias utilizadas

O frontend utiliza React 19 com TypeScript, Vite como bundler e Tailwind CSS 4 para estilização. A interface de usuário é construída com componentes do shadcn/ui, Radix UI e Material UI, além de bibliotecas como Motion (sucessor do Framer Motion) para animações, Lucide React para ícones, React Hook Form para formulários, Recharts para gráficos e Sonner para notificações. O roteamento é feito com React Router 7.

O backend é baseado em FastAPI com Python 3, usando SQLAlchemy 2.0 com psycopg para conexão ao PostgreSQL. A autenticação utiliza JWT com python-jose e senhas hasheadas com bcrypt e passlib. O envio de e-mails é feito com SMTP padrão da biblioteca smtplib. Para atualizações em tempo real, o projeto usa WebSockets. O banco de dados é gerenciado com Alembic para migrações versionadas.

## Como rodar em desenvolvimento

Para iniciar o projeto localmente, primeiro instale as dependências do frontend com o gerenciador pnpm, que já está configurado no arquivo `pnpm-workspace.yaml`. Execute o comando de instalação na raiz do projeto e depois inicie o servidor de desenvolvimento do Vite, que disponibilizará a aplicação em modo hot-reload, normalmente na porta 5173.

```bash
pnpm install
pnpm dev
```

Para o backend, crie um ambiente virtual Python na pasta `backend`, instale as dependências listadas no `requirements.txt` e configure o arquivo `.env` com as variáveis necessárias, como a URL do banco de dados PostgreSQL, a chave secreta e as credenciais de e-mail SMTP. Em seguida, rode as migrações do Alembic para criar as tabelas no banco e inicie o servidor Uvicorn para disponibilizar a API.

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

O frontend consome a API através da variável de ambiente `VITE_API_BASE_URL`, que deve apontar para o endereço do backend. Em desenvolvimento, se essa variável não estiver definida, o aplicativo tenta detectar automaticamente se está rodando em localhost e ajusta a URL da API conforme necessário.

## Variáveis de ambiente

O projeto utiliza arquivos `.env` para configurar dados sensíveis e ambientes diferentes. No frontend, o arquivo `.env.production` na raiz define a URL base da API em produção, que no caso é `https://jumakeup.com.br/api`. Essa variável é embutida no build pelo Vite e não deve ser alterada após a geração dos arquivos estáticos.

No backend, o arquivo `.env` dentro da pasta `backend` contém a `DATABASE_URL` para conexão com o PostgreSQL, a `SECRET_KEY` para assinatura de tokens JWT, o e-mail e senha do administrador inicial (seed), configurações de SMTP para envio de e-mails, e opções de lembrete de agendamento e autenticação OTP do painel. Em produção, há um arquivo de exemplo na pasta `deploy` que mostra todas as variáveis que devem ser preenchidas no servidor. Ver `backend/.env.example`.

É importante nunca commitar arquivos `.env` reais com senhas e chaves reais. O `.gitignore` já está configurado para ignorar esses arquivos, mantendo apenas exemplos versionados quando disponíveis.

## Banco de dados e migrações

O banco de dados é PostgreSQL e não suporta SQLite, conforme configurado na sessão do SQLAlchemy. Para criar o banco localmente, é necessário criar um usuário e um banco no PostgreSQL, depois apontar a `DATABASE_URL` no `.env` do backend. Com o ambiente virtual ativado, execute o comando de migração do Alembic para subir todas as tabelas: `alembic upgrade head`.

Após criar as tabelas, é possível executar o script `seed_admin.py` para criar o usuário administrador inicial com base nas variáveis `ADMIN_SEED_EMAIL` e `ADMIN_SEED_PASSWORD` do `.env`. Esse administrador terá acesso completo ao painel, incluindo gerenciamento de usuários, portfólio, depoimentos e configurações do site.

O projeto também inclui scripts utilitários para backup e restauração do banco de dados. O `backup_db.py` gera um arquivo de backup no formato customizado do PostgreSQL usando `pg_dump`, enquanto o `restore_db.py` permite restaurar um backup anterior com confirmação explícita para evitar substituição acidental de dados.

## Rotas e funcionalidades da API

A API expõe todos os endpoints sob o prefixo `/api`. Existem rotas públicas para envio e verificação de código OTP, consulta de serviços, horários de atendimento, portfólio e depoimentos. Também existem rotas para agendamentos, onde o cliente pode criar um novo atendimento, e rotas de confirmação de agendamento por token, usadas nos links enviados por e-mail.

Para o painel administrativo, as rotas são organizadas por domínio: autenticação de administrador com OTP e JWT, gerenciamento de agendamentos com controle de status e pagamento, cadastro de clientes, controle de funcionários e usuários, configuração de serviços, gerenciamento de portfólio e depoimentos, ajustes de aparência do site, controle de sessões ativas, notificações administrativas e upload de imagens. Há ainda um endpoint de health check em `/health` para monitoramento.

O backend utiliza WebSocket para notificações em tempo real, separando canais para administradores e público. Quando um novo agendamento é criado ou o horário da agenda é atualizado, os clientes conectados recebem o evento automaticamente, permitindo que o painel admin e o site público reflitam as mudanças sem precisar recarregar a página.

## Painel administrativo

O painel é acessível pela rota `/admin` e exige autenticação. O login do administrador é feito com e-mail e senha, seguidos de verificação por código OTP enviado ao e-mail cadastrado. Após autenticado, o usuário vê uma navegação lateral agrupada em seções: Painel, Atendimento, Pessoas, Catálogo, Site e Segurança.

No Dashboard, o administrador acompanha indicadores como total de agendamentos, atendimentos do dia, receita do mês, clientes cadastrados e pagamentos pendentes. Na seção de Agendamentos, é possível visualizar todos os atendimentos com filtros por status, confirmação de presença e necessidade de ação, além de editar datas, horários, valores e observações.

A Agenda mostra os horários de trabalho por profissional e permite bloquear datas específicas ou intervalos do dia. Os Clientes listam todas as pessoas cadastradas com histórico de atendimentos e gastos. Os Usuários permitem criar e editar funcionários com diferentes níveis de acesso, administrador ou funcionário comum. Os Serviços são o catálogo de maquiagem oferecido, com nome, descrição, duração, preço e profissionais responsáveis.

O Portfólio gerencia as fotos de trabalhos publicados no site, com categorias e opção de destaque. Os Depoimentos permitem aprovar, destacar e organizar avaliações de clientes. As Configurações do site ajustam a imagem principal da página inicial e seu posicionamento. As Sessões ativas mostram os dispositivos logados no painel e permitem encerrar acessos remotamente.

## Implantação em produção

O deploy é feito em um único servidor VPS Ubuntu, onde o Nginx serve o frontend estático e repassa as requisições de `/api` para o FastAPI rodando localmente. O banco de dados PostgreSQL roda na mesma máquina. O HTTPS é configurado automaticamente com Certbot e Let's Encrypt, garantindo conexão segura pelo domínio jumakeup.com.br.

Antes de subir a aplicação, é necessário apontar os registros DNS do domínio para o IP do VPS, instalar PostgreSQL, Nginx e Certbot, criar o banco e o usuário no PostgreSQL, e configurar o arquivo `.env` do backend com a `SECRET_KEY` forte gerada com o Python, a `DATABASE_URL`, o e-mail de administrador e as credenciais SMTP.

O backend é executado como serviço systemd para que suba automaticamente com o servidor e reinicie em caso de falha. O frontend é buildado localmente com `pnpm build`, gerando a pasta `dist`, cujo conteúdo é enviado para o servidor e servido pelo Nginx. Toda alteração no site requer um novo build e reenvio da pasta `dist`.

O arquivo de configuração do Nginx já está pronto na pasta `deploy`, bem como o arquivo de serviço do FastAPI. Após copiar esses arquivos para os locais corretos no servidor, recarregar o Nginx e iniciar o serviço, o site fica disponível em HTTPS. O passo final é gerar uma imagem de pré-visualização para redes sociais (`og-image.jpg`) com dimensões de 1200 por 630 pixels e colocá-la junto aos arquivos estáticos.

## Scripts disponíveis

No frontend, os scripts principais são `pnpm dev` para iniciar o servidor de desenvolvimento e `pnpm build` para gerar a versão de produção. No backend, os comandos principais são `alembic upgrade head` para aplicar migrações, `python seed_admin.py` para criar o administrador inicial, e `uvicorn app.main:app` para rodar a API. Os scripts de backup e restauração podem ser executados diretamente com Python sempre que necessário para manter cópias de segurança do banco de dados.

## Créditos e atribuições

O projeto inclui componentes do shadcn/ui sob licença MIT e fotos do Unsplash sob suas respectivas licenças. Mais detalhes estão disponíveis no arquivo [ATTRIBUTIONS.md](ATTRIBUTIONS.md). O guia completo de implantação está em [DEPLOY.md](DEPLOY.md).
