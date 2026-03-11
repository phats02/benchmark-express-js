import express from "express";
import morgan from "morgan";

const app = express();
const PORT = 3001;

app.use(morgan('dev'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.get('/sleep', async (req, res) => {
    const ms = req.query?.ms;
  await sleep(ms);
  res.json({ message: 'Wake up' });
});

await app.listen(PORT);
console.log(`🚀 Server is running on http://localhost:${PORT}`);
