# Jajodia Tea Estates: wages and estate accounts

A React website with a Node.js and Express server and a MongoDB database. Everything is stored in MongoDB, so every phone and computer that signs in sees the same records.

- **Register**: daily kg for each labourer, wages worked out by your formula (₹160 a day present, plus ₹0.5 for every kg above 25 kg that day).
- **Machines**: days when leaves were cut by machine, with fuel, operator and maintenance costs.
- **Medicines**: what was bought, the type and the cost.
- **Reports**: weekly accounts (factory rate, extra labour, other costs, net profit) and a monthly overview with charts.

## What you need

- Node.js 18 or newer
- A MongoDB database. Either a free MongoDB Atlas cluster, or MongoDB installed on your own machine.

## Set up

```bash
# 1. Install everything
npm run install:all

# 2. Create the server settings
cp server/.env.example server/.env
# open server/.env and fill in MONGODB_URI, ADMIN_PASSWORD and JWT_SECRET
```

`ADMIN_PASSWORD` is the password staff type to sign in. `JWT_SECRET` should be a long random string. You can make one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Try it with example data (optional)

```bash
npm run seed --prefix server          # adds example labourers, medicines and machine entries
npm run wipe --prefix server          # deletes everything, run this before real records start
```

## Run it while developing

Open two terminals.

```bash
npm run dev:server     # API on http://localhost:5000
npm run dev:client     # website on http://localhost:5173
```

Open http://localhost:5173 and sign in with your `ADMIN_PASSWORD`.

## Run it for real

```bash
npm run build          # builds the website into client/dist
npm start              # the server now serves the API and the website on one port
```

Open http://localhost:5000. Put the server behind HTTPS before using it over the internet, for example with Nginx, Caddy, or a host such as Render or Railway that provides HTTPS. Without HTTPS the password and wage data travel unencrypted.

## Backups

Everything is in your MongoDB database. Back it up regularly:

```bash
mongodump --uri "YOUR_MONGODB_URI" --out backup-$(date +%F)
```

Atlas can also take automatic backups.

## How the data is stored

| Collection     | Holds                                                                 |
| -------------- | --------------------------------------------------------------------- |
| `settings`     | Daily wage, bonus threshold (kg) and bonus per kg                      |
| `workers`      | Labourer names                                                        |
| `plucks`       | One record per labourer per day present: date and kg (no record = absent) |
| `weekaccounts` | Per week (Monday date): factory rate, extra labour, other costs        |
| `medicines`    | Date, name, type, quantity, cost, note                                 |
| `machines`     | Date, machine, section, kg, hours, fuel, operator and maintenance cost |

## The server's routes

All routes except `/api/health` and `/api/login` need the sign-in token.

| Route | What it does |
| ----- | ------------ |
| `POST /api/login` | Checks the password and returns a token (valid 30 days) |
| `GET /api/data` | Returns everything the website needs |
| `PUT /api/settings` | Saves the wage rules |
| `POST /api/workers`, `PATCH /api/workers/:id`, `DELETE /api/workers/:id` | Add, rename, remove a labourer (removing also deletes their kg records) |
| `PUT /api/plucks` | Saves one day's kg for one labourer; a blank kg removes the record |
| `PUT /api/week-accounts/:week` | Saves a week's factory rate, extra labour and other costs |
| `POST /api/medicines`, `DELETE /api/medicines/:id` | Add or remove a medicine entry |
| `POST /api/machines`, `DELETE /api/machines/:id` | Add or remove a machine entry |

## Folders

```
server/src/   index.js (starts the server), routes.js, models.js, auth.js, seed.js
client/src/   App.jsx, store.jsx (data and saving), api.js,
              lib/calc.js (all wage and profit maths), pages/, components/, styles.css
```

## Good to know

- The website loads all records when it opens. That is fine for several years of one estate. If it ever feels slow, the server can be changed to send only the last 13 months.
- There is one shared password for the whole estate, not a login for each person.
- The token is kept in the browser. "Sign out" removes it.
# jajodia-tea-estates
