# Деплой LabExam на VPS (Таймвеб «Облачный сервер»)

Приложение — это Node.js + Express сервер (`server.ts`), который сам раздаёт
собранный React-фронтенд и хранит данные в файле SQLite (`data/app.db`).
Поэтому нужен **обычный сервер с постоянным диском**, а не serverless/PaaS —
что и даёт VPS.

## 0. Что понадобится

- Арендованный VPS на Таймвебе с Ubuntu 22.04/24.04 и SSH-доступом (root или sudo-юзер).
- Домен, у которого A-запись указывает на IP сервера (для HTTPS через certbot).
- Свой `GEMINI_API_KEY` (для ИИ-парсера PDF — можно добавить и позже).

## 1. Подготовка сервера (один раз)

Подключаемся по SSH и ставим Node.js (LTS), git, nginx, pm2:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git nginx

# Node.js 20 LTS через NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# сборка нативных модулей (better-sqlite3 линкуется под конкретную ОС/архитектуру —
# именно поэтому node_modules нельзя просто скопировать с Windows-машины)
sudo apt install -y build-essential python3

sudo npm install -g pm2
```

## 2. Firewall

Наружу открываем только SSH и веб — сам Node-порт (3000) снаружи виден быть не должен,
к нему обращается только nginx на этом же сервере.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 3. Код на сервер

Проще всего — запушить репозиторий на приватный GitHub/GitLab и клонировать на
сервере (тогда обновления потом — это `git pull`). Если не хочется заводить
хостинг для репозитория — можно один раз скопировать проект по `scp`/`rsync`
с локальной машины (но тогда каждое обновление придётся заливать так же).

```bash
# на сервере
cd /var/www
sudo git clone <URL-твоего-репозитория> labexam
sudo chown -R $USER:$USER labexam
cd labexam
```

## 4. Продакшн `.env`

**Не копируй свой локальный `.env`** — сгенерируй новый `JWT_SECRET` прямо на
сервере, чтобы токены дев-окружения и продакшна не совпадали:

```bash
cp .env.example .env
nano .env
```

```env
GEMINI_API_KEY=реальный_ключ
PORT=3000
HOST=127.0.0.1
JWT_SECRET=<вывод команды ниже>
```

```bash
openssl rand -hex 32
```

`HOST=127.0.0.1` — важно: так Node слушает только локально, снаружи достучаться
до него напрямую (в обход nginx и HTTPS) нельзя, даже если firewall подведёт.

## 5. Установка, сборка, первый запуск

```bash
npm ci
npm run build
mkdir -p logs
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # выполнить команду, которую pm2 распечатает — это автозапуск после ребута сервера
```

Проверка: `curl http://127.0.0.1:3000` должен отдать HTML.

## 6. nginx + HTTPS

```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/labexam
sudo nano /etc/nginx/sites-available/labexam   # вписать свой домен вместо your-domain.ru
sudo ln -s /etc/nginx/sites-available/labexam /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.ru -d www.your-domain.ru
```

Certbot сам допишет в конфиг блок для 443 и настроит автопродление сертификата.

**HTTPS обязателен**, а не опционален: cookie-сессии в проде помечены
`secure: true` — без HTTPS браузер их просто не отправит, и вход не будет
работать вообще (ни учительский, ни ученический).

## 7. Дальнейшие обновления

```bash
cd /var/www/labexam
git pull
npm ci
npm run build
pm2 restart labexam
```

`data/` (сама БД, файлы материалов и домашних работ) в git не попадает и
деплоем не затрагивается — обновление кода никогда не трогает эти данные.

## 8. Бэкап данных

Единственное, что реально жалко потерять, — `data/app.db` и файлы в
`data/materials-files/` и `data/student-uploads-files/`. Простой вариант —
ежедневный cron, кладущий архив во внешнее хранилище:

```bash
# пример: /etc/cron.d/labexam-backup
0 3 * * * root tar -czf /var/backups/labexam-$(date +\%F).tar.gz -C /var/www/labexam data
```

Дальше эти архивы стоит периодически скачивать/синхронизировать за пределы
самого сервера — бэкап на том же диске не спасёт при потере сервера целиком.
