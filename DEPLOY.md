# Deploy do JuMakeup no VPS Contabo (jumakeup.com.br)

Guia completo para colocar o site no ar num único VPS Ubuntu, com:
- **Nginx** servindo o site e repassando `/api` para o FastAPI
- **PostgreSQL** local
- **HTTPS** automático (Let's Encrypt)

Front e back no **mesmo domínio** → sem dor de cabeça com CORS.

Arquivos que acompanham este guia (na pasta `deploy/`):
- `nginx-jumakeup.conf` — configuração do Nginx
- `jumakeup-api.service` — serviço que mantém o FastAPI rodando
- `backend.env.production.example` — modelo do `.env` do back
- `.env.production` (na raiz do projeto) — variável do front

> Assume Ubuntu 22.04/24.04. Rode os comandos como root ou com `sudo`.

---

## 1. Apontar o domínio para o VPS (DNS)

No painel onde você registrou `jumakeup.com.br`, crie dois registros apontando para o **IP do seu VPS Contabo**:

| Tipo | Nome | Valor          |
|------|------|----------------|
| A    | `@`  | IP_DO_SEU_VPS  |
| A    | `www`| IP_DO_SEU_VPS  |

Pode levar de alguns minutos a algumas horas para propagar. Teste com `ping jumakeup.com.br` — quando responder com o IP do VPS, seguiu.

---

## 2. Instalar o necessário no VPS

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3 python3-venv python3-pip postgresql nginx git
sudo apt install -y certbot python3-certbot-nginx
```

---

## 3. Banco de dados (PostgreSQL)

```bash
sudo -u postgres psql
```
Dentro do `psql`:
```sql
CREATE USER jumakeup WITH PASSWORD 'SENHA_DO_BANCO';
CREATE DATABASE jumakeup OWNER jumakeup;
\q
```
Guarde a senha — ela vai no `DATABASE_URL` do `.env`.

---

## 4. Subir o BACK (FastAPI)

Crie um usuário do sistema e coloque o código (via `git clone` ou enviando os arquivos por SCP/FileZilla):

```bash
sudo adduser --system --group jumakeup
sudo mkdir -p /var/www/jumakeup-api
# Envie a pasta `backend/` do projeto para /var/www/jumakeup-api/backend
sudo chown -R jumakeup:jumakeup /var/www/jumakeup-api
```

Crie o ambiente virtual e instale as dependências:
```bash
cd /var/www/jumakeup-api
sudo -u jumakeup python3 -m venv .venv
sudo -u jumakeup .venv/bin/pip install -r backend/requirements.txt
```

Crie o `.env` de produção:
```bash
sudo -u jumakeup nano backend/.env
```
Cole o conteúdo do `deploy/backend.env.production.example` e preencha:
- `SECRET_KEY` → gere com: `python3 -c "import secrets; print(secrets.token_urlsafe(64))"`
- `DATABASE_URL` → com a senha do banco do passo 3
- dados de `SMTP` (e-mail) e `ADMIN_SEED_*`

Rode as migrações e crie o admin inicial:
```bash
cd /var/www/jumakeup-api/backend
sudo -u jumakeup ../.venv/bin/alembic upgrade head
sudo -u jumakeup ../.venv/bin/python seed_admin.py   # cria o login admin
```

Coloque o FastAPI como serviço (sobe sozinho e reinicia se cair):
```bash
sudo cp /caminho/deploy/jumakeup-api.service /etc/systemd/system/jumakeup-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now jumakeup-api
sudo systemctl status jumakeup-api      # deve aparecer "active (running)"
```
Para ver os logs ao vivo: `sudo journalctl -u jumakeup-api -f`

---

## 5. Construir e subir o FRONT

**Na sua máquina** (não no VPS), crie o arquivo `.env.production` na raiz do projeto:
```
VITE_API_BASE_URL=https://jumakeup.com.br/api
```
Gere a build:
```bash
pnpm install
pnpm build
```
Isso cria a pasta `dist/`. Envie o **conteúdo** dela para o VPS em `/var/www/jumakeup`:
```bash
# no VPS:
sudo mkdir -p /var/www/jumakeup
# envie os arquivos de dist/ para /var/www/jumakeup (SCP, FileZilla, rsync...)
sudo chown -R www-data:www-data /var/www/jumakeup
```

> Toda vez que mudar o site, é `pnpm build` de novo e reenviar a `dist/`.

---

## 6. Nginx

```bash
sudo cp /caminho/deploy/nginx-jumakeup.conf /etc/nginx/sites-available/jumakeup
sudo ln -s /etc/nginx/sites-available/jumakeup /etc/nginx/sites-enabled/jumakeup
sudo rm -f /etc/nginx/sites-enabled/default   # remove o site padrão
sudo nginx -t                                  # testa a configuração
sudo systemctl reload nginx
```
Nesse ponto, abrir `http://jumakeup.com.br` (sem o "s") já deve mostrar o site.

---

## 7. HTTPS (cadeado verde)

```bash
sudo certbot --nginx -d jumakeup.com.br -d www.jumakeup.com.br
```
Aceite redirecionar HTTP → HTTPS quando ele perguntar. O Certbot edita o Nginx sozinho e renova o certificado automaticamente.

Pronto: `https://jumakeup.com.br` no ar. 🎉

---

## 8. Testar o fluxo completo

1. Abra `https://jumakeup.com.br` — o site carrega.
2. Rodapé → "Área Administrativa" → faça login com o admin do seed.
3. Crie um agendamento de teste.
4. Pegue o token no banco para testar a tela do cliente:
   ```bash
   sudo -u postgres psql -d jumakeup -c "SELECT id, confirmation_token FROM bookings LIMIT 1;"
   ```
   Abra `https://jumakeup.com.br/confirmar/COLE_O_TOKEN` → deve mostrar a tela de confirmar/cancelar.
5. Faça uma `og-image.jpg` (1200×630) e coloque junto da `dist` em `/var/www/jumakeup/og-image.jpg` para o link ficar bonito no WhatsApp.

---

## Checklist rápido

- [ ] DNS apontando para o IP do VPS
- [ ] PostgreSQL com banco e usuário criados
- [ ] `.env` do back preenchido (SECRET_KEY forte, DATABASE_URL, SMTP)
- [ ] `alembic upgrade head` rodado
- [ ] Serviço `jumakeup-api` ativo
- [ ] `.env.production` do front com a VITE_API_BASE_URL
- [ ] `pnpm build` feito e `dist/` enviada para `/var/www/jumakeup`
- [ ] Nginx ativo e testado (`nginx -t`)
- [ ] Certbot rodado (HTTPS)
- [ ] `og-image.jpg` colocada
