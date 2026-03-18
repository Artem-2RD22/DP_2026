# HelpDesk (PostgreSQL)

## 0) Подготовка PostgreSQL

Через pgAdmin
1. Откройте pgAdmin.
2. В разделе Login/Group Roles создайте пользователя:
* Name: helpdesk
* Can login?: Yes
* Password: helpdesk
3. В разделе Databases создайте новую базу данных:
* Database: helpdesk
* Owner: helpdesk


## 1) Backend (Windows)
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

Проверка: http://localhost:3000/api/health

## 2) Frontend
```bash
cd ../frontend
npm install
npm run dev
```

Открыть: http://localhost:5173

## 2) Возможные проблемы
* PostgreSQL-сервер не запущен.
* Пользователь helpdesk не создан.
* База данных helpdesk не создана.
* Значение DATABASE_URL не совпадает с реальными логином, паролем, хостом или портом.