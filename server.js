// Server lokal: API + file statis. Di Vercel, file statis dilayani langsung dari /public.
const express = require('express');
const path = require('path');
const app = require('./src/app');

const root = express();
root.use(app);
root.use(express.static(path.join(__dirname, 'public')));
const port = process.env.PORT || 3000;
root.listen(port, () => console.log(`SakuKu berjalan di http://localhost:${port}`));
